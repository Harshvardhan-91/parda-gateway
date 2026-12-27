"""Downloads and loads the NER model."""

import json
import os
from pathlib import Path

# Both libraries send usage reports to their makers. This must be set before they are imported.
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
os.environ["ORT_DISABLE_TELEMETRY"] = "1"

from gliner import GLiNER  # noqa: E402
from huggingface_hub import snapshot_download  # noqa: E402

MODELS = Path(__file__).parent / "models"
CHOSEN = ("knowledgator/gliner-x-base", "onnx/model_quantized.onnx")


def load_model(name=CHOSEN[0], weights=CHOSEN[1]):
    """Downloads only the one copy we use, about 300 MB. After that it works without internet."""
    folder = MODELS / name.split("/")[-1]
    if not (folder / weights).exists():
        snapshot_download(name, allow_patterns=["*.json", weights], local_dir=folder)

    # The model asks for a big extra library just to split text into words. Spaces work well too.
    config_file = folder / "gliner_config.json"
    config = json.loads(config_file.read_text())
    if config.get("words_splitter_type") != "whitespace":
        config["words_splitter_type"] = "whitespace"
        config_file.write_text(json.dumps(config, indent=2))
    return GLiNER.from_pretrained(str(folder), load_onnx_model=True, onnx_model_file=weights)
