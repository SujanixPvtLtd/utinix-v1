"""Public figures whose names appear in holidays and observances (#152, #260).

"Is Dr B R Ambedkar Jayanti a holiday?" names a public figure, not a user's personal data, and
masking it made retrieval miss the holiday list. A titled name is kept in a question only when
the whole name, minus an occasion word such as "Jayanti", is on this list; any other titled name
is still masked (I-6). The list is reviewed code: adding a name masks less, so it needs a Shield
code owner's review. Bare first names (Mahavir, Jagannath) are left off because they are also
common personal names.

Owner: Shield + Proof (Kartick).
"""

from __future__ import annotations

import re

# Casefolded, dots removed, single spaces.
PUBLIC_NAMES = frozenset(
    {
        "ambedkar",
        "b r ambedkar",
        "bhimrao ambedkar",
        "bhimrao ramji ambedkar",
        "babasaheb ambedkar",
        "mahatma gandhi",
        "m k gandhi",
        "mohandas karamchand gandhi",
        "rajendra prasad",
        "sarvepalli radhakrishnan",
        "s radhakrishnan",
        "a p j abdul kalam",
        "apj abdul kalam",
        "abdul kalam",
        "rabindranath tagore",
        "subhas chandra bose",
        "netaji subhas chandra bose",
        "vallabhbhai patel",
        "sardar vallabhbhai patel",
        "jawaharlal nehru",
        "swami vivekananda",
        "aurobindo",
        "guru nanak",
        "guru nanak dev",
        "guru gobind singh",
        "guru ravidas",
        "birsa munda",
        # Odisha observances (the dev corpus is an Odisha utility's)
        "biju patnaik",
        "madhusudan das",
        "gopabandhu das",
        "fakir mohan senapati",
    }
)
_OCCASION = re.compile(r"\s+(?:jayanti|jayanthi|punyatithi|diwas|divas)$")


def normalise_name(name: str) -> str:
    """Casefolded, dots removed, whitespace collapsed: "B. R.  Ambedkar" -> "b r ambedkar"."""
    return " ".join(name.casefold().replace(".", " ").split())


def is_public_name(name: str) -> bool:
    """True when ``name`` is a listed public figure, with or without a trailing occasion word."""
    return _OCCASION.sub("", normalise_name(name)) in PUBLIC_NAMES
