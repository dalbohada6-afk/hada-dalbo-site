import React, { useState, useRef } from 'react';
import { Plus, X, Pencil, Upload, Store, Loader2 } from 'lucide-react';
import { Seller, City, PayoutRecord } from '../../types';
import { SellerFinancials } from '../../hooks/useMarketplaceStore';
import { formatMoney } from '../StatusUtils';
import { uploadGalleryImage } from '../../utils/imageUpload';

interface AdminSellersProps {
  financials: SellerFinancials[];
  payouts: PayoutRecord[];
  onAddSeller: (seller: Omit<Seller, 'id' | 'joinedAt'>) => void;
  onUpdateSeller: (id: string, patch: Partial<Seller>) => void;
  onNotify: (msg: string) => void;
}

export const AdminSellers: React.FC<AdminSellersProps> = ({
  financials,
  payouts,
  onAddSeller,
  onUpdateSeller,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('+252 63 ');
  const [city, setCity] = useState<City>('Hargeisa');
  const [address, setAddress] = useState('');
  const [shopImageUrl, setShopImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openAddModal = () => {
    setEditingId(null);
    setOwnerName('');
    setShopName('');
    setPhone('+252 63 ');
    setCity('Hargeisa');
    setAddress('');
    setShopImageUrl('');
    setUploadError('');
    setModalOpen(true);
  };

  const openEditModal = (sf: SellerFinancials) => {
    setEditingId(sf.sellerId);
    setOwnerName(sf.ownerName);
    setShopName(sf.shopName);
    setPhone(sf.phone);
    setCity(sf.city);
    setAddress(sf.address);
    setShopImageUrl(sf.shopImageUrl ?? '');
    setUploadError('');
    setModalOpen(true);
  };

  const handleGalleryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    setUploadingImage(true);
    try {
      const uploadedUrl = await uploadGalleryImage(file, 'sellers', 600, 0.8);
      setShopImageUrl(uploadedUrl);
      onNotify('Sawirka dukaanka si guul leh ayaa loo soo geliyey.');
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Sawirka lama soo gelin karin.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerName.trim() || !shopName.trim()) return;
    const payload = {
      ownerName: ownerName.trim(),
      shopName: shopName.trim(),
      phone: phone.trim(),
      city,
      address: address.trim() || `Suuqa Dhexe, ${city}`,
      verified: true,
      shopImageUrl: shopImageUrl.trim() || undefined,
    };

    if (editingId) {
      onUpdateSeller(editingId, payload);
      onNotify(`Xogta "${payload.shopName}" waa la cusboonaysiiyey.`);
    } else {
      onAddSeller(payload);
      onNotify(`Ganacsade "${payload.shopName}" waa la diiwaangeliyey.`);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Ganacsatada & Dukaamada</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Xogta iibka, komishanka laga jaray, iyo hadhaaga u diyaarka ah bixinta.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer self-start sm:self-center whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Ku dar Ganacsade</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Dukaanka & Mulkiilaha</th>
              <th className="py-3 px-4">Magaalada & Telefoonka</th>
              <th className="py-3 px-4 text-right">Iibka Guud</th>
              <th className="py-3 px-4 text-right">Komishan</th>
              <th className="py-3 px-4 text-right">La Bixiyey</th>
              <th className="py-3 px-4 text-right">Hadhaaga (Owed)</th>
              <th className="py-3 px-4 text-right">Wax ka beddel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {financials.map((sf) => (
              <tr key={sf.sellerId} className="hover:bg-slate-50">
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-3">
                    {sf.shopImageUrl ? (
                      <img
                        src={sf.shopImageUrl}
                        alt={sf.shopName}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                        <Store className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{sf.shopName}</div>
                      <div className="text-xs text-slate-500 truncate">{sf.ownerName}</div>
                    </div>
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <div className="text-slate-800">{sf.city}</div>
                  <div className="text-xs font-mono text-slate-500">{sf.phone}</div>
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                  {formatMoney(sf.completedSales)}
                  {sf.pendingEscrowSales > 0 && (
                    <div className="text-[11px] text-amber-700">
                      +{formatMoney(sf.pendingEscrowSales)} escrow
                    </div>
                  )}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600">
                  {formatMoney(sf.commissionDeducted)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                  {formatMoney(sf.totalPaidOut)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                  <span className={sf.netBalanceOwed > 0 ? 'text-emerald-700' : 'text-slate-400'}>
                    {formatMoney(sf.netBalanceOwed)}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => openEditModal(sf)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                    title="Wax ka beddel sawirka iyo xogta"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Beddel</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Paid History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-4 py-3.5 border-b border-slate-200">
          <h2 className="font-display font-bold text-base text-slate-900">Taariikhda Lacag-bixinta Ganacsatada</h2>
        </div>
        <table className="w-full text-left border-collapse min-w-[600px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-2.5 px-4">ID</th>
              <th className="py-2.5 px-4">Dukaanka</th>
              <th className="py-2.5 px-4">Qaabka</th>
              <th className="py-2.5 px-4">Tixraac</th>
              <th className="py-2.5 px-4">Taariikhda</th>
              <th className="py-2.5 px-4 text-right">Cadadka</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {payouts.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-mono text-xs text-slate-600">{p.id}</td>
                <td className="py-3 px-4 font-medium text-slate-900">{p.shopName}</td>
                <td className="py-3 px-4 text-slate-600">{p.method}</td>
                <td className="py-3 px-4 font-mono text-xs text-slate-500">{p.reference}</td>
                <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">{p.paidAt}</td>
                <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatMoney(p.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display font-bold text-lg text-slate-900">
                {editingId ? 'Wax ka beddel Ganacsadaha' : 'Ku dar Ganacsade Cusub'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Sawirka Dukaanka / Astaanta (Gallery-ga)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleGalleryFileChange}
                  className="sr-only"
                  aria-label="Ka dooro sawirka dukaanka gallery-ga"
                />
                <div className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70">
                  {shopImageUrl ? (
                    <img
                      src={shopImageUrl}
                      alt={shopName || 'Sawirka dukaanka'}
                      className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-300 shrink-0">
                      <Store className="w-6 h-6" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        {uploadingImage ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>{uploadingImage ? 'Waa la diyaarinayaa...' : 'Ka soo geli Gallery-ga'}</span>
                      </button>
                      {shopImageUrl && (
                        <button
                          type="button"
                          onClick={() => setShopImageUrl('')}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          Ka saar
                        </button>
                      )}
                    </div>
                    {uploadError && <p className="text-[11px] font-medium text-rose-600">{uploadError}</p>}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Magaca Dukaanka</label>
                <input
                  required
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Magaca Mulkiilaha</label>
                <input
                  required
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Telefoonka</label>
                  <input
                    required
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Magaalada</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value as City)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="Hargeisa">Hargeisa</option>
                    <option value="Borama">Borama</option>
                    <option value="Burco">Burco</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Goobta / Cinwaanka</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  placeholder="Tusaale: Suuqa Waaheen, Hargeisa"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Jooji
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  {editingId ? 'Kaydi Isbeddelka' : 'Diiwaangeli'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
