"""
pipeline/schema_retriever.py
Hybrid schema retrieval combining vector similarity (ChromaDB) and lexical keyword matching (BM25)
fused via Reciprocal Rank Fusion (RRF) and re-scored using Cosine Similarity.
No API calls — fully local and free.
"""
import math
import re
import numpy as np
from typing import List, Dict, Any, Optional
import chromadb
from sentence_transformers import SentenceTransformer

_model: Optional[SentenceTransformer] = None
_chroma_client: Optional[chromadb.Client] = None
_collection = None
_indexed_db_url: Optional[str] = None

# Lexical search index
_bm25_scorer: Optional['BM25Scorer'] = None
_id_to_doc_map: Dict[str, str] = {}

class BM25Scorer:
    def __init__(self, documents: List[str], doc_ids: List[str]):
        self.documents = documents
        self.doc_ids = doc_ids
        self.corpus_size = len(documents)
        self.avg_doc_len = 0.0
        self.doc_lens = []
        self.doc_freqs = {}
        self.term_freqs = []
        self.k1 = 1.5
        self.b = 0.75
        
        # Tokenize documents
        tokenized_corpus = []
        total_len = 0
        for doc in documents:
            tokens = self._tokenize(doc)
            tokenized_corpus.append(tokens)
            self.doc_lens.append(len(tokens))
            total_len += len(tokens)
            
            # Count term frequencies in this doc
            tf = {}
            for token in tokens:
                tf[token] = tf.get(token, 0) + 1
            self.term_freqs.append(tf)
            
            # Document frequency
            for token in set(tokens):
                self.doc_freqs[token] = self.doc_freqs.get(token, 0) + 1
                
        if self.corpus_size > 0:
            self.avg_doc_len = total_len / self.corpus_size
            
        # Precompute IDF
        self.idf = {}
        for token, df in self.doc_freqs.items():
            self.idf[token] = math.log((self.corpus_size - df + 0.5) / (df + 0.5) + 1.0)

    def _tokenize(self, text: str) -> List[str]:
        return re.findall(r'\b\w+\b', text.lower())

    def get_scores(self, query: str) -> Dict[str, float]:
        query_tokens = self._tokenize(query)
        scores = {}
        for idx in range(self.corpus_size):
            doc_id = self.doc_ids[idx]
            doc_len = self.doc_lens[idx]

            tf_dict = self.term_freqs[idx]
            score = 0.0
            for token in query_tokens:
                if token not in self.idf:
                    continue
                tf = tf_dict.get(token, 0)
                denom = tf + self.k1 * (1.0 - self.b + self.b * doc_len / self.avg_doc_len)
                score += self.idf[token] * (tf * (self.k1 + 1.0)) / denom
            scores[doc_id] = score
        return scores

def _get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        print("[SchemaRetriever] Loading sentence-transformers model (one-time)...")
        _model = SentenceTransformer("all-MiniLM-L6-v2")
    return _model

def _get_client():
    global _chroma_client
    if _chroma_client is None:
        _chroma_client = chromadb.Client()
    return _chroma_client

def index_schema(schema_info: Dict[str, Any], db_url: str) -> None:
    """
    Indexes all table+column descriptions into ChromaDB (vector) and BM25Scorer (lexical) for hybrid retrieval.
    """
    global _collection, _indexed_db_url, _bm25_scorer, _id_to_doc_map

    if _indexed_db_url == db_url and _collection is not None:
        return  # Already indexed

    model = _get_model()
    client = _get_client()

    # Use a fresh ephemeral collection per connection
    collection_name = "schema_" + str(abs(hash(db_url)))[:10]
    try:
        client.delete_collection(collection_name)
    except Exception:
        pass
    _collection = client.create_collection(collection_name)

    docs, ids = [], []
    _id_to_doc_map.clear()
    
    for table in schema_info.get("tables", []):
        tname = table["name"]
        # Table-level doc
        tdoc = f"Table: {tname} | Contains data about {tname.replace('_', ' ')}"
        docs.append(tdoc)
        doc_id = f"table_{tname}"
        ids.append(doc_id)
        _id_to_doc_map[doc_id] = tdoc

        # Column-level docs
        for col in table.get("columns", []):
            cname = col["name"]
            ctype = col["type"]
            cdoc = (
                f"Table: {tname} | Column: {cname} | Type: {ctype} | "
                f"Description: {cname.replace('_', ' ')} in {tname.replace('_', ' ')}"
            )
            docs.append(cdoc)
            doc_id = f"col_{tname}_{cname}"
            ids.append(doc_id)
            _id_to_doc_map[doc_id] = cdoc

    if docs:
        vecs = model.encode(docs, show_progress_bar=False).tolist()
        _collection.add(documents=docs, embeddings=vecs, ids=ids)
        # Build BM25 Scorer
        _bm25_scorer = BM25Scorer(docs, ids)

    _indexed_db_url = db_url
    print(f"[SchemaRetriever] Indexed {len(docs)} schema chunks for hybrid retrieval '{db_url[:40]}...'")

