import React, { useState, useEffect } from 'react';
import { Plus, X, Phone, MessageCircle, Mail } from 'lucide-react';
import { Category, Product } from '../../types';
import { buildSupportLinks, DEFAULT_SUPPORT_EMAIL } from '../StatusUtils';

interface AdminCategoriesProps {
  categories: Category[];
  products: Product[];
  defaultCommissionRate: number;
  supportPhone: string;
  whatsappNumber: string;
  supportEmail?: string;
  returnShippingFee: number;
  onAddCategory: (cat: Omit<Category, 'id'>) => void;
  onUpdateCategory: (id: string, patch: Partial<Category>) => void;
  onUpdateSupportContacts: (payload: {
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
  onNotify: (msg: string) => void;
}

export const AdminCategories: React.FC<AdminCategoriesProps> = ({
  categories,
  products,
  defaultCommissionRate,
  supportPhone,
  whatsappNumber,
  supportEmail,
  returnShippingFee,
  onAddCategory,
  onUpdateCategory,
  onUpdateSupportContacts,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [description, setDescription] = useState('');
  const [commissionOverride, setCommissionOverride] = useState('');

  const [whatsappDraft, setWhatsappDraft] = useState(whatsappNumber);
  const [supportDraft, setSupportDraft] = useState(supportPhone);
  const [emailDraft, setEmailDraft] = useState(supportEmail || DEFAULT_SUPPORT_EMAIL);
  const [returnFeeDraft, setReturnFeeDraft] = useState(String(returnShippingFee));
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setWhatsappDraft(whatsappNumber);
    setSupportDraft(supportPhone);
    setEmailDraft(supportEmail || DEFAULT_SUPPORT_EMAIL);
    setReturnFeeDraft(String(returnShippingFee));
  }, [whatsappNumber, supportPhone, supportEmail, returnShippingFee]);

  const supportLinks = buildSupportLinks(supportPhone, whatsappNumber, supportEmail);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedFee = parseFloat(returnFeeDraft);
    if (Number.isNaN(parsedFee) || parsedFee < 0) {
      setSettingsFeedback({
        type: 'error',
        message: 'Khidmadda celinta alaabta waa inay noqotaa tiro sax ah (0 ama ka badan).',
      });
      return;
    }
    setSavingSettings(true);
    setSettingsFeedback(null);
    const res = await onUpdateSupportContacts({
      supportPhone: supportDraft,
      whatsappNumber: whatsappDraft,
      supportEmail: emailDraft,
      returnShippingFee: parsedFee,
    });
    setSavingSettings(false);
    if (!res.ok) {
      const errMsg = res.error ?? 'Kaydinta public.app_settings waa fashilantay.';
      setSettingsFeedback({ type: 'error', message: errMsg });
      return;
    }
    const msg = `Si guul leh ayaa loogu kaydiyey public.app_settings (${res.whatsappNumber} / ${res.supportPhone} / ${res.supportEmail ?? emailDraft} / Celin: $${(res.returnShippingFee ?? parsedFee).toFixed(2)}).`;
    setSettingsFeedback({ type: 'success', message: msg });
    onNotify(msg);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddCategory({
      name: name.trim(),
      shortName: shortName.trim() || name.trim(),
      description: description.trim() || 'Qayb alaab oo ka tirsan Hada Dalbo.',
      commissionOverride: commissionOverride.trim() ? parseFloat(commissionOverride) : undefined,
    });
    onNotify(`Qaybta "${name.trim()}" waa la abuuray.`);
    setName('');
    setShortName('');
    setDescription('');
    setCommissionOverride('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Qaybaha Alaabta</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Maamul qaybaha suuqa iyo boqolkiiba komishanka gaarka ah ee qayb kasta.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer self-start sm:self-center whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Ku dar Qayb</span>
        </button>
      </div>

      {/* Support & WhatsApp Settings (public.app_settings) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display font-bold text-base text-slate-900">
            Xidhiidhka Taageerada (Settings)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Wax ka beddel <span className="font-mono text-slate-700">whatsapp_number</span>,{' '}
            <span className="font-mono text-slate-700">support_phone</span>,{' '}
            <span className="font-mono text-slate-700">support_email</span>, iyo{' '}
            <span className="font-mono text-slate-700">return_shipping_fee</span> lagu kaydiyo{' '}
            <span className="font-mono text-slate-700">public.app_settings</span>.
          </p>
        </div>

        <form onSubmit={(e) => void handleSaveSettings(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              WhatsApp Number (whatsapp_number)
            </label>
            <input
              type="tel"
              required
              value={whatsappDraft}
              onChange={(e) => setWhatsappDraft(e.target.value)}
              placeholder="+252634617742"
              className="w-full px-3.5 py-2 font-mono text-sm font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Support Phone (support_phone)
            </label>
            <input
              type="tel"
              required
              value={supportDraft}
              onChange={(e) => setSupportDraft(e.target.value)}
              placeholder="+252634617742"
              className="w-full px-3.5 py-2 font-mono text-sm font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Support Email (support_email)
            </label>
            <input
              type="email"
              required
              value={emailDraft}
              onChange={(e) => setEmailDraft(e.target.value)}
              placeholder="taageero@hadadalbo.so"
              className="w-full px-3.5 py-2 font-mono text-sm font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Khidmadda Celinta (return_shipping_fee $)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              required
              value={returnFeeDraft}
              onChange={(e) => setReturnFeeDraft(e.target.value)}
              placeholder="2.00"
              className="w-full px-3.5 py-2 font-mono text-sm font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 tabular-nums"
            />
          </div>
          <div className="sm:col-span-12 flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {savingSettings ? 'Kaydinaya...' : 'Kaydi Settings'}
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <a
            href={supportLinks.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline font-mono"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp: {supportLinks.displayWhatsappNumber}</span>
          </a>
          <a
            href={supportLinks.telHref}
            className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline font-mono"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Telefoon: {supportLinks.displaySupportPhone}</span>
          </a>
          <a
            href={supportLinks.mailtoHref}
            className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline font-mono"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email: {supportLinks.displaySupportEmail}</span>
          </a>
        </div>

        {settingsFeedback && (
          <div
            role={settingsFeedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-lg border px-3.5 py-2.5 text-xs break-words ${
              settingsFeedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800 font-mono'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 font-medium'
            }`}
          >
            {settingsFeedback.message}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => {
          const count = products.filter((p) => p.categoryId === cat.id).length;
          return (
            <div key={cat.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display font-bold text-base text-slate-900">{cat.name}</h2>
                  <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                    {count} alaab
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{cat.description}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500">Komishanka</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    placeholder={`${defaultCommissionRate}`}
                    value={cat.commissionOverride ?? ''}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      onUpdateCategory(cat.id, {
                        commissionOverride: val === '' ? undefined : parseFloat(val),
                      });
                    }}
                    className="w-16 px-2 py-1 text-right font-mono text-xs font-semibold border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-600 tabular-nums"
                  />
                  <span className="text-xs text-slate-500">%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display font-bold text-lg text-slate-900">Ku dar Qayb Cusub</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Magaca Qaybta</label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Magac Gaaban</label>
                  <input
                    type="text"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Komishan (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    placeholder={String(defaultCommissionRate)}
                    value={commissionOverride}
                    onChange={(e) => setCommissionOverride(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Sharaxaad</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                  Abuur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
