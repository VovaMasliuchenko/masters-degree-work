import { useEffect, useState, useCallback } from "react";
import Footer from "../components/general/Footer";
import Header from "../components/general/Header";
import { addDoc, collection, deleteDoc, doc, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { FaRegTrashAlt, FaHammer } from "react-icons/fa";
import { toast, ToastContainer } from "react-toastify";

function CartPage() {
    const [cartProducts, setCartProducts] = useState([]);
    const cartProductsCollectionRef = collection(db, "cartProducts");
    const placedOrdersCollectionRef = collection(db, "placedOrders");

    const userId = sessionStorage.getItem("user-id") || null;
    const [orderTotal, setOrderTotal] = useState(0);

    // Form states
    const [fullName, setFullName] = useState('');
    const [address, setAddress] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [errors, setErrors] = useState({});

    const getCartProducts = useCallback(async () => {
        if (!userId) return;
        const data = await getDocs(cartProductsCollectionRef);
        const list = data.docs.map((doc) => ({...doc.data(), id: doc.id}));
        setCartProducts(list.filter((product) => product.userId === userId));
    }, [userId]);

    useEffect(() => {
        getCartProducts();
    }, [getCartProducts]);

    useEffect(() => {
        const total = cartProducts.reduce((sum, item) => {
            if (item.isBundle) {
                return sum + item.totalPrice; 
            } else {
                return sum + Number(item.price);
            }
        }, 0);
        setOrderTotal(total);
    }, [cartProducts]);

    const validate = () => {
        const newErrors = {};
        const phoneRegex = /^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}$/;
  
        if (!fullName) newErrors.fullName = "Full name is required!";
        if (!address) newErrors.address = "Address is required!";
        if (!phoneNumber) {
            newErrors.phoneNumber = "Phone number is required!";
        } else if (!phoneRegex.test(phoneNumber)) {
            newErrors.phoneNumber = "Invalid phone format";
        }
        
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const deleteAllProductsFromCart = async () => {
        try {
            const deletePromises = cartProducts.map((product) => 
                deleteDoc(doc(db, "cartProducts", product.id))
            );
            await Promise.all(deletePromises);
            setCartProducts([]); 
            setOrderTotal(0);
        } catch (error) {
            console.error("Error clearing cart:", error);
        }
    };

    // --- ИСПРАВЛЕНО УДАЛЕНИЕ ---
    const deleteProductFromCartById = async (id) => {
        try {
            await deleteDoc(doc(db, "cartProducts", id));
            // toast.success вызывать один раз
            toast.success("Removed from cart!", {
                position: "top-right",
                autoClose: 2000,
                hideProgressBar: false,
                closeOnClick: true,
                pauseOnHover: true,
                draggable: true,
                theme: "light",
            });
            getCartProducts();
        } catch (error) {
            console.error("Error deleting:", error);
        }
    };

    const placeOrder = async (e) => {
        e.preventDefault();
        if (cartProducts.length === 0) {
            toast.error("Cart is empty!");
            return;
        }

        if (validate()) {
            try {
                await addDoc(placedOrdersCollectionRef, {
                    userId: userId,
                    fullName: fullName,
                    address: address,
                    phoneNumber: phoneNumber,
                    orderTotal: orderTotal,
                    products: cartProducts,
                    date: new Date().toISOString()
                });

                toast.success("Order placed successfully!");
                await deleteAllProductsFromCart();
                setFullName("");
                setAddress("");
                setPhoneNumber("");
            } catch (error) {
                console.error(error);
                toast.error("Error placing order");
            }
        } else {
            toast.warn("Please fill in all fields correctly");
        }
    };

    return (
        <>
            <Header/>
            {/* Если ToastContainer есть в App.js, удалите эту строку отсюда */}
            <ToastContainer limit={1} /> 
            
            <div className="flex-col pr-48 pl-48 pt-12 pb-12 min-h-screen bg-gray-50">
                <h1 className="font-goldman font-regular text-4xl mb-5 text-gray-800">Your Cart</h1>
                
                {cartProducts.length === 0 && (
                    <h1 className="font-goldman text-xl text-gray-500">Your cart is empty.</h1>
                )}

                <div className="flex justify-center gap-8">
                    <div className="w-2/3 flex flex-col space-y-4">
                        {cartProducts.map((item) => {
                            if (item.isBundle) {
                                return (
                                    <div key={item.id} className="bg-white border-2 border-orange-200 rounded-lg p-4 shadow-sm relative overflow-hidden">
                                        <div className="absolute top-0 right-0 bg-orange-500 text-white text-xs px-2 py-1 rounded-bl-lg font-bold font-goldman">
                                            PROJECT BUNDLE
                                        </div>
                                        
                                        <div className="flex justify-between items-start border-b border-gray-100 pb-3 mb-3">
                                            <div>
                                                <h2 className="font-bold text-lg text-gray-800 flex items-center gap-2 font-goldman">
                                                    <FaHammer className="text-orange-500"/> 
                                                    {item.bundleName}
                                                </h2>
                                                <p className="text-sm text-gray-500 font-inter">Work area: <span className="font-bold text-gray-800">{item.areaSize} м²</span></p>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-bold text-xl text-orange-600 font-goldman">{item.totalPrice.toFixed(2)}$</p>
                                                <button onClick={() => deleteProductFromCartById(item.id)} className="text-red-400 hover:text-red-600 text-sm mt-1 flex items-center gap-1 ml-auto transition">
                                                    <FaRegTrashAlt/> Remove
                                                </button>
                                            </div>
                                        </div>

                                        <div className="space-y-3 bg-gray-50 p-3 rounded-md">
                                            {item.items.map((subItem, idx) => (
                                                <div key={idx} className="flex justify-between items-center text-sm font-inter">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 bg-white rounded border border-gray-200 flex items-center justify-center overflow-hidden shrink-0">
                                                            {subItem.type === 'service' ? 
                                                                <FaHammer className="text-gray-400"/> : 
                                                                <img src={subItem.imageUrl} alt={subItem.name} className="w-full h-full object-contain"/>
                                                            }
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-gray-700 line-clamp-1">{subItem.name}</p>
                                                            <p className="text-xs text-gray-500">{subItem.type === 'service' ? 'Work' : 'Material'} • {subItem.pricePerUnit}$/м²</p>
                                                        </div>
                                                    </div>
                                                    <span className="font-medium text-gray-900 whitespace-nowrap">{subItem.totalPrice.toFixed(2)}$</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            } else {
                                return (
                                    <div key={item.id} className="bg-white border border-gray-200 p-4 flex justify-between items-center rounded-lg shadow-sm font-inter">
                                        <div className="flex items-center gap-4">
                                            <div className="w-16 h-16 bg-gray-50 rounded border border-gray-100 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                                                <img className="w-full h-full object-contain" src={item.imageUrl} alt={item.type}/>
                                            </div>
                                            <div>
                                                <h1 className="font-bold text-gray-800 line-clamp-2">{item.type}</h1>
                                                <p className="text-orange-600 font-bold font-goldman">{item.price}$</p>
                                            </div>
                                        </div>
                                        <button onClick={() => deleteProductFromCartById(item.id)} className="text-gray-400 hover:text-red-500 transition p-2">
                                            <FaRegTrashAlt size={18}/>
                                        </button>
                                    </div>
                                );
                            }
                        })}
                        
                        <div className="bg-white p-4 rounded-lg border border-gray-200 flex justify-between items-center mt-4 shadow-sm font-goldman">
                            <span className="text-lg font-medium text-gray-600">Total Amount:</span>
                            <span className="text-2xl font-bold text-gray-900">{orderTotal.toFixed(2)}$</span>
                        </div>
                    </div>

                    <div className={`w-1/3 bg-white border border-gray-200 p-6 rounded-lg shadow-sm h-fit ${cartProducts.length === 0 ? "hidden" : ""}`}>
                        <h2 className="font-goldman text-xl mb-4 border-b pb-2">Order Details</h2>
                        
                        <form className="flex flex-col space-y-4 font-goldman">
                            <div>
                                <input 
                                    placeholder="Full name" 
                                    value={fullName}
                                    className={`w-full border-2 rounded-md p-2 outline-none transition ${errors.fullName ? 'border-red-500' : 'border-gray-200 focus:border-orange-500'}`}
                                    onChange={(e) => setFullName(e.target.value)}
                                />
                                {errors.fullName && <p className="text-red-500 text-xs mt-1 font-inter">{errors.fullName}</p>}
                            </div>
                            <div>
                                <input 
                                    placeholder="Address" 
                                    value={address}
                                    className={`w-full border-2 rounded-md p-2 outline-none transition ${errors.address ? 'border-red-500' : 'border-gray-200 focus:border-orange-500'}`}
                                    onChange={(e) => setAddress(e.target.value)}
                                />
                                {errors.address && <p className="text-red-500 text-xs mt-1 font-inter">{errors.address}</p>}
                            </div>
                            <div>
                                <input 
                                    placeholder="Phone number" 
                                    type="text" 
                                    value={phoneNumber}
                                    className={`w-full border-2 rounded-md p-2 outline-none transition ${errors.phoneNumber ? 'border-red-500' : 'border-gray-200 focus:border-orange-500'}`}
                                    onChange={(e) => setPhoneNumber(e.target.value)}
                                />
                                {errors.phoneNumber && <p className="text-red-500 text-xs mt-1 font-inter">{errors.phoneNumber}</p>}
                            </div>
                        </form>
                        
                        <button 
                            className="w-full mt-6 bg-orange-600 text-white p-3 rounded-md font-bold hover:bg-orange-700 transition font-goldman shadow-md active:scale-95"
                            onClick={placeOrder}
                        >
                            CONFIRM ORDER
                        </button>
                    </div>
                </div>
            </div>
            <Footer/>
        </>
    );
}

export default CartPage;