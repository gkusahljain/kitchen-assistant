# Smart Kitchen AI

### *"Never Waste Food Again."*

[![Build Status](https://img.shields.io/badge/CI%2FCD-Passing-10b981?style=for-the-badge&logo=githubactions)](.github/workflows/ci-cd.yml)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker)](Dockerfile)
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

---

## 🌟 Overview

**Smart Kitchen AI** is a production-grade, startup-ready Smart Kitchen & Inventory Management Platform built to scale from individual household pantries to enterprise supply chains (Walmart, Amazon Fresh, Reliance Smart, BigBasket, hotels, dark stores, and hospitals).

Instead of tedious manual entry, users scan any food package or receipt. The platform runs a multi-stage **Computer Vision + Multi-OCR + Vision LLM** pipeline to extract:
- 📦 Product Name & Brand
- 📅 Expiry Date & Manufacturing Date
- 🏷️ Batch Number & Package Weight
- 📊 Storage Location & Barcode

---

## ⚡ Core Platform Capabilities

1. **AI Scanning Pipeline**:
   - OpenCV Image Processing (Perspective Correction, Auto-Crop, Blur Detection, CLAHE Contrast, Shadow Subtraction, Text ROI).
   - Multi-OCR Fallback Engine (EasyOCR → PaddleOCR → Tesseract).
   - Local Vision LLM Validation (Ollama Phi-3 / Llama 3.2 Vision / Qwen2.5 Vision).
   - Smart Date Parsing (EXP, Best Before, Use By, MFD, DD/MM/YYYY, MM/YYYY, text months, compact digits).

2. **Smart AI Meal Planner**:
   - 15+ Diet Profiles: Weight Loss, Muscle Building, Keto, Diabetic, Vegetarian, Jain, Vegan, Indian Meals, High Protein, Budget Friendly.
   - Prioritizes near-expiry ingredients first to eliminate food waste.
   - Automatically generates grocery shopping lists for missing ingredients.

3. **Multi-Tier Expiry Notifications**:
   - Automated alerts at 30, 15, 7, 4, 2, 1 days before expiry, on Expiry Day, and upon Expiration.

4. **Predictive Food Waste Analytics**:
   - Track inventory value ($), money saved ($), food saved (kg), and CO2 reduction.

5. **Enterprise Multi-Branch Support**:
   - Bulk camera scanner endpoints, multi-branch management, demand forecasting.

---

## 🛠️ Project Structure

```
smart-kitchen-ai/
├── backend/
│   ├── app/
│   │   ├── api/          # REST Routers (auth, inventory, ocr, ai, meal, analytics, enterprise)
│   │   ├── core/         # Config, Database engine, Security (JWT/Bcrypt)
│   │   ├── models/       # SQLAlchemy ORM Models
│   │   ├── schemas/      # Pydantic Schemas
│   │   ├── services/     # Business logic & services
│   │   ├── ocr/          # OpenCV Image Pipeline & Date Parser
│   │   ├── ai/           # Ollama Vision LLM client
│   │   └── notifications/# Tiered alert notification engine
│   └── tests/            # Pytest test suite
├── frontend/
│   ├── css/              # Glassmorphic Dark Design System
│   ├── js/               # SPA Routing, Scanner, Meal Planner, Chatbot, Analytics
│   └── index.html        # High-aesthetic Dashboard SPA
├── docs/                 # Architecture, API spec, ER Diagram, Deployment Guide
├── Dockerfile            # Containerization configuration
├── docker-compose.yml    # Full microservice orchestration
└── requirements.txt      # Clean, non-redundant dependencies
```

---

## 🚀 Quick Start Guide

### 1. Run via Python Virtual Environment

```powershell
# Create & Activate Virtual Environment
python -m venv .venv
& .venv\Scripts\Activate.ps1

# Install Dependencies
pip install -r requirements.txt

# Start FastAPI Backend Server
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

- **Interactive API Docs**: Visit [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **Frontend Dashboard**: Open [`frontend/index.html`](frontend/index.html) in your browser.

---

### 2. Run via Docker Compose

```bash
docker-compose up --build -d
```

---

## 📜 Documentation & Specifications

- 📐 [Architecture Specifications](docs/ARCHITECTURE.md)
- 🔌 [API Documentation](docs/API_DOCUMENTATION.md)
- 🗄️ [Database ER Diagram & Schema](docs/DATABASE_SCHEMA.md)
- 🚢 [Production Deployment Guide](docs/DEPLOYMENT_GUIDE.md)

---

### 📄 License

Distributed under the MIT License.
