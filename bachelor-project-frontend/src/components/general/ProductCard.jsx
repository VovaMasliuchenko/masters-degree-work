import { FaRegHeart, FaStar, FaTools } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

function ProductCard({ product, addProductToCart, addProductToFavorites }) {
  const navigate = useNavigate();

  // Логіка: визначаємо категорію матеріалів на основі назви послуги
  const getRequiredCategory = (serviceName) => {
    const name = serviceName.toLowerCase();
    if (name.includes("tile")) return "Плитка";
    if (name.includes("paint") || name.includes("wall") || name.includes("painting")) return "Фарба";
    if (name.includes("laminate") || name.includes("floor")) return "Ламінат";
    return "all";
  };

  // Натискання на "Start Project"
  const handleStartProject = () => {
    const category = getRequiredCategory(product.name);
    
    navigate(`/productsPage/${category}`, {
      state: {
        serviceData: {
          id: product.id,
          name: product.name,
          price: product.price,
          imageUrl: product.imageUrl,
          type: "service"
        }
      }
    });
  };

  // ВИПРАВЛЕНО: Розширений список слів для перевірки послуги
  const nameLower = product.name.toLowerCase();
  const isService = 
    nameLower.includes("installation") || 
    nameLower.includes("instalation") || // З однією 'l' (на випадок помилки в назві)
    nameLower.includes("work") || 
    nameLower.includes("painting") || 
    nameLower.includes("repair") ||
    nameLower.includes("construction") ||
    nameLower.includes("mounting");

  return (
    <div className="bg-white border-2 border-gray-200 shadow hover:shadow-lg transition-shadow flex w-fit rounded-lg overflow-hidden">
      <div className="flex flex-col mb-5 w-[380px] shrink-0">
        
        <div className="flex justify-center items-center bg-gray-50 relative">
          {isService && (
             <div className="absolute top-2 left-2 bg-orange-100 text-orange-800 px-2 py-1 rounded text-xs font-bold flex items-center gap-1">
               <FaTools /> SERVICE
             </div>
          )}
          
          <img
            className="p-5 h-[300px] object-contain"
            src={product.imageUrl}
            alt={product.name}
          />
        </div>
        
        <div className="flex flex-col p-5">
          <div className="flex items-center justify-between mb-2">
            <h5 className="text-xl font-bold text-gray-800 line-clamp-1" title={product.name}>
              {product.name}
            </h5>
            <button
              onClick={() => addProductToFavorites(product.imageUrl, product.name, product.price)}
              className="text-gray-400 hover:text-red-500 transition-colors"
            >
              <FaRegHeart size={20} />
            </button>
          </div>

          <div className="flex items-center justify-between mt-4">
            <div className="flex flex-col">
                <span className="text-xs text-gray-500">Price per unit</span>
                <h5 className="text-2xl font-bold text-orange-600">{product.price}$</h5>
            </div>

            {/* КНОПКА ПЕРЕХОДУ ДО ПІДБОРУ */}
            {isService ? (
               <button 
                 onClick={handleStartProject}
                 className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition font-medium flex items-center gap-2 text-sm"
               >
                 <FaStar className="text-yellow-300" /> AI Pick Materials
               </button>
            ) : (
               <button className="hidden"></button>
            )}
          </div>
          
          {!isService ? (
               <button 
                 className="w-full mt-4 border-2 border-orange-500 text-orange-600 hover:bg-orange-500 hover:text-white p-2 rounded-md transition font-bold"
                 onClick={() => addProductToCart(product.imageUrl, product.name, product.price)}
               >
                 ADD TO CART
               </button>
          ) : (
               <div className="mt-4 text-xs text-center text-gray-400">
                   * Select materials to add this service
               </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProductCard;