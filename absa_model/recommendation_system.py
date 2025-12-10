from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Dict, List, Optional
import pandas as pd
from sqlalchemy import create_engine, text
from urllib.parse import quote_plus
import uvicorn
import json
import numpy as np # ПОТРІБНО ДЛЯ log10
from fastapi.middleware.cors import CORSMiddleware

# --- 1. КОНФІГУРАЦІЯ БД ---
DB_USER = 'Vova'
RAW_PASSWORD = 'P@55w0rd!'
DB_HOST = 'localhost'
DB_PORT = '3306'
DB_NAME = 'scraperdata'

DB_PASSWORD = quote_plus(RAW_PASSWORD)
DB_CONNECTION_STR = f'mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}'

# --- 2. МОДЕЛІ ДАНИХ ---

class UserPriorities(BaseModel):
    quality: float = 0.5
    price: float = 0.2
    durability: float = 0.3
    delivery: float = 0.0
    usability: float = 0.0
    limit: int = 3

class AspectBreakdown(BaseModel):
    positive: int
    neutral: int
    negative: int

class ProductDetail(BaseModel):
    product_id: int
    product_name: str
    product_url: Optional[str] = None
    product_image: Optional[str] = None
    price_text: Optional[str] = None
    category: str
    
    total_score: float
    general_score: float
    review_count: int
    
    radar_data: Dict[str, float]
    breakdown: Dict[str, AspectBreakdown]

class RecommendationResponse(BaseModel):
    recommendations: Dict[str, List[ProductDetail]]

