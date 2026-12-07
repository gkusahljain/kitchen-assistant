# Smart Kitchen AI – API Documentation

All endpoints are prefixed with `/api/v1`.

---

## 1. Authentication (`/api/v1/auth`)

### `POST /auth/register`
- **Request Body**:
```json
{
  "email": "user@example.com",
  "name": "Alex Johnson",
  "password": "SecurePassword123!",
  "role": "HomeUser",
  "dietary_preference": "High Protein"
}
```
- **Response** (`201 Created`): Returns user object.

### `POST /auth/login`
- **Response**: JWT access token + user details.

---

## 2. AI Scanning & OCR Pipeline (`/api/v1/ocr`)

### `POST /ocr/scan`
- **Content-Type**: `multipart/form-data`
- **Form Data**: `file` (Image binary)
- **Response**:
```json
{
  "product_name": "Amul Organic Whole Milk 1L",
  "brand": "Amul",
  "category": "Dairy & Eggs",
  "expiry_date": "2026-09-30",
  "manufacturing_date": "2026-08-01",
  "batch_number": "BCH-2026-9812",
  "package_size": "1L",
  "confidence_score": 0.96,
  "ocr_engine_used": "EasyOCR+OllamaVision"
}
```

### `POST /ocr/scan-and-save`
- **Form Data**: `file`, `storage_location`, `quantity`, `price`
- **Response**: Digits package and saves directly to database.

---

## 3. Inventory Management (`/api/v1/inventory`)

### `GET /inventory/items`
- **Query Params**: `search`, `category`, `status`, `storage_location`

### `POST /inventory/items`
- Adds item manually.

### `DELETE /inventory/items/{item_id}`
- Removes item from inventory.

---

## 4. Smart Meal Planner & AI Chatbot (`/api/v1/meal-planner`, `/api/v1/ai`)

### `GET /meal-planner/generate?diet_goal=Keto`
- Returns custom 7-day recipes using items nearing expiry + auto grocery shopping list.

### `POST /ai/chat`
- Natural language assistant & voice command router.
