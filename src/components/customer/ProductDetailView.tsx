import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  MapPin,
  Store,
  User,
  ShoppingBag,
  Zap,
  ShieldCheck,
  Minus,
  Plus,
} from 'lucide-react';
import { Product, Seller, Category } from '../../types';
import { ProductMedia } from '../ProductMedia';
import { formatMoney } from '../StatusUtils';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  sellers: Seller[];
  categories: Category[];
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (productId: string, quantity: number) => void;
  onBuyNow: (productId: string, quantity: number) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  allProducts,
  sellers,
  categories,
  onBack,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
}) => {
  const seller = sellers.find((s) => s.id === product.sellerId);
  const category = categories.find((c) => c.id === product.categoryId);

  const hasWholesale =
    product.wholesalePrice !== undefined && product.wholesaleMinQty !== undefined;

  const [pricingMode, setPricingMode] = useState<'retail' | 'wholesale'>('retail');
  const [quantity, setQuantity] = useState<number>(1);

  const switchMode = (mode: 'retail' | 'wholesale') => {
    setPricingMode(mode);
    if (mode === 'wholesale' && product.wholesaleMinQty) {
      setQuantity((q) => Math.max(q, product.wholesaleMinQty!));
    } else if (mode === 'retail' && product.wholesaleMinQty && quantity >= product.wholesaleMinQty) {
      setQuantity(1);
    }
  };

  const handleQtyChange = (next: number) => {
    const clamped = Math.max(1, Math.min(product.stock || 1, next));
    setQuantity(clamped);
    if (hasWholesale && product.wholesaleMinQty) {
      if (clamped >= product.wholesaleMinQty) {
        setPricingMode('wholesale');
      } else {
        setPricingMode('retail');
      }
    }
  };

  const isWholesaleApplied =
    hasWholesale && product.wholesaleMinQty !== undefined && quantity >= product.wholesaleMinQty;
  const activeUnitPrice = isWholesaleApplied ? product.wholesalePrice! : product.retailPrice;
  const computedTotal = activeUnitPrice * quantity;

  const comparisonProducts = useMemo(() => {
    if (!product.comparisonGroupId) return [];
    return allProducts
      .filter((p) => !p.hidden && p.comparisonGroupId === product.comparisonGroupId)
      .sort((a, b) => a.retailPrice - b.retailPrice);
  }, [allProducts, product.comparisonGroupId]);

  const lowestPrice =
    comparisonProducts.length > 0 ? comparisonProducts[0].retailPrice : product.retailPrice;
  const isOutOfStock = product.status === 'Out of Stock' || product.stock <= 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Dib ugu noqo suuqa</span>
      </button>

      {/* Main Split Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left: Product Image */}
        <div className="lg:col-span-6 lg:sticky lg:top-20">
          <div className="aspect-[4/3] w-full bg-slate-100 rounded-xl overflow-hidden border border-slate-200">
            <ProductMedia
              imageUrl={product.imageUrl}
              visualKey={product.visualKey}
              alt={product.name}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              {seller?.shopImageUrl ? (
                <img
                  src={seller.shopImageUrl}
                  alt={seller.shopName}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <Store className="w-3.5 h-3.5 text-slate-400" />
              )}
              <strong className="text-slate-700 font-medium">{seller?.shopName}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{seller?.ownerName}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>{seller?.address ?? product.location}</span>
            </span>
          </div>
        </div>

        {/* Right: Details & Purchase Controls */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
              <span>{category?.name ?? 'Alaab'}</span>
              <span aria-hidden="true">·</span>
              <span>{product.location}</span>
              <span aria-hidden="true">·</span>
              <span className={isOutOfStock ? 'text-rose-600 font-medium' : 'text-emerald-700 font-medium'}>
                {isOutOfStock ? 'Dhammaaday' : `Kaydka: ${product.stock} xabo`}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {product.name}
            </h1>

            <p className="mt-3 text-[15px] leading-relaxed text-slate-600 max-w-[60ch]">
              {product.description}
            </p>
          </div>

          {/* Retail vs Wholesale Pricing Toggle */}
          <div className="border-y border-slate-200 py-5 space-y-4">
            {hasWholesale && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => switchMode('retail')}
                  className={`px-4 py-2 text-xs font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                    pricingMode === 'retail'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tafaariiq (Retail)
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('wholesale')}
                  className={`px-4 py-2 text-xs font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                    pricingMode === 'wholesale'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'text-amber-800 hover:text-amber-900'
                  }`}
                >
                  Jumlo (Ugu yaraan {product.wholesaleMinQty})
                </button>
              </div>
            )}

            <div className="flex items-baseline gap-3">
              <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                {formatMoney(activeUnitPrice)}
              </span>
              <span className="text-sm text-slate-500">/ xabo</span>
              {product.originalPrice && product.originalPrice > activeUnitPrice && !isWholesaleApplied && (
                <span className="font-mono text-base text-slate-400 line-through tabular-nums">
                  {formatMoney(product.originalPrice)}
                </span>
              )}
              {isWholesaleApplied && (
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                  Qiimaha Jumlada waa lagu dabaqay
                </span>
              )}
            </div>

            {hasWholesale && !isWholesaleApplied && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
                Haddii aad dalbato <strong>{product.wholesaleMinQty} xabo ama ka badan</strong>, qiimuhu wuxuu si toos ah ugu noqonayaa{' '}
                <strong className="font-mono">{formatMoney(product.wholesalePrice!)} / xabo</strong> (Jumlo).
              </p>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-slate-700">Tirada (Quantity)</span>
              <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => handleQtyChange(quantity - 1)}
                  className="w-10 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  aria-label="Yaree tirada"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={product.stock || 1}
                  value={quantity}
                  onChange={(e) => handleQtyChange(parseInt(e.target.value, 10) || 1)}
                  className="w-14 h-10 text-center font-mono text-sm font-semibold text-slate-900 focus:outline-none tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => handleQtyChange(quantity + 1)}
                  className="w-10 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  aria-label="Kordhi tirada"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Wadarta alaabta</span>
              <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {formatMoney(computedTotal)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => onAddToCart(product.id, quantity)}
                className="py-3 px-5 rounded-lg border border-emerald-600 bg-white text-emerald-700 font-semibold text-sm hover:bg-emerald-50 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Ku dar Gaadhiga</span>
              </button>
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => onBuyNow(product.id, quantity)}
                className="py-3 px-5 rounded-lg bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-4 h-4" />
                <span>Hadda Iibso</span>
              </button>
            </div>

            <div className="flex items-start gap-2.5 text-xs text-slate-600 pt-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p>
                Lacagtu waxay si ammaan ah ugu jirtaa nidaamka Hada Dalbo (Escrow) ilaa alaabtu si nabad ah kuugu timaaddo.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* CRITICAL FEATURE: Price Comparison Table */}
      {comparisonProducts.length > 1 && (
        <section className="mt-12 pt-8 border-t border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
            <div>
              <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold mb-1">
                <ArrowLeftRight className="w-4 h-4" />
                <span>Isbarbardhigga Qiimaha (Compare Prices)</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                Dukaammo kale oo iibinaya isla alaabtan
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {product.comparisonGroupLabel ?? product.name} — dooro dukaanka qiimaha kuu fiican leh.
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Dukaanka</th>
                  <th className="py-3 px-4">Magaalada</th>
                  <th className="py-3 px-4 text-right">Qiimaha Tafaariiqda</th>
                  <th className="py-3 px-4 text-right">Qiimaha Jumlada</th>
                  <th className="py-3 px-4 text-right">Kaydka</th>
                  <th className="py-3 px-4 text-right">Tallaabo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {comparisonProducts.map((cp) => {
                  const cpSeller = sellers.find((s) => s.id === cp.sellerId);
                  const isCurrent = cp.id === product.id;
                  const isCheapest = cp.retailPrice === lowestPrice;
                  return (
                    <tr
                      key={cp.id}
                      className={`transition-colors ${
                        isCurrent ? 'bg-emerald-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 flex items-center gap-2">
                          <span>{cpSeller?.shopName ?? 'Dukaan'}</span>
                          {isCheapest && (
                            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md whitespace-nowrap">
                              Qiimaha ugu jaban
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {cpSeller?.ownerName} {isCurrent ? '· Hadda aad eegayso' : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{cp.location}</td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatMoney(cp.retailPrice)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-amber-700 tabular-nums">
                        {cp.wholesalePrice !== undefined
                          ? `${formatMoney(cp.wholesalePrice)} (${cp.wholesaleMinQty}+)`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-600 tabular-nums">
                        {cp.stock} xabo
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {isCurrent ? (
                          <span className="text-xs font-medium text-emerald-700">La doortay</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectProduct(cp)}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-emerald-600 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Dooro dukaankan
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
