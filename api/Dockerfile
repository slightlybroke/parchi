FROM python:3.12-slim@sha256:191083cdf6c7bda8c76158983163ead5d5cf7b77cf3033e805bb0f5296f51b4b AS runtime
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PARCHI_DATA_DIR=/data
COPY api/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && mkdir /data && chown 10001:10001 /data
COPY api/main.py api/domain.py api/models.py api/storage.py api/schema.sql ./api/
COPY fixtures/demo.json ./fixtures/
USER 10001:10001
CMD ["python", "-m", "uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]

FROM runtime AS test
USER root
COPY api/requirements-test.txt .
RUN pip install --no-cache-dir -r requirements-test.txt
COPY api/test_api.py ./api/
USER 10001:10001
CMD ["python", "-m", "unittest", "-v", "api.test_api"]

FROM runtime AS production
