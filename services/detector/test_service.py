"""These tests use a pretend model, so they are fast and need no download. All names are made up."""

import re

import pytest
from fastapi.testclient import TestClient

from names import OVERLAP, PIECE, split_text
from service import create_app


class PretendModel:
    """Says that every one of the given words is a name."""

    def __init__(self, *names, label="person name"):
        self.names = names
        self.label = label

    def predict_entities(self, text, _labels, threshold):
        assert len(text) <= PIECE
        return [
            {"start": m.start(), "end": m.end(), "label": self.label, "score": 0.9}
            for name in self.names
            for m in re.finditer(re.escape(name), text)
        ]


class BrokenModel:
    def predict_entities(self, text, _labels, threshold):
        raise RuntimeError(f"failed on {text}")


def ask(model, body):
    return TestClient(create_app(model)).post("/detect", json=body)


def found(model, text):
    """The hidden parts, cut out the way JavaScript would do it."""
    units = text.encode("utf-16-le")
    findings = ask(model, {"text": text}).json()["findings"]
    return [units[f["start"] * 2 : f["end"] * 2].decode("utf-16-le") for f in findings]


def test_returns_positions_but_never_the_name():
    response = ask(PretendModel("Asha Rao"), {"text": "main Asha Rao hoon"})
    assert response.status_code == 200
    assert response.json() == {"findings": [{"type": "NAME", "start": 5, "end": 13, "score": 0.9}]}


@pytest.mark.parametrize("text", ["😀 main Asha hoon", "👨‍👩‍👧 Asha 😀 Asha", "नमस्ते 🙏 Asha"])
def test_positions_are_right_after_an_emoji(text):
    assert set(found(PretendModel("Asha"), text)) == {"Asha"}


@pytest.mark.parametrize("filler", ["loan ", "x", "लोन "])
@pytest.mark.parametrize("before", range(PIECE - 2 * OVERLAP, PIECE + 20, 7))
def test_finds_a_name_anywhere_in_a_long_text(filler, before):
    start = (filler * PIECE)[:before]
    assert "Asha Rao" in found(PretendModel("Asha Rao"), f"{start} Asha Rao {filler * 500}")


def test_pieces_cover_the_whole_text():
    text = "loan status batao " * 1000
    position = 0
    for start, piece in split_text(text):
        assert start <= position
        assert text[start : start + len(piece)] == piece
        position = start + len(piece)
    assert position == len(text)


@pytest.mark.parametrize("word", ["PAN", "aadhaar", "PAN card", "987654321012", "UPI"])
def test_ignores_words_that_are_not_names(word):
    assert found(PretendModel(word), f"mera {word} hai") == []


def test_ignores_other_labels_and_empty_text():
    assert found(PretendModel("Pune", label="address"), "main Pune me hoon") == []
    assert found(PretendModel("a"), "  ") == []


@pytest.mark.parametrize("body", [{}, {"text": 5}, {"texts": "Asha Rao"}, {"text": "Asha " * 20_001}])
def test_bad_requests_do_not_repeat_the_text(body):
    response = ask(PretendModel(), body)
    assert response.status_code == 400
    assert response.json() == {"error": "invalid_request"}


def test_a_crash_does_not_show_the_text(capsys):
    response = ask(BrokenModel(), {"text": "main Asha Rao hoon"})
    assert response.status_code == 500
    assert response.json() == {"error": "detection_failed"}
    output = capsys.readouterr()
    assert "Asha" not in output.out + output.err


def test_health():
    assert TestClient(create_app(PretendModel())).get("/health").json() == {"status": "ok"}


@pytest.mark.parametrize(
    ("marked", "name"),
    [
        ("PAN ABCDE1234F", "ABCDE1234F"),
        ("aadhaar card: Asha Rao", "Asha Rao"),
        ("Asha Rao, PAN", "Asha Rao"),
        ("Panna Rao", "Panna Rao"),
        ("PAN1 Rao", "PAN1 Rao"),
        ("Asha Pan Rao", "Asha Pan Rao"),
    ],
)
def test_cuts_words_like_pan_from_the_edges(marked, name):
    assert found(PretendModel(marked), f"mera {marked} hai") == [name]
