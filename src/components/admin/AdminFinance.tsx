import React, { useState, useEffect } from 'react';
import { CheckCircle2, Phone, MessageCircle, Mail } from 'lucide-react';
import { Category, Order, PayoutRecord } from '../../types';
import { SellerFinancials } from '../../hooks/useMarketplaceStore';
import {
  formatMoney,
  PAYOUT_STATUS_SOMALI,
  buildSupportLinks,
  DEFAULT_SUPPORT_EMAIL,
} from '../StatusUtils';

interface AdminFinanceProps {
  defaultCommissionRate: number;
  supportPhone: string;
  whatsappNumber: string;
  supportEmail?: string;
  returnShippingFee: number;
  categories: Category[];
  orders: Order[];
  sellerFinancials: SellerFinancials[];
  payouts: PayoutRecord[];
  onUpdateDefaultRate: (rate: number) => void;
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
  onUpdateCategoryCommission: (categoryId: string, override?: number) => void;
  onMarkSellerPaid: (sellerId: string, amount: number, orderIds: string[], method?: string) => void;
  onNotify: (msg: string) => void;
}

export const AdminFinance: React.FC<AdminFinanceProps> = ({
  defaultCommissionRate,
  supportPhone,
  whatsappNumber,
  supportEmail,
  returnShippingFee,
  categories,
  orders,
  sellerFinancials,
  payouts,
  onUpdateDefaultRate,
  onUpdateSupportContacts,
  onUpdateCategoryCommission,
  onMarkSellerPaid,
  onNotify,
}) => {
  const [rateDraft, setRateDraft] = useState(String(defaultCommissionRate));
  const [whatsappDraft, setWhatsappDraft] = useState(whatsappNumber);
  const [supportPhoneDraft, setSupportPhoneDraft] = useState(supportPhone);
  const [emailDraft, setEmailDraft] = useState(supportEmail || DEFAULT_SUPPORT_EMAIL);
  const [returnFeeDraft, setReturnFeeDraft] = useState(String(returnShippingFee));
  const [savingSupport, setSavingSupport] = useState(false);
  const [supportFeedback, setSupportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [payoutMethod, setPayoutMethod] = useState<'Zaad Transfer' | 'eDahab Transfer'>('Zaad Transfer');

  useEffect(() => {
    setSupportPhoneDraft(supportPhone);
    setWhatsappDraft(whatsappNumber);
    setEmailDraft(supportEmail || DEFAULT_SUPPORT_EMAIL);
    setReturnFeeDraft(String(returnShippingFee));
  }, [supportPhone, whatsappNumber, supportEmail, returnShippingFee]);

  const handleSaveDefaultRate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(rateDraft);
    if (Number.isNaN(parsed)) return;
    onUpdateDefaultRate(parsed);
    onNotify(`Komishanka guud waxaa loo beddelay ${Math.max(0, Math.min(50, parsed))}%.`);
  };

  const handleSaveSupportContacts = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedFee = parseFloat(returnFeeDraft);
    if (Number.isNaN(parsedFee) || parsedFee < 0) {
      setSupportFeedback({
        type: 'error',
        message: 'Khidmadda celinta alaabta waa inay noqotaa tiro sax ah (0 ama ka badan).',
      });
      return;
    }
    setSavingSupport(true);
    setSupportFeedback(null);
    const res = await onUpdateSupportContacts({
      supportPhone: supportPhoneDraft,
      whatsappNumber: whatsappDraft,
      supportEmail: emailDraft,
      returnShippingFee: parsedFee,
    });
    setSavingSupport(false);
    if (!res.ok) {
      setSupportFeedback({
        type: 'error',
        message: res.error ?? 'Kaydinta public.app_settings waa fashilantay.',
      });
      return;
    }
    const msg = `Si guul leh ayaa loogu kaydiyey public.app_settings (${res.whatsappNumber} / ${res.supportPhone} / ${res.supportEmail ?? emailDraft} / Celin: $${(res.returnShippingFee ?? parsedFee).toFixed(2)}).`;
    setSupportFeedback({ type: 'success', message: msg });
    onNotify(msg);
  };

  const supportLinks = buildSupportLinks(supportPhone, whatsappNumber, supportEmail);

  // Sale-by-sale breakdown rows
  const ledgerRows = orders.flatMap((ord) =>
    ord.items.map((item, idx) => ({
      key: `${ord.id}-${idx}`,
      orderId: ord.id,
      orderStatus: ord.status,
      escrowStatus: ord.escrowStatus,
      payoutStatus: ord.payoutStatus,
      productName: item.productName,
      shopName: item.shopName,
      saleAmount: item.lineTotal,
      commissionRate: ord.status === 'Cancelled' ? 0 : item.commissionRate,
      commissionAmount: ord.status === 'Cancelled' ? 0 : item.commissionAmount,
      sellerNet: ord.status === 'Cancelled' ? 0 : item.sellerNet,
    }))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Maaliyadda & Komishanka</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Xisaabinta tooska ah ee komishanka Hada Dalbo, lacagaha Escrow, iyo bixinta hadhaaga ganacsatada.
        </p>
      </div>

      {/* Commission Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="font-display font-bold text-base text-slate-900">
            Heerka Komishanka Guud
          </h2>
          <form onSubmit={handleSaveDefaultRate} className="flex items-end gap-3">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Boqolkiiba (%)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="50"
                value={rateDraft}
                onChange={(e) => setRateDraft(e.target.value)}
                className="w-full px-3.5 py-2 font-mono text-base font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
            >
              Cusboonaysii
            </button>
          </form>
          <p className="text-xs text-slate-500 leading-relaxed">
            Tusaale: Iibka <strong className="font-mono">$100</strong> ×{' '}
            <strong className="font-mono">{defaultCommissionRate}%</strong> → Komishanka Hada Dalbo{' '}
            <strong className="font-mono text-emerald-700">
              {formatMoney((100 * defaultCommissionRate) / 100)}
            </strong>{' '}
            → Ganacsadaha{' '}
            <strong className="font-mono text-slate-900">
              {formatMoney(100 - (100 * defaultCommissionRate) / 100)}
            </strong>.
          </p>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="font-display font-bold text-base text-slate-900">
            Komishanka Qaybaha Qaar (Per-Category Override)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-56 overflow-y-auto pr-1">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-2 border border-slate-200 rounded-lg px-3 py-2"
              >
                <span className="text-xs font-medium text-slate-800 truncate">{cat.shortName}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    value={cat.commissionOverride ?? ''}
                    placeholder={String(defaultCommissionRate)}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      onUpdateCategoryCommission(cat.id, val === '' ? undefined : parseFloat(val));
                    }}
                    className="w-16 px-2 py-1 text-right font-mono text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-600 tabular-nums"
                  />
                  <span className="text-xs text-slate-500">%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Support Contact Settings (Caawinaad & Taageero) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display font-bold text-base text-slate-900">
            Lambarka Taageerada (WhatsApp & Telefoon)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Lambarradan waxaa toos loogu isticmaalaa badhamada "WhatsApp" iyo "Wac Xarunta" ee bogga Caawinaad & Taageero.
          </p>
        </div>
        <form onSubmit={(e) => void handleSaveSupportContacts(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lambarka WhatsApp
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
              Lambarka Telefoonka
            </label>
            <input
              type="tel"
              required
              value={supportPhoneDraft}
              onChange={(e) => setSupportPhoneDraft(e.target.value)}
              placeholder="+252634617742"
              className="w-full px-3.5 py-2 font-mono text-sm font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Iimaylka Taageerada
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
              disabled={savingSupport}
              className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {savingSupport ? 'Kaydinaya...' : 'Kaydi'}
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
        {supportFeedback && (
          <div
            role={supportFeedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-lg border px-3.5 py-2.5 text-xs break-words ${
              supportFeedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800 font-mono'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 font-medium'
            }`}
          >
            {supportFeedback.message}
          </div>
        )}
      </div>

      {/* Seller Payout Queue */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-4 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display font-bold text-base text-slate-900">
            Lacagaha Ganacsatada (Mark Paid / Bixiyey)
          </h2>
          <select
            value={payoutMethod}
            onChange={(e) => setPayoutMethod(e.target.value as 'Zaad Transfer' | 'eDahab Transfer')}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg"
          >
            <option value="Zaad Transfer">Zaad Transfer</option>
            <option value="eDahab Transfer">eDahab Transfer</option>
          </select>
        </div>
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Ganacsadaha</th>
              <th className="py-3 px-4 text-right">Iibka Dhammaystiran</th>
              <th className="py-3 px-4 text-right">Komishan</th>
              <th className="py-3 px-4 text-right">Hadhaaga la siinayo</th>
              <th className="py-3 px-4 text-right">Tallaabo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {sellerFinancials.map((sf) => (
              <tr key={sf.sellerId} className="hover:bg-slate-50">
                <td className="py-3 px-4">
                  <div className="font-semibold text-slate-900">{sf.shopName}</div>
                  <div className="text-xs text-slate-500">{sf.ownerName} · {sf.city}</div>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                  {formatMoney(sf.completedSales)}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                  {formatMoney(sf.commissionDeducted)}
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                  {formatMoney(sf.netBalanceOwed)}
                </td>
                <td className="py-3 px-4 text-right">
                  {sf.netBalanceOwed > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        onMarkSellerPaid(
                          sf.sellerId,
                          sf.netBalanceOwed,
                          sf.unpaidCompletedOrderIds,
                          payoutMethod
                        );
                        onNotify(`${sf.shopName} waxaa loo bixiyey ${formatMoney(sf.netBalanceOwed)} (${payoutMethod}).`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Bixiyey</span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400 font-medium">Waxba kuma laha</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Sale-by-Sale Commission Breakdown Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-4 py-3.5 border-b border-slate-200">
          <h2 className="font-display font-bold text-base text-slate-900">
            Faahfaahinta Iibka & Komishanka (Ledger)
          </h2>
        </div>
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Dalabka</th>
              <th className="py-3 px-4">Alaabta & Dukaanka</th>
              <th className="py-3 px-4 text-right">Qiimaha Iibka</th>
              <th className="py-3 px-4 text-right">Komishan %</th>
              <th className="py-3 px-4 text-right">Hada Dalbo</th>
              <th className="py-3 px-4 text-right">Saafiga Dukaanka</th>
              <th className="py-3 px-4">Xaaladda Bixinta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {ledgerRows.map((row) => (
              <tr key={row.key} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800">{row.orderId}</td>
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-900">{row.productName}</div>
                  <div className="text-xs text-slate-500">{row.shopName}</div>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                  {formatMoney(row.saleAmount)}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                  {row.commissionRate}%
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                  {formatMoney(row.commissionAmount)}
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                  {formatMoney(row.sellerNet)}
                </td>
                <td className="py-3 px-4 text-xs font-medium text-slate-700">
                  {PAYOUT_STATUS_SOMALI[row.payoutStatus]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Payout History summary count */}
      <div className="text-xs text-slate-500">
        Wadarta bixinta la diiwaangeliyey: <strong className="font-mono text-slate-800">{payouts.length}</strong> risiidh.
      </div>
    </div>
  );
};
