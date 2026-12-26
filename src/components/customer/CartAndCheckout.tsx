import React, { useState } from 'react';
import {
  Minus,
  Plus,
  Trash2,
  ShieldCheck,
  ArrowLeft,
  ShoppingBag,
  CheckCircle2,
  Smartphone,
  Banknote,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { CartItem, Product, Seller, City, PaymentMethod, CustomerProfile, Order } from '../../types';
import { getEffectiveUnitPrice } from '../../hooks/useMarketplaceStore';
import { OrderActionResult } from '../../lib/supabaseOrders';
import { ProductMedia } from '../ProductMedia';
import { formatMoney } from '../StatusUtils';

interface CartViewProps {
  cart: CartItem[];
  products: Product[];
  sellers: Seller[];
  deliveryFee: number;
  onUpdateQty: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  onProceedCheckout: () => void;
  onBrowseHome: () => void;
}

export const CartView: React.FC<CartViewProps> = ({
  cart,
  products,
  sellers,
  deliveryFee,
  onUpdateQty,
  onRemove,
  onProceedCheckout,
  onBrowseHome,
}) => {
  const enriched = cart
    .map((ci) => {
      const product = products.find((p) => p.id === ci.productId);
      if (!product) return null;
      const seller = sellers.find((s) => s.id === product.sellerId);
      const { unitPrice, isWholesaleApplied } = getEffectiveUnitPrice(product, ci.quantity);
      return {
        ...ci,
        product,
        seller,
        unitPrice,
        isWholesaleApplied,
        lineTotal: unitPrice * ci.quantity,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const subtotal = enriched.reduce((sum, i) => sum + i.lineTotal, 0);
  const total = enriched.length > 0 ? subtotal + deliveryFee : 0;

  if (enriched.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="w-14 h-14 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
          <ShoppingBag className="w-7 h-7 stroke-[1.5]" />
        </div>
        <h2 className="font-display text-xl font-bold text-slate-900">
          Gaadhigaaga alaabtu waa madhan yahay
        </h2>
        <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">
          Booqo bogga hore si aad u doorato alaab tayo leh ama aad u isbarbardhigto qiimaha dukaamada Somaliland.
        </p>
        <button
          type="button"
          onClick={onBrowseHome}
          className="mt-6 px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
        >
          U noqo suuqa
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <h1 className="font-display text-2xl font-bold text-slate-900 mb-6">Gaadhiga Alaabta</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {enriched.map((item) => {
            const canUnlockWholesale =
              !item.isWholesaleApplied &&
              item.product.wholesalePrice !== undefined &&
              item.product.wholesaleMinQty !== undefined;

            return (
              <div key={item.productId} className="p-4 sm:p-5 flex gap-4">
                <div className="w-24 h-20 sm:w-28 sm:h-22 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                  <ProductMedia
                    imageUrl={item.product.imageUrl}
                    visualKey={item.product.visualKey}
                    alt={item.product.name}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display font-semibold text-sm sm:text-base text-slate-900 truncate">
                        {item.product.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {item.seller?.shopName} · {item.product.location}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(item.productId)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                      aria-label="Ka saar gaadhiga"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatMoney(item.unitPrice)} / xabo
                    </span>
                    {item.isWholesaleApplied && (
                      <span className="text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md font-semibold">
                        Jumlo lagu dabaqay
                      </span>
                    )}
                    {canUnlockWholesale && (
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, item.product.wholesaleMinQty!)}
                        className="text-amber-700 hover:text-amber-900 underline underline-offset-2 font-medium cursor-pointer"
                      >
                        Ka dhig {item.product.wholesaleMinQty} si aad u hesho {formatMoney(item.product.wholesalePrice!)}/xabo
                      </button>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-4">
                    <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                        className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                        aria-label="Yaree"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-10 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.product.stock}
                        onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                        className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label="Kordhi"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="font-mono text-sm sm:text-base font-semibold text-slate-900 tabular-nums">
                      {formatMoney(item.lineTotal)}
                    </span>
                  </div>
                  {item.quantity >= item.product.stock && (
                    <p className="mt-2 text-[11px] font-medium text-amber-700">
                      Waxaad gaartay kaydka ugu badan ee la heli karo ({item.product.stock} xabo).
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="font-display font-bold text-base text-slate-900">Koobitaanka Qiimaha</h2>
          <div className="space-y-2.5 text-sm border-b border-slate-100 pb-4">
            <div className="flex justify-between text-slate-600">
              <span>Wadarta hoose (Subtotal)</span>
              <span className="font-mono text-slate-900 tabular-nums">{formatMoney(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Khidmadda Gaarsiinta (Delivery)</span>
              <span className="font-mono text-slate-900 tabular-nums">{formatMoney(deliveryFee)}</span>
            </div>
          </div>
          <div className="flex justify-between items-baseline">
            <span className="font-semibold text-slate-900">Wadarta Guud</span>
            <span className="font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {formatMoney(total)}
            </span>
          </div>
          <button
            type="button"
            onClick={onProceedCheckout}
            className="w-full py-3 px-4 rounded-lg bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            Xaqiiji Dalabka
          </button>
          <p className="text-xs text-slate-500 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>Lacagtaada waxaa lagu ilaaliyaa nidaamka ammaanka ah ee Hada Dalbo Escrow.</span>
          </p>
        </aside>
      </div>
    </div>
  );
};

interface CheckoutViewProps {
  items: CartItem[];
  products: Product[];
  deliveryFee: number;
  profile: CustomerProfile;
  onBack: () => void;
  onSubmitOrder: (payload: {
    customerName: string;
    customerPhone: string;
    city: City;
    deliveryAddress: string;
    deliveryInstructions: string;
    paymentMethod: PaymentMethod;
    mobileProvider?: 'Zaad' | 'eDahab';
  }) => Promise<OrderActionResult>;
  onGoToOrders: () => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  items,
  products,
  deliveryFee,
  profile,
  onBack,
  onSubmitOrder,
  onGoToOrders,
}) => {
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [city, setCity] = useState<City>(profile.defaultCity);
  const [address, setAddress] = useState(profile.addresses[0]?.street ?? '');
  const [instructions, setInstructions] = useState(profile.addresses[0]?.instructions ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Mobile Money (Zaad / eDahab)');
  const [mobileProvider, setMobileProvider] = useState<'Zaad' | 'eDahab'>('Zaad');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const subtotal = items.reduce((sum, ci) => {
    const p = products.find((prod) => prod.id === ci.productId);
    if (!p) return sum;
    return sum + getEffectiveUnitPrice(p, ci.quantity).unitPrice * ci.quantity;
  }, 0);
  const total = subtotal + deliveryFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!name.trim() || !phone.trim() || !address.trim()) {
      setError('Fadlan buuxi magaca, lambarka telefoonka, iyo goobta la geynayo.');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const result = await onSubmitOrder({
        customerName: name.trim(),
        customerPhone: phone.trim(),
        city,
        deliveryAddress: address.trim(),
        deliveryInstructions: instructions.trim(),
        paymentMethod,
        mobileProvider: paymentMethod === 'Mobile Money (Zaad / eDahab)' ? mobileProvider : undefined,
      });
      if (!result.ok || !result.order) {
        setError(result.error ?? 'Dirista dalabku way fashilantay. Isku day mar kale.');
        return;
      }
      setConfirmedOrder(result.order);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Dalabkaaga waa la guulaystay
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            Lambarka Dalabka: <strong className="font-mono text-slate-900">{confirmedOrder.id}</strong>
          </p>
          <p className="text-xs text-slate-500 mt-3 max-w-md mx-auto leading-relaxed">
            Lacagtu waxay si ammaan ah ugu jirtaa nidaamka Hada Dalbo (Escrow) ilaa alaabtu si nabad ah kuugu timaaddo. Waxaad ka arki kartaa qaybta Dalabyadayda iyo Maamulka.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onGoToOrders}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              Eeg Dalabyadayda
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Dib ugu noqo</span>
      </button>

      <h1 className="font-display text-2xl font-bold text-slate-900 mb-6">Xaqiiji Dalabka</h1>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display font-bold text-base text-slate-900">Xogta Gaarsiinta</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Magaca</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                  placeholder="Magacaaga oo buuxa"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lambarka Telefoonka</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                  placeholder="+252 63 ..."
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Magaalada</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value as City)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              >
                <option value="Hargeisa">Hargeisa</option>
                <option value="Borama">Borama</option>
                <option value="Burco">Burco</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Goobta la geynayo (Cinwaanka)
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                placeholder="Xaafadda, waddada, calaamadda ku dhow"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tilmaamaha Gaarsiinta (Ikhtiyaari)
              </label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                placeholder="Tusaale: Fadlan i soo wac ka hor intaadan soo gaadhin."
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display font-bold text-base text-slate-900">Qaabka Lacag-bixinta</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('Mobile Money (Zaad / eDahab)')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  paymentMethod === 'Mobile Money (Zaad / eDahab)'
                    ? 'border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <Smartphone className="w-5 h-5 text-emerald-600 mb-2" />
                <div className="text-sm font-semibold text-slate-900">Mobile Money (Zaad / eDahab)</div>
                <div className="text-xs text-slate-500 mt-0.5">Bixin degdeg ah oo ammaan ah</div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('Cash on Delivery')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  paymentMethod === 'Cash on Delivery'
                    ? 'border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <Banknote className="w-5 h-5 text-emerald-600 mb-2" />
                <div className="text-sm font-semibold text-slate-900">Cash on Delivery</div>
                <div className="text-xs text-slate-500 mt-0.5">Lacag marka alaabta la keeno</div>
              </button>
            </div>

            {paymentMethod === 'Mobile Money (Zaad / eDahab)' && (
              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs text-slate-600 font-medium">Dooro shirkadda:</span>
                {(['Zaad', 'eDahab'] as const).map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setMobileProvider(prov)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      mobileProvider === prov
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {prov}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Escrow Notice Box */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <p className="text-sm text-emerald-950 leading-relaxed">
              Lacagtu waxay si ammaan ah ugu jirtaa nidaamka Hada Dalbo (Escrow) ilaa alaabtu si nabad ah kuugu timaaddo.
            </p>
          </div>
        </div>

        {/* Order Summary Column */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 lg:sticky lg:top-20">
          <h2 className="font-display font-bold text-base text-slate-900">Alaabta aad dalbanayso</h2>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
            {items.map((ci) => {
              const p = products.find((prod) => prod.id === ci.productId);
              if (!p) return null;
              const { unitPrice, isWholesaleApplied } = getEffectiveUnitPrice(p, ci.quantity);
              return (
                <div key={ci.productId} className="py-3 flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {ci.quantity} × {formatMoney(unitPrice)} {isWholesaleApplied ? '(Jumlo)' : ''}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                    {formatMoney(unitPrice * ci.quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Wadarta hoose</span>
              <span className="font-mono text-slate-900 tabular-nums">{formatMoney(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Khidmadda Gaarsiinta</span>
              <span className="font-mono text-slate-900 tabular-nums">{formatMoney(deliveryFee)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-slate-100">
              <span className="font-semibold text-slate-900">Wadarta Guud</span>
              <span className="font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {formatMoney(total)}
              </span>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="bg-rose-50 border border-rose-200 rounded-lg p-3 flex items-start gap-2 text-xs text-rose-900"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed break-words">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 rounded-lg bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Waa la dirayaa dalabka...</span>
              </>
            ) : (
              <span>Dir Dalabka ({formatMoney(total)})</span>
            )}
          </button>
        </aside>
      </form>
    </div>
  );
};
