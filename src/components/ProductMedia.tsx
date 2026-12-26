import React, { useState } from 'react';
import { Package } from 'lucide-react';
import { ProductVisualKey } from '../types';

interface ProductMediaProps {
  imageUrl?: string;
  visualKey?: ProductVisualKey;
  alt: string;
  className?: string;
}

function BespokeStudioVisual({ visualKey, alt }: { visualKey?: ProductVisualKey; alt: string }) {
  switch (visualKey) {
    case 'dates':
      return (
        <div className="w-full h-full bg-gradient-to-br from-amber-50 via-stone-50 to-orange-50 flex items-center justify-center p-6">
          <svg viewBox="0 0 180 130" className="w-full h-full max-w-[190px]" aria-label={alt}>
            <ellipse cx="90" cy="108" rx="60" ry="10" fill="#e7e5e4" />
            <rect x="42" y="42" width="96" height="62" rx="8" fill="#ffffff" stroke="#d6d3d1" strokeWidth="1.5" />
            <rect x="42" y="42" width="96" height="16" rx="6" fill="#065f46" />
            <rect x="58" y="68" width="64" height="24" rx="4" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1" />
            <ellipse cx="74" cy="80" rx="9" ry="5" fill="#78350f" />
            <ellipse cx="91" cy="78" rx="9" ry="5" fill="#92400e" />
            <ellipse cx="107" cy="81" rx="9" ry="5" fill="#451a03" />
            <ellipse cx="83" cy="85" rx="8" ry="4.5" fill="#451a03" />
            <text x="90" y="53" textAnchor="middle" fill="#ecfdf5" fontSize="8" fontFamily="Plus Jakarta Sans" fontWeight="600">TIMIR SUKARI</text>
          </svg>
        </div>
      );
    case 'perfume':
      return (
        <div className="w-full h-full bg-gradient-to-br from-stone-100 via-white to-amber-50/60 flex items-center justify-center p-6">
          <svg viewBox="0 0 180 130" className="w-full h-full max-w-[190px]" aria-label={alt}>
            <ellipse cx="90" cy="110" rx="42" ry="8" fill="#e2e8f0" />
            <rect x="76" y="18" width="28" height="18" rx="3" fill="#0f172a" />
            <rect x="82" y="36" width="16" height="8" fill="#d97706" />
            <rect x="58" y="44" width="64" height="64" rx="10" fill="#fef3c7" stroke="#d97706" strokeWidth="1.5" />
            <rect x="64" y="50" width="52" height="52" rx="7" fill="#f59e0b" fillOpacity="0.2" />
            <rect x="69" y="64" width="42" height="26" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
            <text x="90" y="79" textAnchor="middle" fill="#0f172a" fontSize="7.5" fontFamily="Plus Jakarta Sans" fontWeight="700">CUUD</text>
            <text x="90" y="86" textAnchor="middle" fill="#64748b" fontSize="5" fontFamily="IBM Plex Mono">100 ML</text>
          </svg>
        </div>
      );
    case 'notebook':
      return (
        <div className="w-full h-full bg-gradient-to-br from-slate-100 via-white to-emerald-50/60 flex items-center justify-center p-6">
          <svg viewBox="0 0 180 130" className="w-full h-full max-w-[190px]" aria-label={alt}>
            <ellipse cx="90" cy="109" rx="58" ry="8" fill="#e2e8f0" />
            <g transform="rotate(-8 82 65)">
              <rect x="44" y="28" width="62" height="76" rx="4" fill="#065f46" />
              <rect x="50" y="28" width="4" height="76" fill="#047857" />
              <rect x="62" y="46" width="32" height="16" rx="2" fill="#ffffff" />
            </g>
            <g transform="rotate(6 98 65)">
              <rect x="68" y="30" width="62" height="76" rx="4" fill="#0f172a" />
              <rect x="74" y="30" width="4" height="76" fill="#1e293b" />
              <rect x="86" y="48" width="32" height="16" rx="2" fill="#f8fafc" />
              <line x1="90" y1="54" x2="114" y2="54" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="90" y1="59" x2="108" y2="59" stroke="#cbd5e1" strokeWidth="1.5" />
            </g>
            <rect x="128" y="34" width="6" height="66" rx="2" fill="#d97706" transform="rotate(14 131 67)" />
          </svg>
        </div>
      );
    case 'drill':
      return (
        <div className="w-full h-full bg-gradient-to-br from-slate-100 via-slate-50 to-amber-50/40 flex items-center justify-center p-6">
          <svg viewBox="0 0 180 130" className="w-full h-full max-w-[190px]" aria-label={alt}>
            <ellipse cx="90" cy="111" rx="54" ry="8" fill="#cbd5e1" />
            <rect x="50" y="34" width="64" height="28" rx="6" fill="#0f172a" />
            <rect x="62" y="38" width="30" height="20" rx="3" fill="#d97706" />
            <rect x="114" y="40" width="16" height="16" rx="2" fill="#475569" />
            <polygon points="130,45 154,48 130,51" fill="#94a3b8" />
            <polygon points="62,62 84,62 76,98 58,98" fill="#1e293b" />
            <rect x="50" y="96" width="38" height="13" rx="3" fill="#0f172a" />
            <rect x="56" y="99" width="26" height="4" rx="1" fill="#059669" />
          </svg>
        </div>
      );
    case 'toys':
      return (
        <div className="w-full h-full bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/70 flex items-center justify-center p-6">
          <svg viewBox="0 0 180 130" className="w-full h-full max-w-[190px]" aria-label={alt}>
            <ellipse cx="90" cy="110" rx="58" ry="8" fill="#e2e8f0" />
            <rect x="44" y="72" width="44" height="32" rx="4" fill="#059669" />
            <rect x="50" y="65" width="12" height="8" rx="2" fill="#047857" />
            <rect x="70" y="65" width="12" height="8" rx="2" fill="#047857" />
            <rect x="92" y="72" width="44" height="32" rx="4" fill="#0f172a" />
            <rect x="98" y="65" width="12" height="8" rx="2" fill="#334155" />
            <rect x="118" y="65" width="12" height="8" rx="2" fill="#334155" />
            <rect x="64" y="40" width="52" height="28" rx="4" fill="#d97706" />
            <rect x="72" y="33" width="12" height="8" rx="2" fill="#b45309" />
            <rect x="96" y="33" width="12" height="8" rx="2" fill="#b45309" />
          </svg>
        </div>
      );
    default:
      return (
        <div className="w-full h-full bg-gradient-to-br from-slate-100 to-emerald-50/60 flex flex-col items-center justify-center gap-2 p-4 text-slate-500">
          <Package className="w-8 h-8 stroke-[1.5]" />
          <span className="text-xs font-medium text-center line-clamp-2">{alt}</span>
        </div>
      );
  }
}

export const ProductMedia: React.FC<ProductMediaProps> = ({
  imageUrl,
  visualKey,
  alt,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (imageUrl && !failed) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return <BespokeStudioVisual visualKey={visualKey} alt={alt} />;
};