def reciprocal_rank_fusion(vector_ids: List[str], bm25_ids: List[str], k: int = 60) -> List[str]:
    """Combines ranks from Vector query and BM25 query using RRF."""
    scores = {}
    for rank, doc_id in enumerate(vector_ids):
        scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank + 1)
    for rank, doc_id in enumerate(bm25_ids):
        scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank + 1)
    
    sorted_docs = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    return [doc_id for doc_id, _ in sorted_docs]

def cosine_similarity(u: np.ndarray, v: np.ndarray) -> float:
    try:
        u_flat = np.asarray(u, dtype=np.float64).flatten()
        v_flat = np.asarray(v, dtype=np.float64).flatten()
        
        dot = float(np.sum(u_flat * v_flat))
        norm_u = float(np.sqrt(np.sum(u_flat ** 2)))
        norm_v = float(np.sqrt(np.sum(v_flat ** 2)))
        
        if norm_u == 0.0 or norm_v == 0.0:
            return 0.0
        return dot / (norm_u * norm_v)
    except Exception as e:
        print(f"[CosineSimilarity] Error: {e}")
        return 0.0

def cosine_rescore(query_vec: List[float], candidate_ids: List[str], top_k: int = 8) -> List[str]:
    """Re-scores RRF candidates using exact cosine similarity against vector embeddings."""
    global _collection
    if not _collection or not candidate_ids:
        return candidate_ids[:top_k]
    
    try:
        results = _collection.get(ids=candidate_ids, include=["embeddings"])
        embeddings = results.get("embeddings", [])
        ids = results.get("ids", [])
        
        if not embeddings:
            return candidate_ids[:top_k]
            
        id_to_emb = dict(zip(ids, embeddings))
        
        scores = []
        query_np = np.ravel(np.array(query_vec))
        for doc_id in candidate_ids:
            if doc_id in id_to_emb:
                emb_np = np.ravel(np.array(id_to_emb[doc_id]))
                sim = cosine_similarity(query_np, emb_np)
                scores.append((doc_id, sim))
        
        scores.sort(key=lambda x: x[1], reverse=True)
        return [doc_id for doc_id, _ in scores[:top_k]]
    except Exception as e:
        print(f"[CosineRescore] Error: {e}")
        return candidate_ids[:top_k]

def retrieve_hybrid(query: str, top_k: int = 20) -> List[str]:
    """
    Performs hybrid Vector + BM25 search and fuses ranks using RRF.
    Returns list of candidate document IDs.
    """
    global _collection, _bm25_scorer
    if _collection is None:
        return []

    # 1. Vector Retrieval
    model = _get_model()
    query_vec = model.encode([query], show_progress_bar=False).tolist()[0]
    vec_results = _collection.query(
        query_embeddings=[query_vec],
        n_results=min(top_k, _collection.count()),
    )
    vector_ids = vec_results.get("ids", [[]])[0]

    # 2. BM25 Retrieval
    bm25_ids = []
    if _bm25_scorer:
        scores = _bm25_scorer.get_scores(query)
        sorted_bm25 = sorted(scores.items(), key=lambda x: x[1], reverse=True)
        bm25_ids = [doc_id for doc_id, score in sorted_bm25 if score > 0][:top_k]

    # 3. Reciprocal Rank Fusion
    fused_ids = reciprocal_rank_fusion(vector_ids, bm25_ids)
    return fused_ids

def retrieve_relevant_schema(query: str, top_k: int = 8) -> str:
    """
    Main entry point for pipeline: retrieves relevant schema docs
    using hybrid search, reciprocal rank fusion, and cosine re-scoring.
    """
    global _collection, _id_to_doc_map
    if _collection is None:
        return ""

    # 1. Retrieve candidates via hybrid search (wider candidate pool)
    candidate_ids = retrieve_hybrid(query, top_k=20)
    
    # 2. Re-score using exact cosine similarity
    model = _get_model()
    query_vec = model.encode([query], show_progress_bar=False).tolist()[0]
    final_ids = cosine_rescore(query_vec, candidate_ids, top_k=top_k)

    # 3. Format to natural language schema description
    docs = [_id_to_doc_map[doc_id] for doc_id in final_ids if doc_id in _id_to_doc_map]
    return "\n".join(docs)
