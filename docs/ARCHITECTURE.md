# Smart Kitchen AI – Architecture & System Specifications

**Tagline**: "Never Waste Food Again."

---

## 1. Executive Summary

Smart Kitchen AI is a high-concurrency, enterprise-ready Smart Kitchen & Inventory Management Platform designed for scale from home kitchens to enterprise supply chains (Walmart, Amazon Fresh, Reliance Smart, D-Mart, hotels, hospitals, and dark stores).

---

## 2. System Architecture Diagram

```
[ Camera / Mobile / Conveyor Scan ]
                │
                ▼
      [ FastAPI Backend Gateway ]
                │
    ┌───────────┼───────────────┐
    ▼           ▼               ▼
[ Computer Vision ] [ Multi-OCR Engine ] [ Ollama Vision AI ]
- Perspective Corr  - EasyOCR            - Phi-3
- Auto-Crop         - PaddleOCR          - Llama 3.2 Vision
- CLAHE Denoise     - Tesseract          - Qwen2.5 Vision
    │           │               │
    └───────────┼───────────────┘
                ▼
  [ Smart Date & Label Extractor ]
                │
                ▼
    [ PostgreSQL + Redis Cache ]
                │
    ┌───────────┴───────────────┐
    ▼                           ▼
[ Expiry Alert Engine ]   [ Smart AI Meal Planner ]
- 30d, 15d, 7d, 4d, 2d, 1d - 15+ Diet Profiles
- Push, Email, SMS        - Inventory-First Prioritisation
```

---

## 3. Computer Vision & OCR Pipeline

1. **Captured Image**: Ingestion via REST API multipart stream or WebRTC camera feed.
2. **Perspective Correction**: 4-point contour detection & homography matrix warping.
3. **Blur Detection**: Laplacian variance calculation; alerts user if blur variance < 80.
4. **Contrast & Shadow Subtraction**: Grayscale CLAHE (Clip Limit 3.0) + morphological background subtraction.
5. **Noise Reduction**: Bilateral filter (9x9) preserving dot-matrix text edges.
6. **Multi-Engine OCR**:
   - Primary: EasyOCR / PaddleOCR pass.
   - Secondary: Tesseract fallback pass.
7. **Smart Date Extractor**: RegEx patterns for DD/MM/YYYY, MM/YYYY, YYYY-MM-DD, text months, compact digits. Matches keywords (`EXP`, `BEST BEFORE`, `MFG`, `PKD`).
8. **Vision AI Validation**: If confidence < 0.85, executes Ollama Local Vision Model (`phi3` / `llama3.2-vision`) for field disambiguation.

---

## 4. Microservices Migration Roadmap

For enterprise scaling (>1 million daily scans):
- **Ingestion Service**: Go / Rust high-throughput camera handler.
- **AI Processing Queue**: Celery + RabbitMQ / Redis Streams cluster.
- **Database**: PostgreSQL Citus extension / Amazon Aurora Serverless v2.
- **Analytics Store**: ClickHouse / Snowflake for supply chain demand forecasting.
