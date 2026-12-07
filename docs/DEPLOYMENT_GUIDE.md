# Smart Kitchen AI – Deployment Guide

## 1. Local Development Setup

```powershell
# 1. Clone & create virtual environment
python -m venv .venv
& .venv\Scripts\Activate.ps1

# 2. Install dependencies
pip install -r requirements.txt

# 3. Launch Backend API (Port 8000)
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload

# 4. Access Frontend & Docs
# Open frontend/index.html in browser or visit http://127.0.0.1:8000/docs
```

---

## 2. Docker & Docker Compose Setup

```bash
# Build and run entire microservice stack (FastAPI, Postgres, Redis, Ollama)
docker-compose up --build -d

# Verify containers
docker-compose ps

# Pull Ollama vision model inside container
docker exec -it smart_kitchen_ollama ollama pull phi3
```

---

## 3. Production Deployment (Kubernetes / AWS ECS)

1. Set `ENVIRONMENT=production` in `.env`.
2. Configure Managed PostgreSQL (AWS RDS / Supabase) & Redis ElastiCache.
3. Deploy Docker container image via Kubernetes Helm Chart or AWS Copilot.
4. Mount SSL Certificate via Nginx / Cloudflare Ingress Proxy.
