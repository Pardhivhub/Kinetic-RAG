"""
pipeline/memory.py — LangChain ConversationBufferMemory per session with Topic-Shift Detection.

Stores full conversation history.
Provides smart dialogue resolution: if the query is a new standalone question (e.g. "which machine has...", "show total..."),
it preserves the query as standalone and prevents old topic context (like "June 2026") from bleeding over.
"""
import re
from typing import Dict, List, Tuple, Optional
from langchain_classic.memory import ConversationBufferMemory
from langchain_core.messages import HumanMessage, AIMessage
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

_sessions: Dict[str, ConversationBufferMemory] = {}
_resolver_chain = None

NEW_TOPIC_KEYWORDS = {
    "which machine", "what machine", "show all", "list all", "total revenue",
    "active machines", "total flavours", "average voltage", "how many", "show production"
}

def get_or_create_session(session_id: str) -> ConversationBufferMemory:
    if session_id not in _sessions:
        _sessions[session_id] = ConversationBufferMemory(
            return_messages=True,
            human_prefix="User",
            ai_prefix="Assistant",
        )
    return _sessions[session_id]


def save_turn(session_id: str, user_msg: str, ai_msg: str) -> None:
    mem = get_or_create_session(session_id)
    mem.chat_memory.add_user_message(user_msg)
    mem.chat_memory.add_ai_message(ai_msg)


def get_history_text(session_id: str) -> str:
    mem = get_or_create_session(session_id)
    messages = mem.chat_memory.messages
    if not messages:
        return ""
    lines = []
    for msg in messages[-6:]:
        if isinstance(msg, HumanMessage):
            lines.append(f"User: {msg.content}")
        elif isinstance(msg, AIMessage):
            content = str(msg.content)
            if len(content) > 200:
                content = content[:200] + "..."
            lines.append(f"Assistant: {content}")
    return "\n".join(lines)


def has_history(session_id: str) -> bool:
    mem = get_or_create_session(session_id)
    return len(mem.chat_memory.messages) > 0


def clear_session(session_id: str) -> None:
    if session_id in _sessions:
        _sessions[session_id].clear()


def is_new_standalone_topic(query: str) -> bool:
    """Returns True if user query clearly starts a new standalone question."""
    q_lower = query.lower().strip()
    for kw in NEW_TOPIC_KEYWORDS:
        if kw in q_lower:
            return True
    return False


def resolve_query(
    new_query: str,
    session_id: str,
    model_name: str = "llama3.2:3b",
) -> str:
    """
    Resolves multi-turn dialogue context.
    If the question is a clear new topic, ignores old context to avoid memory bleed.
    """
    global _resolver_chain

    if not has_history(session_id):
        return new_query

    # Topic-shift check: don't bleed old filters if this is a fresh topic
    if is_new_standalone_topic(new_query):
        print(f"[Resolver] Detected standalone new topic for '{new_query}'. Bypassing history.")
        return new_query

    history = get_history_text(session_id)

    if _resolver_chain is None:
        llm = ChatOllama(model=model_name, temperature=0, num_predict=128)
        prompt = ChatPromptTemplate.from_messages([
            ("system",
             "You are a query resolver. Given a conversation history and a new user message, "
             "rewrite the new message as ONE complete, standalone question ONLY if it is a follow-up. "
             "Do NOT add old date or filter constraints if the user is asking a new question. "
             "Do NOT add verbose words like 'What are the details of' or 'Show all columns associated with'. "
             "Keep the resolved question simple, using exact table or entity names from the previous query (e.g. rewrite 'only active ones' after 'Show all machines' to 'Show all active machines'). "
             "Output ONLY the resolved question. No explanation."),
            ("human",
             "CONVERSATION HISTORY:\n{history}\n\nNEW MESSAGE: {query}\n\nRESOLVED STANDALONE QUESTION:"),
        ])
        _resolver_chain = prompt | llm | StrOutputParser()

    try:
        resolved = _resolver_chain.invoke({"history": history, "query": new_query})
        resolved = resolved.strip().strip('"').strip("'")
        print(f"[Resolver] '{new_query}' → '{resolved}'")
        return resolved if resolved else new_query
    except Exception as e:
        print(f"[Resolver] Failed: {e}, using original query")
        return new_query
