"""
pipeline/memory.py — LangChain ConversationBufferMemory per session.

Stores full conversation history per session.
Provides session management and history retrieval.
Dialogue resolution is handled by the Unified LLM Gateway in step02_triage.py.
"""
from typing import Dict
from langchain.memory import ConversationBufferMemory
from langchain_core.messages import HumanMessage, AIMessage

_sessions: Dict[str, ConversationBufferMemory] = {}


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
    """Returns the last 3 Q&A turns (6 messages) formatted as text for the LLM gateway."""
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
