FROM ghcr.io/astral-sh/uv:python3.13-trixie-slim
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_NO_CACHE=1 PYTHONUNBUFFERED=1 PATH="/app/.venv/bin:$PATH"

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev

# The model is part of the image, so the running service never needs the internet.
COPY model.py ./
RUN python -c "from model import load_model; load_model()"
ENV HF_HUB_OFFLINE=1

COPY names.py service.py ./
USER nobody
CMD ["python", "service.py"]
