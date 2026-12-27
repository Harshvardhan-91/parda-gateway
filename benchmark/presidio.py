# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = [
#   "presidio-analyzer==2.2.366",
#   "en-core-web-lg @ https://github.com/explosion/spacy-models/releases/download/en_core_web_lg-3.8.0/en_core_web_lg-3.8.0-py3-none-any.whl",
# ]
# ///
"""Runs Microsoft Presidio for compare.ts. Reads a JSON list of texts, prints what it found in each."""

import json
import sys

from presidio_analyzer import AnalyzerEngine, RecognizerRegistry
from presidio_analyzer.predefined_recognizers import (
    CreditCardRecognizer,
    EmailRecognizer,
    InAadhaarRecognizer,
    InPanRecognizer,
    PhoneRecognizer,
    SpacyRecognizer,
)

# The Indian checks are off by default. They are turned on here, and phone numbers are set to India,
# to give Presidio its best chance. It has no check for UPI IDs.
RECOGNIZERS = [
    SpacyRecognizer(),
    PhoneRecognizer(supported_regions=["IN"]),
    EmailRecognizer(),
    InAadhaarRecognizer(),
    InPanRecognizer(),
    CreditCardRecognizer(),
]
# LOCATION is the closest thing it has to an address.
ENTITIES = ["PERSON", "LOCATION", "PHONE_NUMBER", "EMAIL_ADDRESS", "IN_AADHAAR", "IN_PAN", "CREDIT_CARD"]


def main() -> None:
    texts: list[str] = json.load(sys.stdin)
    analyzer = AnalyzerEngine(registry=RecognizerRegistry(recognizers=RECOGNIZERS))

    answers = []
    for text in texts:
        # JavaScript counts an emoji as two characters, and Python as one.
        def position(index: int, text: str = text) -> int:
            return len(text[:index].encode("utf-16-le")) // 2

        answers.append(
            [
                {"type": r.entity_type, "start": position(r.start), "end": position(r.end), "score": r.score}
                for r in analyzer.analyze(text, language="en", entities=ENTITIES)
            ]
        )
    json.dump(answers, sys.stdout)


if __name__ == "__main__":
    main()
