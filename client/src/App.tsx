import React, { useState, useEffect } from 'react';
import { ShoppingBag, Tag, Calculator, AlertCircle, Search, Database, ArrowRight } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'catalog' | 'admin' | 'reports'>('catalog'); 
  // Просто заповнення даних на початку списків і тд
  const [brandsData, setBrandsData] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]); // Новий стан для категорій
  const [loading, setLoading] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [percentage, setPercentage] = useState<string>(''); // Використовуємо string для input, щоб було зручно стирати
  const [adminMsg, setAdminMsg] = useState<{type: 'success' | 'error', text: string} | null>(null);
  const [searchBrand, setSearchBrand] = useState('Maybelline');
  const [checkResults, setCheckResults] = useState<any[]>([]);
  const [searchProductId, setSearchProductId] = useState(5);
  const [brandByProductResult, setBrandByProductResult] = useState<string>('');

  // апі свагера
  const API_URL = "https://localhost:7291/api/Cosmetics"; 
  const formatPrice = (price: number) => {
    return parseFloat(price.toFixed(2));
  };

  // Апі виклики

  const fetchBrands = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/brands-with-products`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }

      const data = await response.json();
      setBrandsData(data);
    } catch (err) {
      console.error("Failed to fetch brands", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch(`${API_URL}/categories`);
      if (response.ok) {
        const data = await response.json();
        setCategories(data);
      } else {
        console.warn("Failed to fetch categories, status:", response.status);
      }
    } catch (err) {
      console.error("Failed to fetch categories", err);
    }
  };

  const updatePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminMsg(null);
    
    // 1. Перевірка категорії
    if (!categoryName) {
        setAdminMsg({ type: 'error', text: "Будь ласка, оберіть категорію зі списку!" });
        return;
    }
    
    // 2. Перевірка на порожнє поле
    if (percentage === '' || percentage === null) {
        setAdminMsg({ type: 'error', text: "Введіть відсоток знижки." });
        return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/update-category-price`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryName, percentage: Number(percentage) })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        setAdminMsg({ type: 'error', text: data.message || "Сталася помилка на сервері" });
      } else {
        setAdminMsg({ type: 'success', text: data.message });
        fetchBrands();
        setPercentage(''); // Очистити поле після успіху
      }
    } catch (err) {
      setAdminMsg({ type: 'error', text: "Помилка мережі (Network error)" });
    } finally {
      setLoading(false);
    }
  };

  const checkByBrand = async () => {
    try {
        const res = await fetch(`${API_URL}/checks-by-brand/${searchBrand}`);
        if(res.ok) {
            const data = await res.json();
            setCheckResults(data);
        }
    } catch (error) {
        console.error("Error fetching checks:", error);
    }
  };

  const getBrandByProduct = async () => {
    try {
        const res = await fetch(`${API_URL}/brand-by-product/${searchProductId}`);
        if(res.ok) {
            const data = await res.json();
            setBrandByProductResult(data.productName || data.ProductName); 
        }
    } catch (error) {
        console.error("Error fetching brand by product:", error);
    }
  };

  useEffect(() => {
    fetchBrands();
    fetchCategories(); 
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <header className="bg-pink-600 text-white p-4 shadow-md">
        <div className="container mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <ShoppingBag />
            <h1 className="text-2xl font-bold">Cosmetic Shop</h1>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-4 md:p-8">      
        <div className="flex gap-4 mb-8 border-b border-slate-200 pb-2">
          <button 
            onClick={() => setActiveTab('catalog')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${activeTab === 'catalog' ? 'bg-pink-100 text-pink-700 font-bold' : 'hover:bg-slate-200'}`}
          >
            <Tag size={18} /> Каталог товарів
          </button>
          <button 
            onClick={() => setActiveTab('admin')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${activeTab === 'admin' ? 'bg-pink-100 text-pink-700 font-bold' : 'hover:bg-slate-200'}`}
          >
            <Calculator size={18} /> Адміністрування
          </button>
          <button 
            onClick={() => setActiveTab('reports')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${activeTab === 'reports' ? 'bg-pink-100 text-pink-700 font-bold' : 'hover:bg-slate-200'}`}
          >
            <Search size={18} /> Пошук
          </button>
        </div>

        {/*сторінка каталоог*/}
        {activeTab === 'catalog' && (
          <div className="space-y-6">
             <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <Tag className="text-pink-500"/> Продукти по Брендам
                </h2>
                <p className="text-slate-500 mb-4 text-sm">Демонстрація виведення даних з пов'язаних таблиць (Brands &rarr; Products).</p>
                
                {loading && <div className="text-pink-600 animate-pulse">Завантаження даних...</div>}

                <div className="grid gap-6">
                  {brandsData.map((item, idx) => (
                    <div key={idx} className="border border-slate-200 rounded-lg overflow-hidden">
                      <div className="bg-slate-100 p-4 flex justify-between items-center">
                        <div>
                          <h3 className="font-bold text-lg">{item.brand?.brandName || "Unknown Brand"}</h3>
                          <span className="text-xs text-slate-500 uppercase tracking-wider">
                            {typeof item.brand?.country === 'string' ? item.brand.country : ''}
                          </span>
                        </div>
                        <span className="bg-white px-3 py-1 rounded-full text-xs font-bold shadow-sm">
                          {item.products?.length || 0} items
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {item.products?.length > 0 ? (
                          item.products.map((prod: any) => (
                            <div key={prod.productID} className="p-4 hover:bg-slate-50 flex justify-between items-center group">
                              <div>
                                <div className="font-medium text-slate-800">{prod.productName}</div>
                                <div className="text-sm text-slate-400">{prod.description || "No description"}</div>
                              </div>
                              <div className="font-mono text-pink-600 font-bold">
                                {formatPrice(prod.price)} грн
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="p-4 text-slate-400 italic">Немає товарів для цього бренду</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
             </div>
          </div>
        )}

        {/*Сторінка зі знижкою*/}
        {activeTab === 'admin' && (
          <div className="max-w-2xl">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Calculator className="text-pink-500"/> Оновлення цін (Знижка)
              </h2>
              <p className="text-slate-500 mb-6 text-sm">
                Знижечки по категорії продуктів <br/>
              </p>

              <form onSubmit={updatePrice} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Назва категорії</label>
                  <select 
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-pink-500 outline-none"
                  >
                    <option value="" disabled>Оберіть категорію</option>
                    {categories.length > 0 ? (
                      categories.map((cat, index) => (
                        <option key={index} value={cat}>{cat}</option>
                      ))
                    ) : (
                      <option disabled>Завантаження категорій...</option>
                    )}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Відсоток знижки (%)</label>
                  <input 
                    type="number" 
                    value={percentage}
                    onChange={(e) => setPercentage(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-pink-500 outline-none"
                    placeholder="Наприклад: 10"
                  />
                  <p className="text-xs text-slate-400 mt-1">Введіть число. Наприклад: 10 (знижка 10%)</p>
                </div>

                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full bg-pink-600 text-white py-2 rounded-md hover:bg-pink-700 transition disabled:opacity-50"
                >
                  {loading ? 'Обробка...' : 'Застосувати знижку'}
                </button>
              </form>
              {adminMsg && (
                <div className={`mt-6 p-4 rounded-lg flex items-start gap-3 ${adminMsg.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'}`}>
                  <AlertCircle size={20} className="shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold">{adminMsg.type === 'error' ? 'Помилка' : 'Успіх'}</h4>
                    <p className="text-sm">{adminMsg.text}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        {/*третя сторінка з функціями на пошук */}
        {activeTab === 'reports' && (
          <div className="grid md:grid-cols-2 gap-6">         
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
              <h3 className="font-bold mb-4 flex items-center gap-2">
                <Search size={18} className="text-purple-500"/> Чек бренду (За максимальною кільстю продажів)
              </h3>
              <div className="flex gap-2 mb-4">
                <input 
                  type="text" 
                  value={searchBrand}
                  onChange={(e) => setSearchBrand(e.target.value)}
                  className="flex-1 p-2 border border-slate-300 rounded-md text-sm"
                  placeholder="Введіть бренд..."
                />
                <button 
                  onClick={checkByBrand}
                  className="bg-purple-100 text-purple-700 px-4 py-2 rounded-md hover:bg-purple-200"
                >
                  <ArrowRight size={18}/>
                </button>
              </div>             
              <div className="bg-slate-50 rounded-lg p-2 min-h-[100px]">
                {checkResults.length > 0 ? (
                  <ul className="space-y-2">
                    {checkResults.map((res, i) => (
                      <li key={i} className="bg-white p-2 rounded border border-slate-200 text-sm flex justify-between">
                        <span>Чек №: <strong>{res.checkNo || 'N/A'}</strong></span>
                        <span className="text-slate-500">{res.infoMessage}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-center text-slate-400 py-8 text-sm">Результатів немає</div>
                )}
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
              <h3 className="font-bold mb-4 flex items-center gap-2">
                <Search size={18} className="text-blue-500"/> Бренд по ID товару
              </h3>
              <div className="flex gap-2 mb-4">
                <input 
                  type="number" 
                  value={searchProductId}
                  onChange={(e) => setSearchProductId(Number(e.target.value))}
                  className="flex-1 p-2 border border-slate-300 rounded-md text-sm"
                  placeholder="ID товару..."
                />
                <button 
                  onClick={getBrandByProduct}
                  className="bg-blue-100 text-blue-700 px-4 py-2 rounded-md hover:bg-blue-200"
                >
                  <ArrowRight size={18}/>
                </button>
              </div>            
              <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg text-center">
                <div className="text-xs text-blue-400 uppercase font-bold mb-1">Результат функції</div>
                <div className="text-lg font-bold text-blue-800">
                  {brandByProductResult || "---"}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}