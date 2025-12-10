import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { 
  Star, ShieldCheck, Truck, DollarSign, PenTool, 
  TrendingUp, X, BarChart3, ShoppingCart, LayoutGrid,
  ChevronLeft, ChevronRight, Trophy, Hammer, Ruler, ArrowRight
} from 'lucide-react';
import { 
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend 
} from 'recharts';
import axios from 'axios';
import { toast, ToastContainer } from "react-toastify";
import { addDoc, collection } from "firebase/firestore";
import { db } from "../firebase"; 

const API_URL = 'http://localhost:8000';
const ITEMS_PER_PAGE = 9;

// Карта категорий (какие слова искать в базе для каждого URL)
const RELATED_CATEGORIES = {
    "плитка": ["плитка", "tile", "керамограніт"],
    "клей": ["клей", "glue", "cerasit"], // Добавили отдельно для второго шага
    "ламінат": ["ламінат", "підкладка", "плінтус", "laminate"],
    "фарба": ["фарба", "валик", "paint"] 
};

// Компонент слайдера
const PrioritySlider = ({ label, value, onChange, icon: Icon, color }) => (
  <div className="mb-5 animate-in slide-in-from-left duration-300">
    <div className="flex justify-between items-center mb-2">
      <div className={`flex items-center gap-2 font-medium ${color}`}>
        <Icon size={18} />
        <span>{label}</span>
      </div>
      <span className="bg-white border border-gray-200 px-2 py-0.5 rounded text-sm font-bold text-gray-700">
        {value.toFixed(1)}
      </span>
    </div>
    <input type="range" min="0" max="1" step="0.1" value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600 hover:accent-blue-700"/>
  </div>
);

