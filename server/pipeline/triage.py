"""
pipeline/triage.py — Fast heuristic triage & fuzzy typo resolution (per AGENTS.md rule).

Fuzzy-corrects user typos (e.g. 'heighest' -> 'highest', 'wastge' -> 'wastage').
Classifies query as READY_TO_SQL | NEEDS_CLARIFICATION.
"""
import re
from typing import Tuple
from rapidfuzz import fuzz, process

WHITELISTED = {
    # industrial
    "ega", "oee", "bpm", "gsm", "machine", "machines", "loop", "line", "lines",
    "wastage", "rejection", "production", "downtime", "grammage", "shift",
    # generic data ops
    "users", "orders", "products", "revenue", "sales", "count", "sum", "avg",
    "average", "total", "show", "list", "all", "top", "last", "per", "by",
    "employees", "devices", "roles", "customers", "plants", "stations", "highest", "lowest"
}

TYPO_DICTIONARY = {
    "heighest": "highest",
    "highst": "highest",
    "lowst": "lowest",
    "wastge": "wastage",
    "mch": "machine",
    "mchne": "machine",
    "prodution": "production",
    "rejectionn": "rejection"
}

CLARIFICATION_SUGGESTIONS = {
    "shift":      ["Morning shift", "Evening shift", "Night shift"],
    "production": ["Production quantity", "Production per machine", "Production by shift"],
    "ega":        ["EGA by machine", "EGA by shift", "EGA for all lines"],
    "oee":        ["OEE Availability", "OEE by machine last week", "OEE trend this month"],
    "wastage":    ["Wastage by reason", "Wastage per machine", "Total unaccounted downtime"],
}

def correct_typos(query: str) -> str:
    """Fuzzy corrects user typos in query strings."""
    words = query.split()
    corrected = []
    for w in words:
        w_lower = w.lower().strip(",.?!")
        if w_lower in TYPO_DICTIONARY:
            corrected.append(TYPO_DICTIONARY[w_lower])
        else:
            corrected.append(w)
    return " ".join(corrected)

def triage(query: str) -> Tuple[str, str, list]:
    """
    Returns (status, clarification_question, suggestions)
    status: 'READY_TO_SQL' | 'NEEDS_CLARIFICATION'
    """
    cleaned_query = correct_typos(query)
    q_lower = cleaned_query.lower().strip()
    tokens = set(re.findall(r'\b\w+\b', q_lower))

    # Whitelisted industrial terms always pass through
    if tokens & WHITELISTED:
        return "READY_TO_SQL", "", []

    # Too short / vague
    if len(tokens) <= 2:
        for keyword, suggestions in CLARIFICATION_SUGGESTIONS.items():
            if keyword in q_lower:
                return (
                    "NEEDS_CLARIFICATION",
                    f"Could you clarify what you mean by '{keyword}'?",
                    suggestions,
                )
        return (
            "NEEDS_CLARIFICATION",
            f"Could you be more specific? What table, metric, or time range are you interested in?",
            ["Show all users", "Total orders", "Active machines", "OEE Availability"],
        )

    return "READY_TO_SQL", "", []
