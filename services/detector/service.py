"""
The detector service. The gateway sends a text and gets back where the names are.

    uv run service.py
"""

import os
from threading import Lock

import uvicorn
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from names import find_names


class DetectRequest(BaseModel):
    text: str = Field(max_length=100_000)


def create_app(model):
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    # One message at a time, so many messages together can't fill the memory.
    lock = Lock()

    @app.exception_handler(RequestValidationError)
    def invalid_request(_request, _error):
        # The usual answer repeats what was sent, and that can be personal data.
        return JSONResponse({"error": "invalid_request"}, status_code=400)

    @app.get("/health")
    def health():
        return {"status": "ok"}

    @app.post("/detect")
    def detect(request: DetectRequest):
        try:
            with lock:
                return {"findings": find_names(model, request.text)}
        except Exception as error:
            # Only the kind of error is printed, because its message can contain the text.
            print(f"Detection failed: {type(error).__name__}")
            return JSONResponse({"error": "detection_failed"}, status_code=500)

    return app


if __name__ == "__main__":
    from model import load_model

    print("Loading the model. If it is not here yet, about 300 MB is downloaded first.")
    # Only this computer can connect. In Docker, only the gateway can.
    host = os.environ.get("DETECTOR_HOST", "127.0.0.1")
    port = int(os.environ.get("DETECTOR_PORT", "8000"))
    # No line for every request, because Docker asks for /health every few seconds.
    uvicorn.run(create_app(load_model()), host=host, port=port, access_log=False)