// Компонент модального окна
const ProductModal = ({ productId, onClose }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API_URL}/product/${productId}/stats`)
      .then(res => { setData(res.data); setLoading(false); })
      .catch(err => { console.error(err); setLoading(false); });
  }, [productId]);

  if (!data && !loading) return null;

  const radarData = data ? [
    { subject: 'Якість', value: data.radar_data.quality, fullMark: 1 },
    { subject: 'Ціна', value: data.radar_data.price, fullMark: 1 },
    { subject: 'Доставка', value: data.radar_data.delivery, fullMark: 1 },
    { subject: 'Довговічність', value: data.radar_data.durability, fullMark: 1 },
    { subject: 'Зручність', value: data.radar_data.usability, fullMark: 1 },
  ] : [];

  const barData = data ? Object.keys(data.breakdown).map(key => {
    const names = { quality: "Якість", price: "Ціна", delivery: "Доставка", durability: "Довговіч.", usability: "Зручність" };
    return {
      name: names[key] || key,
      Позитивні: data.breakdown[key].positive,
      Нейтральні: data.breakdown[key].neutral,
      Негативні: data.breakdown[key].negative,
    };
  }) : [];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-center items-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto shadow-2xl relative animate-in fade-in zoom-in duration-200">
        <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-gray-100 hover:bg-gray-200 rounded-full transition-colors z-10"><X size={24} /></button>
        {loading ? (
          <div className="h-96 flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>
        ) : (
          <div className="p-8">
            <div className="mb-8 border-b border-gray-100 pb-6">
              <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-bold uppercase tracking-wider">ID: {data.product_id}</span>
              <h2 className="text-3xl font-bold text-gray-900 mt-2">{data.product_name}</h2>
              <p className="text-lg text-gray-500 mt-1">
                Загальний рейтинг AI: <span className={`font-bold ${data.general_score > 0.3 ? 'text-green-600' : 'text-amber-600'}`}>{data.general_score.toFixed(2)}</span> • 
                Базується на <span className="font-bold text-slate-800">{data.total_reviews}</span> відгуках
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex flex-col">
                <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2"><Radar size={20} className="text-blue-500"/> Профіль товару</h3>
                <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%"><RadarChart cx="50%" cy="50%" outerRadius="65%" data={radarData}><PolarGrid gridType="polygon" stroke="#e2e8f0" /><PolarAngleAxis dataKey="subject" tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }} /><PolarRadiusAxis angle={30} domain={[-1, 1]} tick={false} axisLine={false} /><Radar name="Оцінка" dataKey="value" stroke="#2563eb" strokeWidth={3} fill="#3b82f6" fillOpacity={0.5} /><Tooltip /></RadarChart></ResponsiveContainer></div>
              </div>
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex flex-col">
                <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2"><BarChart3 size={20} className="text-green-500"/> Статистика відгуків</h3>
                <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={barData} layout="vertical" margin={{ top: 20, right: 10, left: 30, bottom: 5 }} barSize={15}><XAxis type="number" hide /><YAxis dataKey="name" type="category" tick={{fontSize: 11, fill: '#475569', fontWeight: 500}} width={70} /><Tooltip cursor={{fill: '#f1f5f9'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}/><Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px' }}/><Bar dataKey="Позитивні" stackId="a" fill="#4ade80" radius={[0, 4, 4, 0]} /><Bar dataKey="Нейтральні" stackId="a" fill="#cbd5e1" /><Bar dataKey="Негативні" stackId="a" fill="#f87171" radius={[4, 0, 0, 4]} /></BarChart></ResponsiveContainer></div>
              </div>
            </div>
            <div className="mt-8 flex justify-end">
               <button onClick={() => data.product_url ? window.open(data.product_url, '_blank') : alert("Посилання відсутнє")} className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-700 transition flex items-center gap-2 shadow-lg shadow-blue-200"><ShoppingCart size={20}/> Перейти в магазин</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// --- 3. ГОЛОВНА СТОРІНКА (З ЛОГІКОЮ КРОКІВ) ---
export default function ProductsPage() {
  const { category } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  
  // Дані про сервіс
  const serviceData = location.state?.serviceData;
  // Дані про попередній продукт (якщо ми на 2-му кроці)
  const previousProduct = location.state?.previousProduct;
  // Площа, передана з попереднього кроку (якщо є)
  const initialAreaSize = location.state?.areaSize || 10;

  const [activeTab, setActiveTab] = useState('recommended'); 
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  
  const [areaSize, setAreaSize] = useState(initialAreaSize); 
  const [priorities, setPriorities] = useState({
    quality: 0.5, price: 0.2, durability: 0.3, delivery: 0.0, usability: 0.0
  });

  // --- ОБРОБКА КЛІКУ НА "ЗАМОВИТИ" / "ДАЛІ" ---
  const handleProductAction = async (product, e) => {
    e.stopPropagation(); 
    if (!serviceData) return;

    const userId = sessionStorage.getItem("user-id");
    if (!userId) { toast.error("Please login!"); navigate("/login"); return; }

    // 1. Якщо ми на етапі "Плитка" і ще не вибрали клей -> йдемо на етап "Клей"
    if (category && category.toLowerCase().includes("плитка") && !previousProduct) {
       navigate(`/productsPage/клей`, {
         state: {
            serviceData: serviceData,
            previousProduct: {
                ...product,
                price_parsed: parseFloat(product.price_text?.replace(/[^0-9.]/g, '') || 0)
            },
            areaSize: areaSize // Передаємо площу, щоб не вводити знову
         }
       });
       toast.info("Чудово! Тепер оберіть клей для плитки.");
       return;
    }

    // 2. Якщо це фінальний етап (або звичайна послуга без кроків) -> Зберігаємо в кошик
    try {
      const cartRef = collection(db, "cartProducts");
      const servicePrice = parseFloat(serviceData.price?.toString().replace(/[^0-9.]/g, '') || 0);
      const currentProductPrice = parseFloat(product.price_text?.replace(/[^0-9.]/g, '') || 0);
      
      // Формуємо список товарів у бандлі
      let bundleItems = [
          { 
             type: "service", name: serviceData.name, 
             pricePerUnit: servicePrice, totalPrice: servicePrice * areaSize, 
             imageUrl: serviceData.imageUrl 
          },
          { 
             type: "material", name: product.product_name, 
             pricePerUnit: currentProductPrice, totalPrice: currentProductPrice * areaSize, 
             imageUrl: product.product_image || "https://via.placeholder.com/150", category: product.category 
          }
      ];

      // Якщо був попередній продукт (наприклад, Плитка перед Клеєм)
      if (previousProduct) {
         const prevPrice = previousProduct.price_parsed;
         bundleItems.push({
             type: "material", name: previousProduct.product_name,
             pricePerUnit: prevPrice, totalPrice: prevPrice * areaSize,
             imageUrl: previousProduct.product_image || "https://via.placeholder.com/150",
             category: previousProduct.category
         });
      }

      // Рахуємо загальну суму
      const grandTotal = bundleItems.reduce((sum, item) => sum + item.totalPrice, 0);

      await addDoc(cartRef, {
        userId: userId, isBundle: true, bundleName: serviceData.name, areaSize: areaSize,
        totalPrice: grandTotal,
        items: bundleItems
      });

      toast.success(`Комплект успішно створено!`);
      setTimeout(() => navigate("/cartPage"), 1200);

    } catch (error) { console.error(error); toast.error("Помилка збереження"); }
  };

  // --- ІНШІ ЕФЕКТИ ---
  useEffect(() => {
    if (category) {
      setActiveTab('recommended');
      const catLower = category.toLowerCase();
      if (catLower.includes("плитка") || catLower.includes("tile")) setPriorities({ quality: 0.4, durability: 0.5, price: 0.1, delivery: 0, usability: 0 });
      else if (catLower.includes("фарба") || catLower.includes("paint")) setPriorities({ quality: 0.6, price: 0.2, usability: 0.2, delivery: 0, durability: 0 });
      else if (catLower.includes("ламінат") || catLower.includes("laminate")) setPriorities({ quality: 0.5, durability: 0.4, price: 0.1, delivery: 0, usability: 0 });
    }
  }, [category]);

  const fetchProducts = useCallback(async (requestData) => {
    setLoading(true);
    try {
      const response = await axios.post(`${API_URL}/recommend`, requestData);
      const flatList = [];
      let allowedKeywords = [category ? category.toLowerCase() : ""];
      
      if (category) {
          for (const [key, values] of Object.entries(RELATED_CATEGORIES)) {
              if (category.toLowerCase().includes(key)) {
                  allowedKeywords = values; break;
              }
          }
      }

      Object.keys(response.data.recommendations).forEach(catName => {
        const catNameLower = catName.toLowerCase();
        if (category && category !== "all") {
            const isMatch = allowedKeywords.some(keyword => catNameLower.includes(keyword));
            if (!isMatch) return; 
        }
        const items = response.data.recommendations[catName].map((item, index) => ({ ...item, category: catName, rank: index + 1 }));
        flatList.push(...items);
      });
      setProducts(flatList);
      setCurrentPage(1);
    } catch (error) { console.error("API Error:", error); } finally { setLoading(false); }
  }, [category]);

  useEffect(() => {
    const timer = setTimeout(() => { 
      if (activeTab === 'recommended') fetchProducts({ ...priorities, limit: 30 }); 
      else fetchProducts({ quality: 0.2, price: 0.2, durability: 0.2, delivery: 0.2, usability: 0.2, limit: 200 });
    }, 300);
    return () => clearTimeout(timer);
  }, [priorities, activeTab, fetchProducts]);

  const indexOfLastItem = currentPage * ITEMS_PER_PAGE;
  const indexOfFirstItem = indexOfLastItem - ITEMS_PER_PAGE;
  const currentItems = products.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(products.length / ITEMS_PER_PAGE);
  const paginate = (pageNumber) => { setCurrentPage(pageNumber); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  // Текст кнопки залежить від кроку
  const getButtonText = () => {
      if (category && category.toLowerCase().includes("плитка") && !previousProduct) return "Обрати та перейти до Клею →";
      
      // Розрахунок ціни на кнопці
      let currentPrice = 0;
      // Додаємо ціну послуги
      if (serviceData) currentPrice += parseFloat(serviceData.price?.toString().replace(/[^0-9.]/g, '') || 0);
      // Додаємо ціну попереднього товару (якщо є)
      if (previousProduct) currentPrice += previousProduct.price_parsed;
      
      return `Замовити комплект (~${(currentPrice * areaSize).toFixed(0)}$ + цей товар)`;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans text-slate-800">
      <ToastContainer />
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 text-white p-2 rounded-lg"><ShieldCheck size={28} /></div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 leading-none">HouseMakers</h1>
              <span className="text-xs text-blue-600 font-bold uppercase tracking-widest">
                {serviceData ? `Project: ${serviceData.name}` : "AI Recommendations"}
              </span>
            </div>
          </div>
          {serviceData && (
             <div className="flex items-center gap-4 bg-orange-50 border border-orange-200 px-4 py-2 rounded-lg shadow-sm">
                <div className="flex items-center gap-2 border-r border-orange-200 pr-4">
                    <Hammer size={18} className="text-orange-600"/>
                    <span className="text-sm font-bold text-orange-800">
                        {previousProduct ? `Крок 2: Клей` : `Крок 1: ${category || 'Матеріал'}`}
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <Ruler size={18} className="text-slate-600"/>
                    <span className="text-sm font-bold text-slate-700">Площа:</span>
                    {/* Якщо ми на 2-му кроці, площу змінювати не можна (вона прийшла з 1-го) */}
                    <input 
                        type="number" min="1" max="1000" 
                        value={areaSize} 
                        disabled={!!previousProduct}
                        onChange={(e) => setAreaSize(Number(e.target.value))}
                        className={`w-20 p-1 text-center border border-slate-300 rounded font-bold text-slate-900 focus:outline-none focus:border-blue-500 ${previousProduct ? 'bg-gray-100 text-gray-500' : ''}`}
                    />
                    <span className="text-sm font-bold text-slate-700">м²</span>
                </div>
             </div>
          )}
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col lg:flex-row gap-8">
        <aside className={`lg:w-80 flex-shrink-0 transition-all duration-300 ${activeTab === 'all' ? 'hidden' : 'block'}`}>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sticky top-28">
            <div className="flex items-center gap-2 mb-6"><PenTool className="text-blue-600" size={24} /><h2 className="text-xl font-bold">Налаштування AI</h2></div>
            <p className="text-sm text-slate-500 mb-6 leading-relaxed">Рухайте повзунки, щоб налаштувати пріоритети.</p>
            <PrioritySlider label="Якість" value={priorities.quality} icon={ShieldCheck} color="text-emerald-600" onChange={(v) => setPriorities({...priorities, quality: v})} />
            <PrioritySlider label="Ціна" value={priorities.price} icon={DollarSign} color="text-amber-600" onChange={(v) => setPriorities({...priorities, price: v})} />
            <PrioritySlider label="Довговічність" value={priorities.durability} icon={TrendingUp} color="text-purple-600" onChange={(v) => setPriorities({...priorities, durability: v})} />
            <PrioritySlider label="Доставка" value={priorities.delivery} icon={Truck} color="text-sky-600" onChange={(v) => setPriorities({...priorities, delivery: v})} />
            <PrioritySlider label="Зручність" value={priorities.usability} icon={Star} color="text-rose-600" onChange={(v) => setPriorities({...priorities, usability: v})} />
          </div>
        </aside>

        <main className="flex-1">
          <div className="flex justify-between items-center mb-6">
            <div className="bg-white p-1 rounded-xl shadow-sm border border-slate-200 inline-flex">
              <button onClick={() => setActiveTab('all')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'all' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}><LayoutGrid size={16} /> Усі товари</button>
              <button onClick={() => setActiveTab('recommended')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'recommended' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}><TrendingUp size={16} /> Рекомендації</button>
            </div>
            <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-bold">{products.length} знайдено</span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1,2,3,4,5,6].map(i => <div key={i} className="h-80 bg-white rounded-2xl animate-pulse border border-slate-200"></div>)}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                {currentItems.map((product) => (
                  <div key={product.product_id} onClick={() => setSelectedProduct(product.product_id)} className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-blue-300 transition-all cursor-pointer group flex flex-col overflow-hidden h-full">
                    <div className="h-48 bg-white relative flex items-center justify-center overflow-hidden border-b border-slate-100">
                      {product.product_image ? (
                        <img src={product.product_image} alt={product.product_name} className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-500" onError={(e) => { e.target.onerror = null; e.target.src = "https://via.placeholder.com/300x200?text=No+Image"; }} />
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full w-full bg-slate-50 text-slate-300"><span className="text-4xl mb-2">📦</span><span className="text-xs font-bold uppercase tracking-widest">Немає фото</span></div>
                      )}
                      <div className="absolute top-3 left-3 bg-white/90 backdrop-blur px-2 py-1 rounded-md text-xs font-bold shadow-sm uppercase tracking-wide border border-slate-100">{product.category}</div>
                      {product.rank === 1 && activeTab === 'recommended' && <div className="absolute top-3 right-3 bg-green-500 text-white px-2 py-1 rounded-md text-xs font-bold shadow-sm flex items-center gap-1"><Trophy size={12} fill="white" /> №1 Choice</div>}
                    </div>

                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex justify-between items-start mb-2">
                         <h3 className="text-lg font-bold text-slate-800 leading-tight group-hover:text-blue-600 transition-colors line-clamp-2">{product.product_name}</h3>
                      </div>
                      {product.price_text && <div className="mb-3 text-xl font-extrabold text-slate-900">{product.price_text}</div>}

                      <div className="flex flex-wrap gap-2 mb-4">
                        <span className={`text-xs px-2 py-1 rounded-md font-medium ${product.radar_data.quality > 0.3 ? 'bg-green-50 text-green-700' : 'bg-slate-50 text-slate-600'}`}>Якість: {product.radar_data.quality.toFixed(2)}</span>
                        <span className={`text-xs px-2 py-1 rounded-md font-medium ${product.radar_data.price > 0.3 ? 'bg-green-50 text-green-700' : 'bg-slate-50 text-slate-600'}`}>Ціна: {product.radar_data.price.toFixed(2)}</span>
                      </div>

                      <div className="mt-auto pt-4 border-t border-slate-100 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                            {activeTab === 'recommended' ? (
                                <div><div className="text-xs text-slate-400 font-medium">Match</div><div className="text-2xl font-bold text-blue-600">{(product.total_score * 10).toFixed(1)}</div></div>
                            ) : (
                                <div className="text-xs text-slate-400 font-medium">Рейтинг</div>
                            )}
                            <div className="text-right"><div className="text-xs text-slate-400 font-medium">Відгуків</div><div className="text-sm font-bold text-slate-700">{product.review_count}</div></div>
                        </div>

                        {serviceData ? (
                            <button onClick={(e) => handleProductAction(product, e)} className={`w-full text-white font-bold py-2 rounded-lg flex items-center justify-center gap-2 transition shadow-md ${previousProduct ? 'bg-green-600 hover:bg-green-700' : 'bg-orange-600 hover:bg-orange-700'}`}>
                                {previousProduct ? <ArrowRight size={16}/> : <Hammer size={16}/>} 
                                {getButtonText()}
                            </button>
                        ) : (
                            <button className="w-full bg-slate-100 text-slate-400 font-bold py-2 rounded-lg text-sm cursor-not-allowed">Оберіть послугу спочатку</button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex justify-center items-center gap-2 pb-8">
                  <button onClick={() => paginate(currentPage - 1)} disabled={currentPage === 1} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"><ChevronLeft size={20} /></button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(number => (
                    (number === 1 || number === totalPages || (number >= currentPage - 1 && number <= currentPage + 1)) && (
                      <button key={number} onClick={() => paginate(number)} className={`w-10 h-10 rounded-lg font-bold text-sm transition-all ${currentPage === number ? 'bg-blue-600 text-white shadow-md' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{number}</button>
                    )
                  ))}
                  <button onClick={() => paginate(currentPage + 1)} disabled={currentPage === totalPages} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"><ChevronRight size={20} /></button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
      {selectedProduct && <ProductModal productId={selectedProduct} onClose={() => setSelectedProduct(null)} />}
    </div>
  );
}