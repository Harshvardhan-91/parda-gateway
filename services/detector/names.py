"""Finds people's names in a text, using any model that can point at them."""

import re
from itertools import accumulate

LABEL = "person name"
MIN_SCORE = 0.5

# The model ignores everything after its limit, so a long text is read in pieces. The pieces
# overlap, so a name that is cut at the end of one piece is complete in the next.
PIECE = 1000
OVERLAP = 100

# The model sometimes takes these for a person, as in "My PAN is ...".
NOT_NAMES = {"pan", "aadhaar", "aadhar", "adhaar", "adhar", "upi", "kyc", "emi", "otp", "card"}
# The same words at the edges of a name. "PAN ABCDE1234F" must be hidden as the same value as
# "ABCDE1234F" alone, or the AI thinks that there are two.
_WORDS = rf"(?:\W*\b(?:{'|'.join(sorted(NOT_NAMES))})\b)+\W*"
EDGES = (re.compile(rf"^{_WORDS}", re.IGNORECASE), re.compile(rf"{_WORDS}$", re.IGNORECASE))


def split_text(text):
    """Returns each piece with the position where it starts. Cuts at a space if there is one."""
    pieces, start = [], 0
    while len(text) - start > PIECE:
        end = text.rfind(" ", start + PIECE - OVERLAP, start + PIECE)
        end = end if end > 0 else start + PIECE
        pieces.append((start, text[start:end]))
        space = text.find(" ", end - OVERLAP, end - OVERLAP // 2)
        start = space + 1 if space > 0 else end - OVERLAP
    return [*pieces, (start, text[start:])]


def is_name(value):
    words = re.findall(r"[^\W\d_]+", value.lower())
    return bool(words) and not all(word in NOT_NAMES for word in words)


def trim(text, start, end):
    """Moves the start and the end past words that are not a part of the name."""
    if first := EDGES[0].search(text[start:end]):
        start += first.end()
    if last := EDGES[1].search(text[start:end]):
        end = start + last.start()
    return start, end


def javascript_positions(text):
    """Python counts an emoji as 1 character and JavaScript counts it as 2."""
    return [0, *accumulate(2 if ord(char) > 0xFFFF else 1 for char in text)]


def find_names(model, text):
    """Returns positions and scores only, never the names."""
    if not text.strip():
        return []

    scores = {}
    for offset, piece in split_text(text):
        for found in model.predict_entities(piece, [LABEL, "address"], threshold=MIN_SCORE):
            start, end = trim(piece, found["start"], found["end"])
            if found["label"] == LABEL and is_name(piece[start:end]):
                place = (offset + start, offset + end)
                scores[place] = max(scores.get(place, 0), found["score"])

    position = javascript_positions(text)
    return [
        {"type": "NAME", "start": position[start], "end": position[end], "score": round(score, 2)}
        for (start, end), score in sorted(scores.items())
    ]