# --- 3. СЕРВІС ---
class RecommendationService:
    def __init__(self):
        self.engine = create_engine(DB_CONNECTION_STR)
        self.data_cache = None
        self.reload_data()

    def reload_data(self):
        print("🔄 Завантаження та агрегація даних з MySQL...")
        
        query = """
        SELECT 
            p.id as product_id,
            p.name as product_name,
            p.url as product_url,
            p.price as price_text,
            p.keyword as category,
            
            (
                SELECT ac.color 
                FROM product_color pc
                JOIN available_color ac ON pc.color_id = ac.id
                WHERE pc.product_id = p.id
                LIMIT 1
            ) as product_image,

            COUNT(r.review_id) as total_reviews,
            
            AVG(r.aspect_quality) as avg_quality,
            AVG(r.aspect_price) as avg_price,
            AVG(r.aspect_delivery) as avg_delivery,
            AVG(r.aspect_durability) as avg_durability,
            AVG(r.aspect_usability) as avg_usability,
            
            AVG(r.general_sentiment) as general_score,

            SUM(CASE WHEN r.aspect_quality > 0.3 THEN 1 ELSE 0 END) as q_pos,
            SUM(CASE WHEN r.aspect_quality BETWEEN -0.3 AND 0.3 THEN 1 ELSE 0 END) as q_neu,
            SUM(CASE WHEN r.aspect_quality < -0.3 THEN 1 ELSE 0 END) as q_neg,
            
            SUM(CASE WHEN r.aspect_price > 0.3 THEN 1 ELSE 0 END) as p_pos,
            SUM(CASE WHEN r.aspect_price BETWEEN -0.3 AND 0.3 THEN 1 ELSE 0 END) as p_neu,
            SUM(CASE WHEN r.aspect_price < -0.3 THEN 1 ELSE 0 END) as p_neg,
            
            SUM(CASE WHEN r.aspect_durability > 0.3 THEN 1 ELSE 0 END) as d_pos,
            SUM(CASE WHEN r.aspect_durability BETWEEN -0.3 AND 0.3 THEN 1 ELSE 0 END) as d_neu,
            SUM(CASE WHEN r.aspect_durability < -0.3 THEN 1 ELSE 0 END) as d_neg,
            
            SUM(CASE WHEN r.aspect_delivery > 0.3 THEN 1 ELSE 0 END) as del_pos,
            SUM(CASE WHEN r.aspect_delivery BETWEEN -0.3 AND 0.3 THEN 1 ELSE 0 END) as del_neu,
            SUM(CASE WHEN r.aspect_delivery < -0.3 THEN 1 ELSE 0 END) as del_neg,
            
            SUM(CASE WHEN r.aspect_usability > 0.3 THEN 1 ELSE 0 END) as u_pos,
            SUM(CASE WHEN r.aspect_usability BETWEEN -0.3 AND 0.3 THEN 1 ELSE 0 END) as u_neu,
            SUM(CASE WHEN r.aspect_usability < -0.3 THEN 1 ELSE 0 END) as u_neg

        FROM products p
        JOIN reviews r ON p.id = r.product_id
        WHERE r.aspect_quality IS NOT NULL
        GROUP BY p.id, p.name, p.keyword, p.url, p.price
        """
        
        try:
            with self.engine.connect() as conn:
                self.data_cache = pd.read_sql(text(query), conn)
            
            self.data_cache['category'] = self.data_cache['category'].astype(str).str.capitalize()
            print(f"✅ Дані успішно завантажено: {len(self.data_cache)} товарів.")
            
        except Exception as e:
            print(f"❌ Помилка завантаження даних: {e}")
            self.data_cache = pd.DataFrame()

    def get_product_object(self, row, final_score=0.0):
        return {
            "product_id": int(row['product_id']),
            "product_name": row['product_name'],
            "product_url": row['product_url'],
            "product_image": row['product_image'],
            "price_text": row['price_text'],
            "category": row['category'],
            
            "total_score": round(final_score, 2),
            "general_score": round(row['general_score'] or 0, 2),
            "review_count": int(row['total_reviews']),
            
            "radar_data": {
                "quality": round(row['avg_quality'] or 0, 2),
                "price": round(row['avg_price'] or 0, 2),
                "delivery": round(row['avg_delivery'] or 0, 2),
                "durability": round(row['avg_durability'] or 0, 2),
                "usability": round(row['avg_usability'] or 0, 2)
            },
            
            "breakdown": {
                "quality": {"positive": int(row['q_pos']), "neutral": int(row['q_neu']), "negative": int(row['q_neg'])},
                "price": {"positive": int(row['p_pos']), "neutral": int(row['p_neu']), "negative": int(row['p_neg'])},
                "delivery": {"positive": int(row['del_pos']), "neutral": int(row['del_neu']), "negative": int(row['del_neg'])},
                "durability": {"positive": int(row['d_pos']), "neutral": int(row['d_neu']), "negative": int(row['d_neg'])},
                "usability": {"positive": int(row['u_pos']), "neutral": int(row['u_neu']), "negative": int(row['u_neg'])}
            }
        }

    def calculate(self, priorities: dict, top_k: int = 3, min_reviews: int = 1):
        if self.data_cache is None or self.data_cache.empty:
            return {}

        df = self.data_cache.copy()
        df = df[df['total_reviews'] >= min_reviews]

        col_map = {
            'quality': 'avg_quality', 'price': 'avg_price', 
            'delivery': 'avg_delivery', 'durability': 'avg_durability', 
            'usability': 'avg_usability'
        }
        
        # --- ПАРАМЕТРИ ЗГЛАДЖУВАННЯ ---
        CONFIDENCE_THRESHOLD = 10  # Скільки треба відгуків, щоб ми "повірили" оцінці на 100%
        DEFAULT_SCORE = 0.0        # Оцінка "за замовчуванням" (нейтральна)

        def get_score(row):
            # 1. Рахуємо "Чистий" рейтинг на основі пріоритетів
            raw_sentiment = 0
            for aspect, weight in priorities.items():
                col = col_map.get(aspect)
                if col and pd.notnull(row[col]):
                    raw_sentiment += row[col] * weight
            
            # 2. Застосовуємо "Згладжування" (Bayesian Smoothing)
            # Якщо відгуків мало (n < 10), оцінка сильно тягнеться до 0.
            # Якщо відгуків багато, оцінка майже дорівнює raw_sentiment.
            n = row['total_reviews']
            smoothed_score = (raw_sentiment * n + DEFAULT_SCORE * CONFIDENCE_THRESHOLD) / (n + CONFIDENCE_THRESHOLD)
            
            # 3. Бонус за популярність (Logarithmic boost)
            # log10(10) = 1, log10(100) = 2.
            # Ми додаємо невеликий бонус (0.1 за кожен порядок популярності)
            popularity_bonus = np.log10(n + 1) * 0.1
            
            return smoothed_score + popularity_bonus

        df['final_score'] = df.apply(get_score, axis=1)

        result = {}
        categories = df['category'].unique()

        for cat in categories:
            cat_products = df[df['category'] == cat].sort_values(by='final_score', ascending=False).head(top_k)
            cat_list = []
            for _, row in cat_products.iterrows():
                cat_list.append(self.get_product_object(row, row['final_score']))
            
            if cat_list:
                result[cat] = cat_list
        
        return result

    def get_single_stats(self, product_id: int):
        if self.data_cache is None: return None
        row = self.data_cache[self.data_cache['product_id'] == product_id]
        if row.empty: return None
        return self.get_product_object(row.iloc[0], 0.0)

# --- 4. API ---
app = FastAPI(title="HouseMakers API")
service = RecommendationService()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/recommend", response_model=RecommendationResponse)
def get_recommendations(priorities: UserPriorities):
    weights = priorities.dict()
    limit = weights.pop('limit', 3)
    results = service.calculate(weights, top_k=limit, min_reviews=1)
    return {"recommendations": results}

@app.get("/product/{product_id}/stats", response_model=ProductDetail)
def get_product_stats(product_id: int):
    stats = service.get_single_stats(product_id)
    if not stats:
        raise HTTPException(status_code=404, detail="Product not found")
    return stats

@app.post("/refresh")
def refresh_data():
    service.reload_data()
    return {"status": "ok", "count": len(service.data_cache)}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)