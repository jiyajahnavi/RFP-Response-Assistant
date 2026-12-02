import re
from typing import Dict, Pattern, List

# Predefined standard categories with keyword heuristics
CATEGORY_KEYWORDS: Dict[str, List[str]] = {
    "Security & Compliance": [
        "security", "compliance", "soc", "iso", "hipaa", "gdpr", "audit", "encryption",
        "vulnerability", "penetration", "access control", "authentication", "sso", "mfa",
        "data protection", "privacy", "cve", "cyber",
    ],
    "Technical Architecture & Infrastructure": [
        "architecture", "infrastructure", "cloud", "aws", "azure", "gcp", "hosting",
        "database", "api", "integration", "scalability", "server", "docker", "kubernetes",
        "latency", "bandwidth", "devops", "ci/cd", "deployment",
    ],
    "Pricing & Commercials": [
        "pricing", "price", "cost", "commercial", "payment", "fee", "rate", "licensing",
        "license", "billing", "discount", "subscription", "contract", "terms",
    ],
    "Support & SLA": [
        "sla", "service level", "support", "maintenance", "ticket", "uptime", "downtime",
        "incident", "response time", "resolution time", "24/7", "business hours", "escalation",
    ],
    "Company & Experience": [
        "company", "experience", "reference", "case study", "customer", "client", "about us",
        "history", "founded", "qualification", "team", "organization", "staff", "management",
    ],
}

# Pre-compile one pattern per category at module import time:
# reduces per-call regex compilation from O(C * K) down to O(1) compilation.
_COMPILED_CATEGORY_PATTERNS: Dict[str, List[Pattern[str]]] = {
    category: [re.compile(r"\b" + re.escape(kw) + r"\b") for kw in keywords]
    for category, keywords in CATEGORY_KEYWORDS.items()
}


def classify_question(text: str) -> str:
    """
    Classify a question into standard RFP categories based on keyword frequency.
    Defaults to 'General' if no strong category signal is detected.
    Time Complexity: O(K * L) where K = total keywords (constant ~70), L = text length.
    Space Complexity: O(C) where C = 5 categories (plus O(L) for lowercase copy).
    """
    text_lower = text.lower()
    best_category = "General"
    best_score = 0

    for category, patterns in _COMPILED_CATEGORY_PATTERNS.items():
        score = sum(1 for pattern in patterns if pattern.search(text_lower))
        if score > best_score:
            best_score = score
            best_category = category

    return best_category
