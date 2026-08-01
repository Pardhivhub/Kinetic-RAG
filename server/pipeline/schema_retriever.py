"""
pipeline/schema_retriever.py
ChromaDB-backed semantic schema retrieval using local sentence-transformers embeddings.
No API calls — fully local and free.
"""
from typing import List, Dict, Any, Optional
import chromadb
from sentence_transformers import SentenceTransformer


_model: Optional[SentenceTransformer] = None
_chroma_client: Optional[chromadb.Client] = None
_collection = None
_indexed_db_url: Optional[str] = None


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
    Called every time a new DB is connected.
    Indexes all table+column descriptions into ChromaDB for semantic retrieval.
    """
    global _collection, _indexed_db_url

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

    docs, ids, embeddings = [], [], []
    for table in schema_info.get("tables", []):
        tname = table["name"]
        # Table-level doc
        tdoc = f"Table: {tname} | Contains data about {tname.replace('_', ' ')}"
        docs.append(tdoc)
        ids.append(f"table_{tname}")

        # Column-level docs
        for col in table.get("columns", []):
            cname = col["name"]
            ctype = col["type"]
            cdoc = (
                f"Table: {tname} | Column: {cname} | Type: {ctype} | "
                f"Description: {cname.replace('_', ' ')} in {tname.replace('_', ' ')}"
            )
            docs.append(cdoc)
            ids.append(f"col_{tname}_{cname}")

    if docs:
        vecs = model.encode(docs, show_progress_bar=False).tolist()
        _collection.add(documents=docs, embeddings=vecs, ids=ids)

    _indexed_db_url = db_url
    print(f"[SchemaRetriever] Indexed {len(docs)} schema chunks for '{db_url[:40]}...'")


def retrieve_relevant_schema(query: str, top_k: int = 8) -> str:
    """
    Returns a compact natural-language schema description of the most
    relevant tables and columns for the given user query.
    """
    global _collection
    if _collection is None:
        return ""

    model = _get_model()
    query_vec = model.encode([query], show_progress_bar=False).tolist()[0]

    results = _collection.query(
        query_embeddings=[query_vec],
        n_results=min(top_k, _collection.count()),
    )
    docs = results.get("documents", [[]])[0]
    return "\n".join(docs)
