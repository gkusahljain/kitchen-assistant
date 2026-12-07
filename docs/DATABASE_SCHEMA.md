# Smart Kitchen AI – Database Schema & ER Diagram

## Mermaid Entity Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--o{ INVENTORY_ITEMS : owns
    USERS ||--o{ MEAL_PLANS : creates
    PRODUCT_CATALOG ||--o{ INVENTORY_ITEMS : classifies
    INVENTORY_ITEMS ||--o{ EXPIRY_ALERTS : triggers

    USERS {
        int id PK
        string email UK
        string name
        string hashed_password
        string role
        string dietary_preference
        datetime created_at
    }

    PRODUCT_CATALOG {
        int id PK
        string barcode UK
        string name
        string brand
        string category
        float calories_per_100g
        float protein_g
    }

    INVENTORY_ITEMS {
        int id PK
        int user_id FK
        int product_id FK
        string product_name
        string brand
        string category
        datetime expiry_date
        datetime manufacturing_date
        string batch_number
        string barcode
        string weight
        float quantity
        string storage_location
        float price
        float confidence_score
        string status
        datetime created_at
    }

    EXPIRY_ALERTS {
        int id PK
        int item_id FK
        int user_id FK
        string alert_tier
        string message
        boolean is_read
        datetime created_at
    }

    MEAL_PLANS {
        int id PK
        int user_id FK
        string diet_goal
        string title
        text breakfast
        text lunch
        text dinner
        float total_calories
        datetime created_at
    }
```
