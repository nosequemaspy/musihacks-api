FROM python:3.11-slim

# Install system dependencies (ffmpeg for audio, libpq-dev for psycopg2)
RUN apt-get update && \
    apt-get install -y --no-install-recommends ffmpeg libpq-dev gcc && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies
# Install CPU-only torch FIRST to avoid pulling CUDA (~5GB savings)
RUN pip install --no-cache-dir \
    torch torchaudio --index-url https://download.pytorch.org/whl/cpu
# Install tensorflow-cpu instead of full tensorflow (pulled by basic-pitch)
RUN pip install --no-cache-dir tensorflow-cpu
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY backend/ backend/
COPY frontend/ frontend/
COPY reference/ reference/

# Create tmp directories for audio processing
RUN mkdir -p /tmp/musihacks_chordify /tmp/musihacks_stems

# Render sets PORT env var
ENV PORT=8000

EXPOSE ${PORT}

CMD uvicorn backend.main:app --host 0.0.0.0 --port ${PORT}
