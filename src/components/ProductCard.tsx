import React, { useState } from 'react';
import { Crown, ShoppingCart } from 'lucide-react';
import { formatNumber, formatRupiah, isValidSafeUrl, PRODUCT_TYPE_LABELS } from '../lib/format';
import type { Product } from '../types';
import { RobuxHexIcon } from './MainbloxArtwork';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(product.imageUrl && isValidSafeUrl(product.imageUrl) && !imgError);

  return (
    <article
      onClick={() => onSelect(product)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(product);
        }
      }}
      className="group bg-white comic-card rounded-[26px] p-3 sm:p-4 flex flex-col cursor-pointer hover:-translate-y-1 hover:shadow-[0_8px_0_#0C331D] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#F9DC3B]"
    >
      {/* Image area */}
      <div className="relative aspect-square rounded-[18px] bg-[#EFFBF2] border-2 border-[#D7F0DF] flex items-center justify-center overflow-hidden p-4">
        {product.isFeatured && (
          <div className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 rounded-full bg-[#F9DC3B] border-2 border-[#0C331D] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0C331D] shadow-[0_2px_0_#0C331D]">
            <Crown className="w-3 h-3" strokeWidth={2.5} />
            Best Seller
          </div>
        )}

        {showImage ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
          />
        ) : (
          <RobuxHexIcon className="w-[74%] h-[74%] group-hover:scale-105 transition-transform duration-200" />
        )}
      </div>

      {/* Info area */}
      <div className="mt-3 sm:mt-4 flex flex-col flex-1">
        <p className="text-[11px] font-semibold text-[#4A6B57] truncate">
          {PRODUCT_TYPE_LABELS[product.productType]}
          {product.robuxAmount > 0 ? ` · ${formatNumber(product.robuxAmount)} R$` : ''}
        </p>
        <h3 className="mt-0.5 font-display text-base sm:text-lg font-bold text-[#0C331D] leading-snug line-clamp-2">
          {product.name}
        </h3>

        <div className="mt-auto pt-3 flex items-center justify-between gap-2">
          <span className="font-mono text-base sm:text-lg font-bold text-[#15B853] tabular-nums">
            {formatRupiah(product.price)}
          </span>
          <span className="comic-btn w-10 h-10 rounded-full bg-[#15B853] group-hover:bg-[#109E46] flex items-center justify-center text-white shrink-0">
            <ShoppingCart className="w-[18px] h-[18px]" strokeWidth={2.5} />
          </span>
        </div>
      </div>
    </article>
  );
}
