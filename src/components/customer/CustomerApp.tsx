import React, { useState, useMemo, useEffect } from 'react';
import {
  Home,
  LayoutGrid,
  Search,
  ShoppingCart,
  Package,
  User,
  ArrowLeftRight,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import {
  MarketplaceState,
  CustomerTab,
  Product,
  City,
  PaymentMethod,
  Order,
  CustomerProfile,
  RefundRequest,
} from '../../types';
import { OrderActionResult } from '../../lib/supabaseOrders';
import { RefundActionResult } from '../../lib/supabaseRefunds';
import { IMAGE_ASSETS } from '../../data/seed';
import { ProductCard } from './ProductCard';
import { ProductDetailView } from './ProductDetailView';
import { CartView, CheckoutView } from './CartAndCheckout';
import { OrdersView, ProfileView } from './OrdersAndProfile';

interface CustomerAppProps {
  state: MarketplaceState;
  onAddToCart: (productId: string, quantity?: number) => void;
  onUpdateCartQty: (productId: string, quantity: number) => void;
  onRemoveFromCart: (productId: string) => void;
  onPlaceOrder: (payload: {
    customerName: string;
    customerPhone: string;
    city: City;
    deliveryAddress: string;
    deliveryInstructions: string;
    paymentMethod: PaymentMethod;
    mobileProvider?: 'Zaad' | 'eDahab';
    overrideItems?: Array<{ productId: string; quantity: number }>;
  }) => Promise<OrderActionResult>;
  onRequestRefund?: (payload: {
    orderId: string;
    reason: string;
    details: string;
    policyAccepted: boolean;
    evidenceUrl?: string;
  }) => Promise<RefundActionResult>;
  onUpdateProfile: (patch: Partial<CustomerProfile>) => void;
  onNotify: (msg: string) => void;
  isLoadingOrders: boolean;
  ordersError: string | null;
  onRefreshOrders: () => Promise<void>;
  refundRequests?: RefundRequest[];
  onRefreshRefunds?: () => Promise<void>;
  authEmail?: string | null;
  onSignOut: () => Promise<void>;
  isAdmin?: boolean;
  isLoadingSupportSettings?: boolean;
  supportSettingsError?: string | null;
  onRefreshSupportSettings?: () => Promise<void>;
  onUpdateSupportContacts?: (payload: {
    supportPhone: string;
    whatsappNumber: string;
    supportEmail?: string;
    returnShippingFee?: number;
  }) => Promise<{
    ok: boolean;
    supportPhone?: string;
    whatsappNumber?: string;
    supportEmail?: string;
    returnShippingFee?: number;
    syncedToSupabase?: boolean;
    error?: string;
  }>;
  homeResetKey?: number;
}

export const CustomerApp: React.FC<CustomerAppProps> = ({
  state,
  onAddToCart,
  onUpdateCartQty,
  onRemoveFromCart,
  onPlaceOrder,
  onRequestRefund,
  onUpdateProfile,
  onNotify,
  isLoadingOrders,
  ordersError,
  onRefreshOrders,
  refundRequests = [],
  onRefreshRefunds,
  authEmail,
  onSignOut,
  isAdmin = false,
  isLoadingSupportSettings = false,
  supportSettingsError = null,
  onRefreshSupportSettings,
  onUpdateSupportContacts,
  homeResetKey = 0,
}) => {
  const [activeTab, setActiveTab] = useState<CustomerTab>('home');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedCity, setSelectedCity] = useState<City | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [buyNowItems, setBuyNowItems] = useState<Array<{ productId: string; quantity: number }> | null>(null);

  useEffect(() => {
    if (homeResetKey > 0) {
      setActiveTab('home');
      setSelectedProductId(null);
      setIsCheckoutOpen(false);
      setBuyNowItems(null);
    }
  }, [homeResetKey]);

  const visibleProducts = useMemo(
    () => state.products.filter((p) => !p.hidden),
    [state.products]
  );

  const selectedProduct = useMemo(
    () => (selectedProductId ? visibleProducts.find((p) => p.id === selectedProductId) ?? null : null),
    [selectedProductId, visibleProducts]
  );

  // Price comparison map by comparisonGroupId
  const comparisonStats = useMemo(() => {
    const map = new Map<string, { count: number; minPrice: number }>();
    for (const p of visibleProducts) {
      if (!p.comparisonGroupId) continue;
      const existing = map.get(p.comparisonGroupId);
      if (!existing) {
        map.set(p.comparisonGroupId, { count: 1, minPrice: p.retailPrice });
      } else {
        existing.count += 1;
        existing.minPrice = Math.min(existing.minPrice, p.retailPrice);
      }
    }
    return map;
  }, [visibleProducts]);

  const cartItemCount = useMemo(
    () => state.cart.reduce((sum, item) => sum + item.quantity, 0),
    [state.cart]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (selectedCity !== 'all' && p.location !== selectedCity) return false;
      if (!q) return true;
      const seller = state.sellers.find((s) => s.id === p.sellerId);
      const cat = state.categories.find((c) => c.id === p.categoryId);
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (seller?.shopName.toLowerCase().includes(q) ?? false) ||
        (cat?.name.toLowerCase().includes(q) ?? false) ||
        p.location.toLowerCase().includes(q)
      );
    });
  }, [visibleProducts, selectedCategory, selectedCity, searchQuery, state.sellers, state.categories]);

  const featuredProducts = useMemo(
    () => visibleProducts.filter((p) => p.isFeatured),
    [visibleProducts]
  );
  const newArrivals = useMemo(
    () => visibleProducts.filter((p) => p.isNewArrival),
    [visibleProducts]
  );
  const specialOffers = useMemo(
    () => visibleProducts.filter((p) => p.isSpecialOffer),
    [visibleProducts]
  );

  const handleOpenProduct = (product: Product) => {
    setSelectedProductId(product.id);
    setIsCheckoutOpen(false);
    setBuyNowItems(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddSingleToCart = (product: Product) => {
    onAddToCart(product.id, 1);
    onNotify(`"${product.name}" waa lagu daray gaadhiga.`);
  };

  const handleAddMultipleToCart = (productId: string, quantity: number) => {
    onAddToCart(productId, quantity);
    const p = state.products.find((prod) => prod.id === productId);
    onNotify(`"${p?.name ?? 'Alaabta'}" (${quantity} xabo) waa lagu daray gaadhiga.`);
  };

  const handleBuyNow = (productId: string, quantity: number) => {
    setBuyNowItems([{ productId, quantity }]);
    setSelectedProductId(null);
    setIsCheckoutOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavClick = (tab: CustomerTab) => {
    setActiveTab(tab);
    setSelectedProductId(null);
    setIsCheckoutOpen(false);
    setBuyNowItems(null);
    if (tab === 'orders') {
      void onRefreshOrders();
      if (onRefreshRefunds) void onRefreshRefunds();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSelectedProductId(null);
    setIsCheckoutOpen(false);
    setActiveTab('search');
  };

  const navItems: Array<{ id: CustomerTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'home', label: 'Bogga Hore', icon: <Home className="w-4 h-4" /> },
    { id: 'categories', label: 'Qaybaha', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'search', label: 'Raadi', icon: <Search className="w-4 h-4" /> },
    {
      id: 'cart',
      label: 'Gaadhiga',
      icon: <ShoppingCart className="w-4 h-4" />,
      badge: cartItemCount,
    },
    { id: 'orders', label: 'Dalabyada', icon: <Package className="w-4 h-4" /> },
    { id: 'profile', label: 'Akoonka', icon: <User className="w-4 h-4" /> },
  ];

  const renderProductGrid = (items: Product[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
      {items.map((product) => {
        const stats = product.comparisonGroupId
          ? comparisonStats.get(product.comparisonGroupId)
          : undefined;
        return (
          <ProductCard
            key={product.id}
            product={product}
            seller={state.sellers.find((s) => s.id === product.sellerId)}
            compareCount={stats?.count ?? 0}
            lowestGroupPrice={stats?.minPrice}
            onSelect={handleOpenProduct}
            onAddToCart={handleAddSingleToCart}
          />
        );
      })}
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-44px)] bg-slate-50 flex flex-col pb-20 md:pb-12">
      {/* Desktop / Tablet Customer Navigation Bar (Top Bar Contract) */}
      <header className="sticky top-[44px] z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="font-display font-extrabold text-lg tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Hada <span className="text-emerald-600">Dalbo</span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navItems.slice(0, 5).map((item) => {
              const active = activeTab === item.id && !selectedProduct && !isCheckoutOpen;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-emerald-700 font-semibold' : 'hover:text-slate-900'
                  }`}
                >
                  <span>{item.id === 'cart' ? 'Gaadhiga Alaabta' : item.id === 'orders' ? 'Dalabyadayda' : item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-mono font-semibold tabular-nums">
                      {item.badge}
                    </span>
                  )}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[17px] h-0.5 bg-emerald-600" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              <span>Akoonkayga</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('cart')}
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{cartItemCount}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {isCheckoutOpen ? (
          <CheckoutView
            items={buyNowItems ?? state.cart}
            products={state.products}
            deliveryFee={state.deliveryFee}
            profile={state.customerProfile}
            onBack={() => {
              setIsCheckoutOpen(false);
              setBuyNowItems(null);
            }}
            onSubmitOrder={async (payload) => {
              const result = await onPlaceOrder({
                ...payload,
                overrideItems: buyNowItems ?? undefined,
              });
              if (result.ok && result.order) {
                onNotify(`Dalabkaaga #${result.order.id} si guul leh ayaa loo diray!`);
              }
              return result;
            }}
            onGoToOrders={() => {
              setIsCheckoutOpen(false);
              setBuyNowItems(null);
              setActiveTab('orders');
            }}
          />
        ) : selectedProduct ? (
          <ProductDetailView
            key={selectedProduct.id}
            product={selectedProduct}
            allProducts={state.products}
            sellers={state.sellers}
            categories={state.categories}
            onBack={() => setSelectedProductId(null)}
            onSelectProduct={handleOpenProduct}
            onAddToCart={handleAddMultipleToCart}
            onBuyNow={handleBuyNow}
          />
        ) : activeTab === 'home' ? (
          <div className="space-y-10 sm:space-y-12">
            {/* Editorial Storefront Hero */}
            <section className="bg-white border-b border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Hargeisa · Borama · Burco</span>
                  </div>

                  <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
                    Suuqa jumlada iyo tafaariiqda ee Somaliland
                  </h1>

                  <p className="text-[15px] text-slate-600 leading-relaxed max-w-[54ch]">
                    Isbarbardhig qiimaha dukaamada kala duwan, hel qiimo jumlo ah oo toos ah, kuna bixi si ammaan ah nidaamka Escrow (Zaad / eDahab ama Cash on Delivery).
                  </p>

                  {/* Search Bar */}
                  <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 max-w-xl">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Raadi alaab ama dukaan..."
                        className="w-full pl-10 pr-4 py-3 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-3 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Raadi
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 pt-1">
                    <span className="inline-flex items-center gap-1.5">
                      <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Isbarbardhigga Qiimaha</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Lacagta Escrow waa ammaan</span>
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="aspect-[16/10] lg:h-full w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                    <img
                      src={IMAGE_ASSETS.hero}
                      alt="Alaabta suuqa Hada Dalbo ee Somaliland"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>

              {/* Horizontal Category Filter Strip */}
              <div className="border-t border-slate-100 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-2 min-w-max">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        selectedCategory === 'all'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Dhammaan
                    </button>
                    {state.categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat.id);
                          setActiveTab('categories');
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          selectedCategory === cat.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Section 1: Alaabta La Soo Xulay (Featured) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6">
              <div className="flex items-end justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    Alaabta La Soo Xulay
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Xulashada ugu fiican oo leh isbarbardhig qiime.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setActiveTab('categories');
                  }}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
                >
                  Dhammaan arag
                </button>
              </div>
              {renderProductGrid(featuredProducts)}
            </section>

            {/* Section 2: Qiimo Dhimis Gaar Ah (Special Offers) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6">
              <div className="flex items-end justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    Qiimo Dhimis Gaar Ah
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Fursado jumlo iyo tafaariiq ah oo qiimo jaban.
                  </p>
                </div>
              </div>
              {renderProductGrid(specialOffers)}
            </section>

            {/* Section 3: Alaabta Cusub (New Arrivals) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-4">
              <div className="flex items-end justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    Alaabta Cusub
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Alaab dhawaan lagu soo daray dukaamada Hargeisa, Borama iyo Burco.
                  </p>
                </div>
              </div>
              {renderProductGrid(newArrivals)}
            </section>
          </div>
        ) : activeTab === 'categories' ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">Qaybaha Alaabta</h1>
                <p className="text-sm text-slate-500 mt-1">
                  Dooro qayb ama magaalo si aad u hesho alaabta aad raadinayso.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Magaalada:</span>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value as City | 'all')}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="all">Dhammaan (3 Magaalo)</option>
                  <option value="Hargeisa">Hargeisa</option>
                  <option value="Borama">Borama</option>
                  <option value="Burco">Burco</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Dhammaan ({visibleProducts.length})
              </button>
              {state.categories.map((cat) => {
                const count = visibleProducts.filter((p) => p.categoryId === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      selectedCategory === cat.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {cat.name} ({count})
                  </button>
                );
              })}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                <p className="font-display font-semibold text-slate-900">Alaab lagama helin qaybtan</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedCity('all');
                  }}
                  className="mt-4 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Nadiifi filtarrada
                </button>
              </div>
            ) : (
              renderProductGrid(filteredProducts)
            )}
          </div>
        ) : activeTab === 'search' ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
            <h1 className="font-display text-2xl font-bold text-slate-900">Raadi Alaab ama Dukaan</h1>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tusaale: Surwaal Jeans, Charger, Hargeisa, Mohamed Fashion..."
                  className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value as City | 'all')}
                className="px-4 py-3 text-sm font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="all">Dhammaan magaalooyinka</option>
                <option value="Hargeisa">Hargeisa</option>
                <option value="Borama">Borama</option>
                <option value="Burco">Burco</option>
              </select>
            </div>

            <div className="text-xs text-slate-500 tabular-nums">
              {filteredProducts.length} alaabood ayaa la helay
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                <p className="font-display font-semibold text-slate-900">Waxba lagama helin</p>
                <p className="text-sm text-slate-500 mt-1">
                  Isku day eray kale sida "Jeans", "Charger", ama "Kabaha".
                </p>
              </div>
            ) : (
              renderProductGrid(filteredProducts)
            )}
          </div>
        ) : activeTab === 'cart' ? (
          <CartView
            cart={state.cart}
            products={state.products}
            sellers={state.sellers}
            deliveryFee={state.deliveryFee}
            onUpdateQty={onUpdateCartQty}
            onRemove={onRemoveFromCart}
            onProceedCheckout={() => {
              setBuyNowItems(null);
              setIsCheckoutOpen(true);
            }}
            onBrowseHome={() => handleNavClick('home')}
          />
        ) : activeTab === 'orders' ? (
          <OrdersView
            orders={state.orders}
            refundRequests={refundRequests}
            drivers={state.drivers}
            returnShippingFee={state.returnShippingFee}
            isLoading={isLoadingOrders}
            error={ordersError}
            onRefresh={onRefreshOrders}
            onRefreshRefunds={onRefreshRefunds}
            onRefreshAppSettings={onRefreshSupportSettings}
            onRequestRefund={onRequestRefund}
            onNotify={onNotify}
          />
        ) : (
          <ProfileView
            profile={state.customerProfile}
            ordersCount={state.orders.length}
            supportPhone={state.supportPhone}
            whatsappNumber={state.whatsappNumber}
            supportEmail={state.supportEmail}
            returnShippingFee={state.returnShippingFee}
            isLoadingSupportSettings={isLoadingSupportSettings}
            supportSettingsError={supportSettingsError}
            onRefreshSupportSettings={onRefreshSupportSettings}
            isAdmin={isAdmin}
            onUpdateSupportContacts={onUpdateSupportContacts}
            onUpdateProfile={onUpdateProfile}
            authEmail={authEmail}
            onSignOut={onSignOut}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Customer mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-slate-200 grid grid-cols-6 h-16"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id && !selectedProduct && !isCheckoutOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                active ? 'text-emerald-700 font-semibold' : 'text-slate-500'
              }`}
            >
              <div className="relative">
                {item.icon}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-emerald-600 text-white text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
