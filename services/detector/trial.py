"""
Tries a model on the hand-written names exam.

    uv run trial.py                                                        # the model we chose
    uv run trial.py knowledgator/gliner-pii-base-v1.0 onnx/model_quint8.onnx

What we found (caught / false alarms, at the best score for each):

    model                                 names       addresses
    gliner-x-base, compressed             29/30, 1    11/16, 12    <- chosen, best for names
    gliner-pii-base-v1.0, compressed      24/30, 6    12/16, 1
    gliner_multi_pii-v1, compressed       16/30       5/16
    gliner_multi-v2.1, compressed         12/30       0/16
"""

import json
import re
import resource
import sys
import time
from pathlib import Path

from gliner import GLiNER
from huggingface_hub import snapshot_download

HERE = Path(__file__).parent
EXAM = HERE.parents[1] / "benchmark" / "names-exam.txt"
CHOSEN = ("knowledgator/gliner-x-base", "onnx/model_quantized.onnx")
LABELS = {"NAME": "person name", "ADDRESS": "address"}
SCORES = [0.3, 0.4, 0.5, 0.6]


def load_model(name, weights):
    """Downloads only the one copy we use, about 300 MB. After that it works without internet."""
    folder = HERE / "models" / name.split("/")[-1]
    if not (folder / weights).exists():
        snapshot_download(name, allow_patterns=["*.json", weights], local_dir=folder)

    # The model asks for a big extra library just to split text into words. Spaces work well too.
    config_file = folder / "gliner_config.json"
    config = json.loads(config_file.read_text())
    if config.get("words_splitter_type") != "whitespace":
        config["words_splitter_type"] = "whitespace"
        config_file.write_text(json.dumps(config, indent=2))
    return GLiNER.from_pretrained(str(folder), load_onnx_model=True, onnx_model_file=weights)


def read_exam():
    """Turns "mera naam {NAME:Asha} hai" into the plain text and the positions to hide."""
    messages = []
    for line in EXAM.read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        text, secrets, position = "", [], 0
        for match in re.finditer(r"\{([A-Z]+):([^}]*)\}", line):
            text += line[position : match.start()]
            secrets.append((match[1], len(text), len(text) + len(match[2])))
            text += match[2]
            position = match.end()
        messages.append((text + line[position:], secrets))
    return messages


def is_hidden(text, start, end, findings):
    """A secret is caught only if every letter and digit in it is hidden."""
    return all(
        any(f["start"] <= i < f["end"] for f in findings)
        for i in range(start, end)
        if text[i].isalnum()
    )


def main():
    name, weights = sys.argv[1:3] if len(sys.argv) > 2 else CHOSEN
    model = load_model(name, weights)
    messages = read_exam()

    answers, times = [], []
    for text, _ in messages:
        started = time.perf_counter()
        answers.append(model.predict_entities(text, list(LABELS.values()), threshold=SCORES[0]))
        times.append((time.perf_counter() - started) * 1000)

    print(f"\n{name}, {len(messages)} messages")
    for kind, label in LABELS.items():
        for score in SCORES:
            total = caught = false_alarms = 0
            for (text, secrets), answer in zip(messages, answers):
                findings = [f for f in answer if f["label"] == label and f["score"] >= score]
                for secret_kind, start, end in secrets:
                    if secret_kind == kind:
                        total += 1
                        caught += is_hidden(text, start, end, findings)
                false_alarms += sum(
                    not any(f["start"] < end and start < f["end"] for _, start, end in secrets)
                    for f in findings
                )
            print(f"  {kind:8} score {score}: {caught}/{total} caught, {false_alarms} false alarms")

    memory = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024
    print(f"  {sorted(times)[len(times) // 2]:.0f} ms for a normal message, {memory} MB of memory")


if __name__ == "__main__":
    main()
