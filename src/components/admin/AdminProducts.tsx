import React, { useState, useMemo, useRef } from 'react';
import {
  Plus,
  Search,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  X,
  ImagePlus,
  Upload,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Product, Seller, Category, City, ProductStatus } from '../../types';
import { IMAGE_ASSETS } from '../../data/seed';
import { ProductMedia } from '../ProductMedia';
import { formatMoney } from '../StatusUtils';
import { uploadGalleryImage } from '../../utils/imageUpload';
import { GROUP_MAP, ProductActionResult } from '../../lib/supabaseProducts';

interface AdminProductsProps {
  products: Product[];
  sellers: Seller[];
  categories: Category[];
  isLoadingProducts: boolean;
  productsError: string | null;
  onRefreshProducts: () => Promise<void>;
  onAddProduct: (product: Omit<Product, 'id' | 'createdAt'>) => Promise<ProductActionResult>;
  onUpdateProduct: (id: string, patch: Partial<Product>) => Promise<ProductActionResult>;
  onDeleteProduct: (id: string) => Promise<ProductActionResult>;
  onNotify: (msg: string) => void;
}

const DEFAULT_IMAGE_PRESETS = [
  { label: 'Jeans / Dharka', url: IMAGE_ASSETS.jeans },
  { label: 'Charger / Tech', url: IMAGE_ASSETS.charger },
  { label: 'Kabo / Leather', url: IMAGE_ASSETS.shoes },
  { label: 'Kildhi / Guriga', url: IMAGE_ASSETS.kettle },
  { label: 'Dahab / Jewellery', url: IMAGE_ASSETS.jewellery },
];

