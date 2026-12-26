import React from 'react';
import { ShoppingBag, ArrowLeftRight } from 'lucide-react';
import { Product, Seller } from '../../types';
import { ProductMedia } from '../ProductMedia';
import { formatMoney } from '../StatusUtils';

interface ProductCardProps {
  product: Product;
  seller?: Seller;
  compareCount: number;
  lowestGroupPrice?: number;
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  seller,
  compareCount,
  lowestGroupPrice,
  onSelect,
  onAddToCart,
}) => {
  const isOutOfStock = product.status === 'Out of Stock' || product.stock <= 0;
  const hasLowerAlt =
    compareCount > 1 && lowestGroupPrice !== undefined && lowestGroupPrice < product.retailPrice;

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-inset"
      >
        <ProductMedia
          imageUrl={product.imageUrl}
          visualKey={product.visualKey}
          alt={product.name}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {product.isSpecialOffer && product.originalPrice && product.originalPrice > product.retailPrice && (
          <span className="absolute top-3 left-3 bg-amber-600 text-white text-[11px] font-semibold px-2 py-0.5 rounded-md tabular-nums">
            Qiimo Dhimis
          </span>
        )}
        {isOutOfStock && (
          <span className="absolute inset-0 bg-slate-900/50 flex items-center justify-center text-white text-xs font-semibold">
            Dhammaaday
          </span>
        )}
      </button>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 truncate">
          <span className="truncate font-medium text-slate-600">{seller?.shopName ?? 'Dukaan'}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{product.location}</span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="text-left font-display font-semibold text-[15px] leading-snug text-slate-900 hover:text-emerald-700 transition-colors line-clamp-2 mb-2 cursor-pointer"
        >
          {product.name}
        </button>

        <div className="mt-auto space-y-2.5 pt-1">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                {formatMoney(product.retailPrice)}
              </span>
              {product.originalPrice && product.originalPrice > product.retailPrice && (
                <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
                  {formatMoney(product.originalPrice)}
                </span>
              )}
            </div>
            {product.wholesalePrice !== undefined && (
              <span className="text-[11px] font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                Jumlo: {formatMoney(product.wholesalePrice)}/xabo
              </span>
            )}
          </div>

          {compareCount > 1 && (
            <button
              type="button"
              onClick={() => onSelect(product)}
              className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate tabular-nums">
                {hasLowerAlt
                  ? `Isbarbardhig ${compareCount} dukaan (ka bilow ${formatMoney(lowestGroupPrice!)})`
                  : `Isbarbardhig ${compareCount} dukaan`}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => onAddToCart(product)}
            className="w-full py-2.5 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span>{isOutOfStock ? 'Alaabtu way dhammaatay' : 'Ku dar Gaadhiga'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
