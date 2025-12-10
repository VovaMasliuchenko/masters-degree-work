import time
from deep_translator import GoogleTranslator
import torch
from torch import nn
from transformers import BertTokenizer, BertModel
import pandas as pd
from sqlalchemy import create_engine, text
import os
import numpy as np
import re
from urllib.parse import quote_plus
from tqdm import tqdm  # <--- Додано для прогрес-бару

# --- 1. КОНФІГУРАЦІЯ ---
DB_USER = 'Vova'
RAW_PASSWORD = 'P@55w0rd!'
DB_PASSWORD = quote_plus(RAW_PASSWORD)
DB_HOST = 'localhost'
DB_PORT = '3306'
DB_NAME = 'scraperdata'

DB_CONNECTION_STR = f'mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}'

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(SCRIPT_DIR, "saved_model")

ASPECTS = ['quality', 'price', 'delivery', 'durability', 'usability']
SCORE_MAP = {0: -1.0, 1: 0.0, 2: 1.0}
translator = GoogleTranslator(source='auto', target='uk')

# --- ФУНКЦІЯ ОЧИЩЕННЯ ---
def clean_text(text):
    if not isinstance(text, str):
        return ""
    
    text = re.sub(r'<[^>]+>', ' ', text)
    text = re.sub(r'&[^;]+;', ' ', text)
    text = re.sub(r'http\S+', '', text)
    text = re.sub(r'\s+', ' ', text).strip()
    
    try:
        if len(text) > 3:
            # Для швидкості можна вимкнути переклад, якщо не критично
            # text = translator.translate(text)
            # time.sleep(0.2)
            pass
    except Exception as e:
        # print(f"⚠️ Помилка перекладу: {e}")
        pass
    
    return text

# --- 2. АРХІТЕКТУРА ---
class MultiAspectABSA(nn.Module):
    def __init__(self, pretrained="bert-base-uncased", num_labels_per_aspect=3):
        super().__init__()
        self.bert = BertModel.from_pretrained(pretrained)
        self.drop = nn.Dropout(0.3)
        # ВАЖЛИВО: Повернув правильні назви змінних як у saved_model
        self.classifier_quality = nn.Linear(self.bert.config.hidden_size, num_labels_per_aspect)
        self.classifier_price = nn.Linear(self.bert.config.hidden_size, num_labels_per_aspect)
        self.classifier_delivery = nn.Linear(self.bert.config.hidden_size, num_labels_per_aspect)
        self.classifier_durability = nn.Linear(self.bert.config.hidden_size, num_labels_per_aspect)
        self.classifier_usability = nn.Linear(self.bert.config.hidden_size, num_labels_per_aspect)

    def forward(self, input_ids, attention_mask):
        outputs = self.bert(input_ids=input_ids, attention_mask=attention_mask)
        cls = self.drop(outputs.pooler_output)
        return {
            'quality': self.classifier_quality(cls),
            'price': self.classifier_price(cls),
            'delivery': self.classifier_delivery(cls),
            'durability': self.classifier_durability(cls),
            'usability': self.classifier_usability(cls)
        }

# --- 3. ЗАВАНТАЖЕННЯ ---
def load_model_and_tokenizer():
    print(f"⏳ Загрузка модели из: {MODEL_DIR}")
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"⚙️ Используется устройство: {device}")
    
    tokenizer = BertTokenizer.from_pretrained(MODEL_DIR)
    model = MultiAspectABSA(num_labels_per_aspect=3)
    model.load_state_dict(torch.load(os.path.join(MODEL_DIR, "model.pt"), map_location=device))
    model.to(device)
    model.eval()
    return model, tokenizer, device

# --- 4. ОСНОВНА ЛОГІКА ---
def update_reviews():
    engine = create_engine(DB_CONNECTION_STR)
    
    print("📥 Чтение необработанных отзывов из MySQL...")
    query = """
    SELECT review_id, review_text 
    FROM reviews 
    WHERE aspect_quality IS NULL AND review_text IS NOT NULL AND review_text != ''
    """
    
    with engine.connect() as connection:
        df = pd.read_sql(text(query), connection)
    
    if df.empty:
        print("✅ Все отзывы уже обработаны! Нечего обновлять.")
        return

    print(f"🚀 Найдено {len(df)} новых отзывов. Очистка и анализ...")

    # Очистка тексту (з прогрес-баром, бо це може бути довго через переклад)
    print("🧹 Очистка текстів...")
    tqdm.pandas() # Активуємо tqdm для pandas
    clean_reviews_text = df['review_text'].progress_apply(clean_text).tolist()
    
    review_ids = df['review_id'].tolist()
    model, tokenizer, device = load_model_and_tokenizer()
    
    updates = []
    batch_size = 32
    
    # Створюємо список індексів для батчів
    total_batches = (len(clean_reviews_text) + batch_size - 1) // batch_size

    print("🧠 Аналіз нейромережею...")
    
    # Використовуємо tqdm для відображення прогресу
    for i in tqdm(range(0, len(clean_reviews_text), batch_size), total=total_batches, unit="batch"):
        batch_texts = clean_reviews_text[i:i+batch_size]
        batch_ids = review_ids[i:i+batch_size]
        
        encoded = tokenizer(
            batch_texts, padding=True, truncation=True, max_length=128, return_tensors="pt"
        ).to(device)
        
        with torch.no_grad():
            outputs = model(encoded['input_ids'], encoded['attention_mask'])
        
        for idx, r_id in enumerate(batch_ids):
            row_update = {'review_id': int(r_id)} 
            sum_scores = 0.0
            
            for aspect in ASPECTS:
                logits = outputs[aspect][idx]
                pred_class = torch.argmax(logits).item()
                score = SCORE_MAP[pred_class]
                
                row_update[f'aspect_{aspect}'] = score
                sum_scores += score
            
            row_update['general_sentiment'] = round(sum_scores / len(ASPECTS), 2)
            updates.append(row_update)

    print("✅ Анализ завершен. Запись в базу...")

    stmt = text("""
        UPDATE reviews 
        SET 
            aspect_quality = :aspect_quality,
            aspect_price = :aspect_price,
            aspect_delivery = :aspect_delivery,
            aspect_durability = :aspect_durability,
            aspect_usability = :aspect_usability,
            general_sentiment = :general_sentiment
        WHERE review_id = :review_id
    """)

    with engine.begin() as conn:
        conn.execute(stmt, updates)
            
    print(f"🎉 Успешно обновлено {len(updates)} отзывов.")

if __name__ == "__main__":
    try:
        update_reviews()
    except Exception as e:
        print(f"❌ Произошла ошибка: {e}")