export const AdminProducts: React.FC<AdminProductsProps> = ({
  products,
  sellers,
  categories,
  isLoadingProducts,
  productsError,
  onRefreshProducts,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [comparisonGroupId, setComparisonGroupId] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(IMAGE_ASSETS.jeans);
  const [retailPrice, setRetailPrice] = useState('10');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [wholesaleMinQty, setWholesaleMinQty] = useState('5');
  const [stock, setStock] = useState('25');
  const [sellerId, setSellerId] = useState(sellers[0]?.id ?? '');
  const [location, setLocation] = useState<City>('Hargeisa');
  const [status, setStatus] = useState<ProductStatus>('Available');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [panelWarning, setPanelWarning] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const s = sellers.find((sel) => sel.id === p.sellerId);
      return (
        p.name.toLowerCase().includes(q) ||
        (s?.shopName.toLowerCase().includes(q) ?? false) ||
        (p.comparisonGroupId?.toLowerCase().includes(q) ?? false) ||
        p.location.toLowerCase().includes(q)
      );
    });
  }, [products, sellers, search]);

  const openAddModal = () => {
    setEditing(null);
    setName('');
    setCategoryId(categories[0]?.id ?? '');
    setComparisonGroupId('');
    setDescription('');
    setImageUrl(IMAGE_ASSETS.jeans);
    setRetailPrice('10');
    setWholesalePrice('');
    setWholesaleMinQty('5');
    setStock('25');
    setSellerId(sellers[0]?.id ?? '');
    setLocation('Hargeisa');
    setStatus('Available');
    setUploadError('');
    setFormError(null);
    setShowUrlInput(false);
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setCategoryId(p.categoryId);
    setComparisonGroupId(p.comparisonGroupId ?? '');
    setDescription(p.description);
    setImageUrl(p.imageUrl ?? '');
    setRetailPrice(String(p.retailPrice));
    setWholesalePrice(p.wholesalePrice !== undefined ? String(p.wholesalePrice) : '');
    setWholesaleMinQty(p.wholesaleMinQty !== undefined ? String(p.wholesaleMinQty) : '5');
    setStock(String(p.stock));
    setSellerId(p.sellerId);
    setLocation(p.location);
    setStatus(p.status);
    setUploadError('');
    setFormError(null);
    setShowUrlInput(false);
    setModalOpen(true);
  };

  const handleGalleryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    setUploadingImage(true);
    try {
      const uploadedUrl = await uploadGalleryImage(file, 'products', 900, 0.8);
      setImageUrl(uploadedUrl);
      onNotify('Sawirka gallery-ga si guul leh ayaa loo soo geliyey.');
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Sawirka lama soo gelin karin. Isku day mar kale.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSubmitting) return;
    setFormError(null);
    setPanelError(null);
    setPanelWarning(null);
    setIsSubmitting(true);

    const payload = {
      name: name.trim(),
      categoryId,
      comparisonGroupId: comparisonGroupId.trim() || undefined,
      comparisonGroupLabel: comparisonGroupId.trim() ? name.trim() : undefined,
      description: description.trim() || 'Alaab tayo sare leh oo laga heli karo Hada Dalbo.',
      imageUrl: imageUrl.trim() || undefined,
      retailPrice: Math.max(0.1, parseFloat(retailPrice) || 0),
      wholesalePrice: wholesalePrice.trim() ? Math.max(0.1, parseFloat(wholesalePrice) || 0) : undefined,
      wholesaleMinQty: wholesalePrice.trim()
        ? Math.max(1, parseInt(wholesaleMinQty, 10) || 1)
        : 1,
      stock: Math.max(0, parseInt(stock, 10) || 0),
      sellerId,
      location,
      status,
      hidden: editing?.hidden ?? false,
      isFeatured: editing?.isFeatured ?? true,
      isNewArrival: editing?.isNewArrival ?? true,
      isSpecialOffer: editing?.isSpecialOffer ?? false,
    };

    try {
      const result = editing
        ? await onUpdateProduct(editing.id, payload)
        : await onAddProduct(payload);

      if (!result.ok) {
        const message = result.error ?? 'Kaydinta Supabase way fashilantay.';
        setFormError(message);
        setPanelError(message);
        return;
      }

      if (result.imageError) {
        setPanelWarning(result.imageError);
      }

      onNotify(
        editing
          ? `"${payload.name}" waa lagu cusboonaysiiyey Supabase (ID #${result.product?.id ?? editing.id}).`
          : `"${payload.name}" si toos ah ayaa loogu daray Supabase (ID #${result.product?.id}).`
      );
      setModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleHidden = async (p: Product) => {
    setPanelError(null);
    setPanelWarning(null);
    setBusyProductId(p.id);
    try {
      const res = await onUpdateProduct(p.id, { hidden: !p.hidden });
      if (!res.ok) {
        setPanelError(res.error ?? 'Cusboonaysiinta xaaladda alaabta way fashilantay.');
        return;
      }
      onNotify(p.hidden ? `"${p.name}" hadda waa muuqataa.` : `"${p.name}" waa la qariyey.`);
    } finally {
      setBusyProductId(null);
    }
  };

  const handleDelete = async (p: Product) => {
    setPanelError(null);
    setPanelWarning(null);
    setBusyProductId(p.id);
    try {
      const res = await onDeleteProduct(p.id);
      if (!res.ok) {
        setPanelError(res.error ?? 'Tirtiridda alaabta way fashilantay.');
        return;
      }
      onNotify(`"${p.name}" waa laga tirtiray Supabase.`);
    } finally {
      setBusyProductId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Maamulka Alaabta</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Si toos ah ugu xidhan miiska <span className="font-mono text-slate-700">public.products</span> ee Supabase.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            disabled={isLoadingProducts}
            onClick={() => void onRefreshProducts()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingProducts ? 'animate-spin' : ''}`} />
            <span>Dib u soo akhri</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Ku dar Alaab</span>
          </button>
        </div>
      </div>

      {/* Clear Supabase Error / Warning Banners in Maamul */}
      {(productsError || panelError) && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-3 text-sm text-rose-900"
        >
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 space-y-1">
            <div className="font-semibold">Khalad Supabase ah (Database Error)</div>
            <p className="text-xs leading-relaxed break-words font-mono text-rose-800">
              {panelError ?? productsError}
            </p>
          </div>
          {panelError && (
            <button
              type="button"
              onClick={() => setPanelError(null)}
              className="text-rose-500 hover:text-rose-800 cursor-pointer shrink-0"
              aria-label="Xidh fariinta"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {panelWarning && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-sm text-amber-950"
        >
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 space-y-1">
            <div className="font-semibold">Digniin Sawir (product_images)</div>
            <p className="text-xs leading-relaxed break-words font-mono text-amber-900">
              {panelWarning}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPanelWarning(null)}
            className="text-amber-600 hover:text-amber-900 cursor-pointer shrink-0"
            aria-label="Xidh digniinta"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Raadi magaca alaabta, dukaanka, ama Group ID"
          placeholder="Raadi magaca alaabta, dukaanka, ama Group ID..."
          className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Alaabta</th>
              <th className="py-3 px-4">Dukaanka</th>
              <th className="py-3 px-4">Group ID</th>
              <th className="py-3 px-4 text-right">Tafaariiq</th>
              <th className="py-3 px-4 text-right">Jumlo</th>
              <th className="py-3 px-4 text-right">Kaydka</th>
              <th className="py-3 px-4">Xaalad</th>
              <th className="py-3 px-4 text-right">Ficillo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filtered.map((p) => {
              const seller = sellers.find((s) => s.id === p.sellerId);
              const cat = categories.find((c) => c.id === p.categoryId);
              return (
                <tr key={p.id} className={`hover:bg-slate-50 ${p.hidden ? 'opacity-60' : ''}`}>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-9 rounded-md overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                        <ProductMedia imageUrl={p.imageUrl} visualKey={p.visualKey} alt={p.name} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate max-w-[200px]">{p.name}</div>
                        <div className="text-xs text-slate-500">{cat?.shortName} · {p.location}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{seller?.shopName ?? '—'}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500">
                    {p.comparisonGroupId ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatMoney(p.retailPrice)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-amber-700 tabular-nums">
                    {p.wholesalePrice !== undefined ? `${formatMoney(p.wholesalePrice)} (${p.wholesaleMinQty}+)` : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums">{p.stock}</td>
                  <td className="py-3 px-4 text-xs">
                    {p.hidden ? (
                      <span className="text-slate-600 font-medium">Qarsoon</span>
                    ) : p.status === 'Out of Stock' || p.stock <= 0 ? (
                      <span className="text-rose-700 font-medium">Dhammaaday</span>
                    ) : (
                      <span className="text-emerald-700 font-medium">Diyaar</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busyProductId === p.id}
                        onClick={() => openEditModal(p)}
                        className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                        title="Wax ka beddel"
                        aria-label={`Wax ka beddel ${p.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busyProductId === p.id}
                        onClick={() => void handleToggleHidden(p)}
                        className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                        title={p.hidden ? 'Muuji' : 'Qari'}
                        aria-label={p.hidden ? `Muuji ${p.name}` : `Qari ${p.name}`}
                      >
                        {busyProductId === p.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : p.hidden ? (
                          <Eye className="w-4 h-4" />
                        ) : (
                          <EyeOff className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={busyProductId === p.id}
                        onClick={() => void handleDelete(p)}
                        className="p-1.5 rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                        title="Tirtir"
                        aria-label={`Tirtir ${p.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Wax ka beddel Alaabta' : 'Ku dar Alaab Cusub'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Xidh"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="bg-rose-50 border border-rose-200 rounded-lg p-3.5 flex items-start gap-2.5 text-rose-900"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold">
                      Waa la kaydin waayey (Supabase INSERT/UPDATE Error)
                    </div>
                    <p className="text-[11px] font-mono break-words leading-relaxed text-rose-800">
                      {formError}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Magaca Alaabta</label>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    placeholder="Tusaale: Surwaal Jeans Classic"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Qaybta (Category)</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Group ID (Isbarbardhigga Qiimaha — Ikhtiyaari)
                  </label>
                  <select
                    value={comparisonGroupId}
                    onChange={(e) => setComparisonGroupId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="">Midna (No comparison group)</option>
                    {GROUP_MAP.map((g) => (
                      <option key={g.localId} value={g.localId}>
                        #{g.dbId} — {g.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Dukaanka (Seller)</label>
                  <select
                    value={sellerId}
                    onChange={(e) => setSellerId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {sellers.map((s) => (
                      <option key={s.id} value={s.id}>{s.shopName} ({s.city})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Faahfaahin</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  placeholder="Sharaxaad kooban oo ku saabsan alaabta..."
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Sawirka Alaabta (Gallery-ga ama URL)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowUrlInput((v) => !v)}
                    className="text-[11px] font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                  >
                    {showUrlInput ? 'Qari URL-ka' : 'Geli link (URL)'}
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleGalleryFileChange}
                  className="sr-only"
                  aria-label="Ka dooro sawir gallery-ga"
                />

                <div className="border border-dashed border-slate-300 rounded-xl p-3 bg-slate-50/70 flex flex-col sm:flex-row items-center gap-4">
                  <div className="w-28 h-21 rounded-lg overflow-hidden bg-white border border-slate-200 shrink-0 flex items-center justify-center">
                    {imageUrl ? (
                      <ProductMedia imageUrl={imageUrl} alt={name || 'Sawirka alaabta'} />
                    ) : (
                      <ImagePlus className="w-6 h-6 text-slate-300" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Sawirka ganacsaduhu kuu soo diray ka soo dooro <strong className="text-slate-900">Gallery-ga telefoonka ama kombiyuutarka</strong>.
                    </p>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {uploadingImage ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>{uploadingImage ? 'Waa la diyaarinayaa...' : 'Ka soo geli Gallery-ga'}</span>
                      </button>

                      {imageUrl && (
                        <button
                          type="button"
                          onClick={() => setImageUrl('')}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          Ka saar
                        </button>
                      )}
                    </div>
                    {uploadError && (
                      <p className="text-xs font-medium text-rose-600">{uploadError}</p>
                    )}
                  </div>
                </div>

                {showUrlInput && (
                  <input
                    type="text"
                    value={imageUrl.startsWith('data:') ? '' : imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... ama link sawir"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 mr-1">Sawirro diyaarsan:</span>
                  {DEFAULT_IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setUploadError('');
                        setImageUrl(preset.url);
                      }}
                      className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tafaariiq ($)</label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={retailPrice}
                    onChange={(e) => setRetailPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jumlo ($)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={wholesalePrice}
                    onChange={(e) => setWholesalePrice(e.target.value)}
                    placeholder="Ikhtiyaari"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jumlo Min Qty</label>
                  <input
                    type="number"
                    min="2"
                    value={wholesaleMinQty}
                    onChange={(e) => setWholesaleMinQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kaydka (Stock)</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Magaalada</label>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value as City)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="Hargeisa">Hargeisa</option>
                    <option value="Borama">Borama</option>
                    <option value="Burco">Burco</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Xaaladda</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProductStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="Available">Diyaar (Available)</option>
                    <option value="Out of Stock">Dhammaaday (Out of Stock)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Jooji
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || uploadingImage}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isSubmitting
                      ? 'Waa lagu dirayaa Supabase...'
                      : editing
                      ? 'Kaydi Isbeddelka'
                      : 'Ku dar Suuqa'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
