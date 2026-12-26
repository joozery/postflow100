FROM python:3.12-slim AS base
ENV PYTHONUNBUFFERED=1 UV_PROJECT_ENVIRONMENT=/opt/venv PATH=/opt/venv/bin:$PATH \
    PYTHONPATH=/app/services/api:/app/services PLAYWRIGHT_BROWSERS_PATH=/opt/browsers
COPY --from=ghcr.io/astral-sh/uv:0.12 /uv /usr/local/bin/uv
WORKDIR /app/services
COPY services/pyproject.toml services/uv.lock ./
RUN uv sync --frozen --no-dev
COPY services/api ./api
COPY services/automation ./automation
COPY scripts /app/scripts
RUN useradd --system --home /home/app --create-home app \
    && mkdir -p /data/storage && chown app /data/storage /app

# Chromium: workers post with it, and the API uses it to check browser accounts.
FROM base AS worker
RUN playwright install --with-deps chromium
USER app
CMD ["celery", "-A", "automation.workers.celery_app", "worker", "--loglevel=info"]

FROM worker AS api
EXPOSE 8100
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8100", "--no-access-log"]
