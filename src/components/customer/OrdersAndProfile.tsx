import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Phone,
  Truck,
  Check,
  MessageCircle,
  Mail,
  User as UserIcon,
  ShieldCheck,
  LogOut,
  RefreshCw,
  AlertCircle,
  Loader2,
  Pencil,
  X,
  RotateCcw,
  AlertTriangle,
  ImagePlus,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { Order, Driver, CustomerProfile, RefundRequest } from '../../types';
import {
  RefundActionResult,
  uploadRefundEvidenceImage,
} from '../../lib/supabaseRefunds';
import {
  ORDER_STEPS,
  ORDER_STATUS_SOMALI,
  ESCROW_STATUS_SOMALI,
  REFUND_STATUS_SOMALI,
  formatMoney,
  formatDateShort,
  getStatusTextColor,
  getRefundStatusTextColor,
  buildSupportLinks,
} from '../StatusUtils';

const REFUND_REASONS = [
  'Alaab khaldan',
  'Wuu daahay',
  'Ma aan helin',
  'Tayada oo liidata',
  'Sabab kale',
];

interface OrdersViewProps {
  orders: Order[];
  refundRequests?: RefundRequest[];
  drivers: Driver[];
  returnShippingFee: number;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onRefreshRefunds?: () => Promise<void>;
  onRefreshAppSettings?: () => Promise<void>;
  onRequestRefund?: (payload: {
    orderId: string;
    reason: string;
    details: string;
    policyAccepted: boolean;
    evidenceUrl?: string;
  }) => Promise<RefundActionResult>;
  onNotify?: (msg: string) => void;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  refundRequests = [],
  drivers,
  returnShippingFee,
  isLoading,
  error,
  onRefresh,
  onRefreshRefunds,
  onRefreshAppSettings,
  onRequestRefund,
  onNotify,
}) => {
  const [tab, setTab] = useState<'active' | 'completed' | 'cancelled'>('active');
  const [refundOrder, setRefundOrder] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState(REFUND_REASONS[0]);
  const [refundDetails, setRefundDetails] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidencePreviewUrl, setEvidencePreviewUrl] = useState<string | null>(null);
  const [uploadedEvidenceUrl, setUploadedEvidenceUrl] = useState<string | null>(null);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [submittingRefund, setSubmittingRefund] = useState(false);
  const [uploadStage, setUploadStage] = useState<'idle' | 'uploading' | 'submitting'>('idle');
  const [refundError, setRefundError] = useState<string | null>(null);

  useEffect(() => {
    if (onRefreshAppSettings) {
      void onRefreshAppSettings();
    }
    if (onRefreshRefunds) {
      void onRefreshRefunds();
    }
  }, [onRefreshAppSettings, onRefreshRefunds]);

  useEffect(() => {
    return () => {
      if (evidencePreviewUrl) {
        URL.revokeObjectURL(evidencePreviewUrl);
      }
    };
  }, [evidencePreviewUrl]);

  useEffect(() => {
    if (!refundOrder) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submittingRefund) setRefundOrder(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [refundOrder, submittingRefund]);

  const clearSelectedEvidence = () => {
    if (evidencePreviewUrl) {
      URL.revokeObjectURL(evidencePreviewUrl);
    }
    setEvidenceFile(null);
    setEvidencePreviewUrl(null);
    setUploadedEvidenceUrl(null);
  };

  const handleSelectEvidenceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setRefundError('Fadlan dooro fayl sawir ah (JPEG, PNG, WEBP, iwm).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setRefundError('Cabbirka sawirku waa weyn yahay. Fadlan dooro sawir ka yar 10 MB.');
      return;
    }
    setRefundError(null);
    if (evidencePreviewUrl) {
      URL.revokeObjectURL(evidencePreviewUrl);
    }
    setEvidenceFile(file);
    setUploadedEvidenceUrl(null);
    setEvidencePreviewUrl(URL.createObjectURL(file));
  };

  const handleOpenRefund = (order: Order) => {
    clearSelectedEvidence();
    setRefundOrder(order);
    setRefundReason(REFUND_REASONS[0]);
    setRefundDetails('');
    setPolicyAccepted(false);
    setUploadStage('idle');
    setRefundError(null);
    if (onRefreshAppSettings) {
      void onRefreshAppSettings();
    }
  };

  const handleCloseRefund = () => {
    if (submittingRefund) return;
    clearSelectedEvidence();
    setRefundOrder(null);
    setUploadStage('idle');
    setRefundError(null);
  };

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrder || !onRequestRefund) return;
    if (!refundReason.trim()) {
      setRefundError('Fadlan dooro sababta aad refund-ka u codsanayso.');
      return;
    }
    if (!policyAccepted) {
      setRefundError(
        'Fadlan calaamadee oo oggolow shuruudda celinta iyo jarista khidmadda haddii aysan jirin cillad cad.'
      );
      return;
    }
    setSubmittingRefund(true);
    setRefundError(null);

    let finalEvidenceUrl = uploadedEvidenceUrl ?? undefined;
    if (evidenceFile && !finalEvidenceUrl) {
      setUploadStage('uploading');
      const uploadRes = await uploadRefundEvidenceImage(evidenceFile);
      if (!uploadRes.ok || !uploadRes.publicUrl) {
        setSubmittingRefund(false);
        setUploadStage('idle');
        setRefundError(uploadRes.error ?? 'Sawirka laguma gelin karin Supabase Storage.');
        return;
      }
      finalEvidenceUrl = uploadRes.publicUrl;
      setUploadedEvidenceUrl(uploadRes.publicUrl);
    }

    setUploadStage('submitting');
    const res = await onRequestRefund({
      orderId: refundOrder.id,
      reason: refundReason,
      details: refundDetails,
      policyAccepted: true,
      evidenceUrl: finalEvidenceUrl,
    });
    setSubmittingRefund(false);
    setUploadStage('idle');
    if (!res.ok) {
      setRefundError(res.error ?? 'Dirista codsiga refund waa fashilantay.');
      return;
    }
    const id = refundOrder.id;
    clearSelectedEvidence();
    setRefundOrder(null);
    setRefundDetails('');
    setPolicyAccepted(false);
    onNotify?.(`Codsiga refund ee dalabka #${id} si guul leh ayaa loo diray.`);
  };

  const filtered = orders.filter((ord) => {
    if (tab === 'completed') return ord.status === 'Completed';
    if (tab === 'cancelled') return ord.status === 'Cancelled';
    return ord.status !== 'Completed' && ord.status !== 'Cancelled';
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl font-bold text-slate-900">Dalabyadayda</h1>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              void onRefresh();
              if (onRefreshRefunds) void onRefreshRefunds();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Dib u soo akhri</span>
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(
            [
              { id: 'active', label: 'Socda' },
              { id: 'completed', label: 'Dhammaystay' },
              { id: 'cancelled', label: 'La Joojiyey' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-3 text-xs text-rose-900"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed break-words">{error}</p>
        </div>
      )}

      {isLoading && orders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 flex items-center justify-center gap-2.5 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          <span>Waa la soo akhrinayaa dalabyadaada...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="font-display font-semibold text-slate-900">Dalab kuma jiro qaybtan</p>
          <p className="text-sm text-slate-500 mt-1">
            Markaad dalab samayso ama xaaladdu isbeddesho, halkan ayaad ka arki doontaa.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((order) => {
            const driver = drivers.find((d) => d.id === order.driverId);
            const activeStepIndex = ORDER_STEPS.indexOf(order.status);

            return (
              <article
                key={order.id}
                className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-mono font-semibold text-base text-slate-900 tabular-nums">
                        {order.id}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${getStatusTextColor(
                          order.status
                        )}`}
                      >
                        {ORDER_STATUS_SOMALI[order.status]}
                      </span>
                      {order.refundStatus && order.refundStatus !== 'None' && (
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${getRefundStatusTextColor(
                            order.refundStatus
                          )}`}
                        >
                          {REFUND_STATUS_SOMALI[order.refundStatus]}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {formatDateShort(order.createdAt)} · {order.city} · {order.paymentMethod}
                      {order.mobileProvider ? ` (${order.mobileProvider})` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {formatMoney(order.totalAmount)}
                    </div>
                    <div className="text-xs text-slate-500">
                      Escrow: {ESCROW_STATUS_SOMALI[order.escrowStatus]}
                    </div>
                  </div>
                </div>

                {/* Items */}
                <div className="divide-y divide-slate-100 text-sm">
                  {order.items.map((item, idx) => (
                    <div key={`${order.id}-${idx}`} className="py-2 flex justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-medium text-slate-900">{item.productName}</span>
                        <span className="text-slate-500">
                          {' '}
                          × {item.quantity} · {item.shopName}
                        </span>
                      </div>
                      <span className="font-mono text-slate-900 tabular-nums shrink-0">
                        {formatMoney(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* 8-Step Visual Progress Bar */}
                {order.status !== 'Cancelled' && (
                  <div className="pt-2">
                    <div className="overflow-x-auto pb-2 no-scrollbar">
                      <div className="min-w-[680px] flex items-center justify-between relative">
                        <div className="absolute left-4 right-4 top-3.5 h-0.5 bg-slate-200 z-0" />
                        <div
                          className="absolute left-4 top-3.5 h-0.5 bg-emerald-600 z-0 transition-all duration-300"
                          style={{
                            width:
                              activeStepIndex >= 0
                                ? `calc(${(activeStepIndex / (ORDER_STEPS.length - 1)) * 100}% - 16px)`
                                : '0%',
                          }}
                        />
                        {ORDER_STEPS.map((step, idx) => {
                          const done = activeStepIndex > idx;
                          const current = activeStepIndex === idx;
                          return (
                            <div key={step} className="relative z-10 flex flex-col items-center w-20 text-center">
                              <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold border transition-colors ${
                                  done
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : current
                                    ? 'bg-white border-emerald-600 border-2 text-emerald-700'
                                    : 'bg-white border-slate-300 text-slate-400'
                                }`}
                              >
                                {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                              </div>
                              <span
                                className={`mt-1.5 text-[11px] leading-tight ${
                                  current
                                    ? 'font-semibold text-emerald-700'
                                    : done
                                    ? 'text-slate-700'
                                    : 'text-slate-400'
                                }`}
                              >
                                {ORDER_STATUS_SOMALI[step]}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Simulated Route Map Card when On the way */}
                {order.status === 'On the way' && (
                  <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                    <div className="md:col-span-7">
                      <div className="text-xs font-semibold text-teal-800 mb-2 flex items-center gap-1.5">
                        <Truck className="w-4 h-4" />
                        <span>La Soco Dalabka (Track Order) — {order.city}</span>
                      </div>
                      <div className="relative h-36 rounded-lg overflow-hidden bg-slate-100 border border-teal-200">
                        {/* Stylized simulated street map SVG */}
                        <svg viewBox="0 0 420 140" className="w-full h-full">
                          <rect width="420" height="140" fill="#ecfdf5" />
                          <path d="M0 35 H420 M0 82 H420 M0 118 H420" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="4 4" />
                          <path d="M68 0 V140 M175 0 V140 M290 0 V140 M365 0 V140" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="4 4" />
                          <path
                            d="M 50 105 C 120 98, 145 48, 225 56 C 295 62, 320 40, 368 42"
                            fill="none"
                            stroke="#059669"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                          />
                          <circle cx="50" cy="105" r="7" fill="#0f172a" />
                          <circle cx="225" cy="56" r="9" fill="#059669" />
                          <circle cx="225" cy="56" r="4" fill="#ffffff" />
                          <circle cx="368" cy="42" r="7" fill="#d97706" />
                          <text x="50" y="126" textAnchor="middle" fill="#0f172a" fontSize="9" fontFamily="Plus Jakarta Sans" fontWeight="600">
                            Dukaanka
                          </text>
                          <text x="225" y="39" textAnchor="middle" fill="#065f46" fontSize="9" fontFamily="Plus Jakarta Sans" fontWeight="700">
                            Darawalka (15 daq)
                          </text>
                          <text x="368" y="25" textAnchor="middle" fill="#92400e" fontSize="9" fontFamily="Plus Jakarta Sans" fontWeight="600">
                            Gurigaaga
                          </text>
                        </svg>
                      </div>
                    </div>

                    <div className="md:col-span-5 space-y-2.5">
                      <p className="text-xs font-medium text-slate-500">Darawalka loo xilsaaray</p>
                      <p className="font-display font-bold text-base text-slate-900">
                        {driver?.name ?? 'Darawal Hada Dalbo'}
                      </p>
                      <p className="text-xs text-slate-600">{driver?.vehicle ?? 'Gaarsiinta Magaalada'}</p>
                      <div className="pt-1 flex items-center gap-2 text-sm font-mono font-medium text-emerald-700">
                        <Phone className="w-4 h-4" />
                        <span>{driver?.phone ?? '+252 63 400 1122'}</span>
                      </div>
                      <p className="text-xs text-slate-500 flex items-start gap-1.5 pt-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                        <span>{order.deliveryAddress}</span>
                      </p>
                    </div>
                  </div>
                )}
                {/* Refund Decision & Fee Breakdown Card */}
                {(() => {
                  const matchedRefund = refundRequests.find(
                    (req) =>
                      req.orderId === order.id ||
                      (order.orderCode && req.orderId === order.orderCode) ||
                      (req.orderCode && req.orderCode === order.id) ||
                      (order.orderCode && req.orderCode && req.orderCode === order.orderCode)
                  );
                  const effectiveStatus: RefundRequest['status'] | null = matchedRefund
                    ? matchedRefund.status
                    : order.refundStatus === 'Refunded'
                    ? 'Refunded'
                    : order.refundStatus === 'Rejected'
                    ? 'Rejected'
                    : order.refundStatus === 'Requested'
                    ? 'Pending'
                    : null;

                  if (!effectiveStatus) return null;

                  const isApproved = effectiveStatus === 'Refunded';
                  const isRejected = effectiveStatus === 'Rejected';
                  const fee = matchedRefund?.returnFeeDeducted ?? 0;
                  const netRefund =
                    matchedRefund?.netRefundAmount !== undefined
                      ? matchedRefund.netRefundAmount
                      : Math.max(0, Number((order.totalAmount - fee).toFixed(2)));
                  const cardTone = isApproved
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : isRejected
                    ? 'border-rose-200 bg-rose-50/70'
                    : 'border-amber-200 bg-amber-50/70';
                  const headingTone = isApproved
                    ? 'text-emerald-900'
                    : isRejected
                    ? 'text-rose-900'
                    : 'text-amber-900';
                  const labelText = isApproved
                    ? 'La Ansixiyay & Waa La Celiyay'
                    : isRejected
                    ? 'La Diiday'
                    : 'Sugaya Hubin';

                  return (
                    <div className={`rounded-xl border p-4 space-y-3 ${cardTone}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className={`inline-flex items-center gap-2 text-sm font-bold ${headingTone}`}>
                          {isApproved ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : isRejected ? (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          ) : (
                            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                          )}
                          <span>Xaaladda Refund: {labelText}</span>
                        </div>
                        {matchedRefund?.createdAt && (
                          <span className="text-[11px] text-slate-600">
                            {formatDateShort(matchedRefund.createdAt)}
                          </span>
                        )}
                      </div>

                      {(matchedRefund?.reason || order.refundReason) && (
                        <p className="text-xs text-slate-700">
                          <strong className="text-slate-900">Sababta:</strong>{' '}
                          {matchedRefund?.reason ?? order.refundReason}
                        </p>
                      )}

                      {matchedRefund?.adminNote && (
                        <div className="rounded-lg bg-white/80 border border-slate-200/80 px-3 py-2 text-xs text-slate-800 leading-relaxed">
                          <strong className="text-slate-900">Qoraalka Maamulka:</strong>{' '}
                          {matchedRefund.adminNote}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs pt-1">
                        <div className="rounded-lg bg-white/80 border border-slate-200/80 px-3 py-2">
                          <div className="text-slate-500">Wadarta Dalabka</div>
                          <div className="font-mono font-semibold text-sm text-slate-900 tabular-nums">
                            ${order.totalAmount.toFixed(2)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-white/80 border border-slate-200/80 px-3 py-2">
                          <div className="text-slate-500">Khidmadda Celinta</div>
                          <div
                            className={`font-mono font-semibold text-sm tabular-nums ${
                              fee > 0 ? 'text-rose-700' : 'text-slate-700'
                            }`}
                          >
                            {effectiveStatus === 'Pending' && matchedRefund?.returnFeeDeducted === undefined
                              ? '—'
                              : `-$${fee.toFixed(2)}`}
                          </div>
                        </div>
                        <div className="rounded-lg bg-white/80 border border-slate-200/80 px-3 py-2">
                          <div className="text-slate-500">Lacagta Saafiga (Net Refund)</div>
                          <div
                            className={`font-mono font-bold text-sm tabular-nums ${
                              isApproved
                                ? 'text-emerald-700'
                                : isRejected
                                ? 'text-rose-700'
                                : 'text-slate-800'
                            }`}
                          >
                            {isRejected
                              ? '$0.00'
                              : effectiveStatus === 'Pending' && matchedRefund?.netRefundAmount === undefined
                              ? 'Sugaya go\'aan'
                              : `$${netRefund.toFixed(2)}`}
                          </div>
                        </div>
                      </div>

                      {matchedRefund?.evidenceUrl && /^https?:\/\//i.test(matchedRefund.evidenceUrl) && (
                        <a
                          href={matchedRefund.evidenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline w-fit"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>Eeg sawirka caddaynta</span>
                        </a>
                      )}
                    </div>
                  );
                })()}

                {/* Refund Request CTA (only when status is NOT Cancelled and refund_status === 'None') */}
                {onRequestRefund &&
                  order.status !== 'Cancelled' &&
                  (order.refundStatus ?? 'None') === 'None' && (
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => handleOpenRefund(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 text-rose-700 bg-rose-50/60 hover:bg-rose-50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Codso Refund</span>
                      </button>
                    </div>
                  )}
              </article>
            );
          })}
        </div>
      )}

      {/* Refund Request Modal */}
      {refundOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={handleCloseRefund}
          role="dialog"
          aria-modal="true"
          aria-labelledby="refund-modal-title"
        >
          <div
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div>
                <h2
                  id="refund-modal-title"
                  className="font-display font-bold text-lg text-slate-900"
                >
                  Codso Refund — #{refundOrder.id}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Lacagta dalabka:{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    {formatMoney(refundOrder.totalAmount)}
                  </span>{' '}
                  · Xaaladda:{' '}
                  <span className="font-semibold text-slate-700">
                    {ORDER_STATUS_SOMALI[refundOrder.status]}
                  </span>
                </p>
              </div>
              <button
                type="button"
                disabled={submittingRefund}
                onClick={handleCloseRefund}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Xidh"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {refundOrder.status !== 'Pending' && (
              <div
                role="alert"
                className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-950 leading-relaxed"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p>
                  Digniin: Alaabtu mar hore ayay ka baxday magaalada. Haddii aadan soo raacin sabab cad iyo caddayn (sida sawir) oo muujinaysa cillad alaabta ka timid, waxaa lacagtaada laga jari doonaa khidmadda celinta alaabta (
                  <strong className="font-mono">${returnShippingFee.toFixed(2)}</strong>).
                </p>
              </div>
            )}

            {refundError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 font-mono break-words"
              >
                {refundError}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmitRefund(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Sababta Refund-ka <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {REFUND_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Soo geli Sawirka Caddaynta (ikhtiyaari)
                </label>

                {evidencePreviewUrl && evidenceFile ? (
                  <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <img
                      src={evidencePreviewUrl}
                      alt="Hordhaca sawirka caddaynta"
                      className="w-16 h-16 rounded-md object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {evidenceFile.name}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {(evidenceFile.size / 1024).toFixed(0)} KB
                      </p>
                      {uploadStage === 'uploading' && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>Sawirka waa la gelinayaa...</span>
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={submittingRefund}
                      onClick={clearSelectedEvidence}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer shrink-0"
                      aria-label="Ka saar sawirka"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-50 hover:border-emerald-400 p-3.5 cursor-pointer transition-colors">
                    <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <ImagePlus className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800">
                        Dooro sawirka caddaynta
                      </div>
                      <div className="text-[11px] text-slate-500">
                        PNG, JPG ama WEBP (ugu badnaan 10 MB)
                      </div>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={submittingRefund}
                      onChange={handleSelectEvidenceFile}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Faahfaahin dheeraad ah (ikhtiyaari)
                </label>
                <textarea
                  rows={3}
                  value={refundDetails}
                  onChange={(e) => setRefundDetails(e.target.value)}
                  placeholder="Sharax cilladda ama waxa dhacay..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  required
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-emerald-600 rounded shrink-0 cursor-pointer"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  Waan akhriyay waana oggolahay shuruudda celinta iyo jarista khidmadda haddii aysan jirin cillad cad.
                </span>
              </label>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submittingRefund}
                  onClick={handleCloseRefund}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Jooji
                </button>
                <button
                  type="submit"
                  disabled={submittingRefund || !policyAccepted}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submittingRefund && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {uploadStage === 'uploading'
                      ? 'Sawirka waa la gelinayaa...'
                      : submittingRefund
                      ? 'Diraya...'
                      : 'Dir Codsiga Refund'}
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

interface ProfileViewProps {
  profile: CustomerProfile;
  ordersCount: number;
  supportPhone?: string;
  whatsappNumber?: string;
  supportEmail?: string;
  returnShippingFee?: number;
  isLoadingSupportSettings?: boolean;
  supportSettingsError?: string | null;
  onRefreshSupportSettings?: () => Promise<void>;
  isAdmin?: boolean;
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
  onUpdateProfile: (patch: Partial<CustomerProfile>) => void;
  authEmail?: string | null;
  onSignOut: () => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  ordersCount,
  supportPhone,
  whatsappNumber,
  supportEmail,
  returnShippingFee = 2,
  isLoadingSupportSettings = false,
  supportSettingsError = null,
  onRefreshSupportSettings,
  isAdmin = false,
  onUpdateSupportContacts,
  onUpdateProfile,
  authEmail,
  onSignOut,
}) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const supportLinks = buildSupportLinks(supportPhone, whatsappNumber, supportEmail);

  const [editingSupport, setEditingSupport] = useState(false);
  const [escrowModalOpen, setEscrowModalOpen] = useState(false);
  const [whatsappDraft, setWhatsappDraft] = useState(supportLinks.displayWhatsappNumber);
  const [supportDraft, setSupportDraft] = useState(supportLinks.displaySupportPhone);
  const [emailDraft, setEmailDraft] = useState(supportLinks.displaySupportEmail);
  const [returnFeeDraft, setReturnFeeDraft] = useState(String(returnShippingFee));
  const [savingSupport, setSavingSupport] = useState(false);
  const [supportFeedback, setSupportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (onRefreshSupportSettings) {
      void onRefreshSupportSettings();
    }
  }, [onRefreshSupportSettings]);

  useEffect(() => {
    if (!escrowModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEscrowModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [escrowModalOpen]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({ name: name.trim() || profile.name, phone: phone.trim() || profile.phone });
    setEditing(false);
  };

  const handleToggleSupportEdit = () => {
    if (!editingSupport) {
      setWhatsappDraft(supportLinks.displayWhatsappNumber);
      setSupportDraft(supportLinks.displaySupportPhone);
      setEmailDraft(supportLinks.displaySupportEmail);
      setReturnFeeDraft(String(returnShippingFee));
      setSupportFeedback(null);
    }
    setEditingSupport((v) => !v);
  };

  const handleSaveSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSupportContacts) return;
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
      supportPhone: supportDraft,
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
    setSupportFeedback({
      type: 'success',
      message: `Si guul leh ayaa loogu kaydiyey public.app_settings (${res.whatsappNumber} / ${res.supportPhone} / ${res.supportEmail ?? emailDraft} / Celin: $${(res.returnShippingFee ?? parsedFee).toFixed(2)}).`,
    });
    setEditingSupport(false);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <h1 className="font-display text-2xl font-bold text-slate-900">Akoonkayga</h1>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <UserIcon className="w-7 h-7" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                {profile.name || authEmail || 'Macmiil Hada Dalbo'}
              </h2>
              <p className="text-sm text-slate-600 font-mono">
                {profile.phone || 'Telefoon lama kaydin'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {profile.defaultCity} · {ordersCount} dalab oo diiwaangashan
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-center"
          >
            {editing ? 'Jooji' : 'Wax ka beddel'}
          </button>
        </div>

        {editing && (
          <form onSubmit={handleSave} className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Magaca</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Telefoonka</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                Kaydi xogta
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Active Account & Sign Out */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h3 className="font-display font-bold text-base text-slate-900">Akoonka Furan</h3>
          <div className="flex items-center gap-2 text-sm text-slate-700 min-w-0">
            <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-mono font-medium truncate">{authEmail ?? '—'}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer self-start sm:self-center whitespace-nowrap"
        >
          <LogOut className="w-4 h-4" />
          <span>Ka bax</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-slate-900">Cinwaannada La Kaydiyey</h3>
        {profile.addresses.length === 0 ? (
          <p className="text-xs text-slate-500 leading-relaxed">
            Weli cinwaan lama kaydin. Markaad dalab samayso, cinwaanka gaarsiinta ee aad geliso ayaa la isticmaali doonaa.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {profile.addresses.map((addr) => (
              <div key={addr.id} className="border border-slate-200 rounded-lg p-4 space-y-1">
                <div className="text-sm font-semibold text-slate-900">
                  {addr.label} · {addr.city}
                </div>
                <p className="text-xs text-slate-600">{addr.street}</p>
                <p className="text-xs text-slate-500">{addr.instructions}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h3 className="font-display font-bold text-base text-slate-900">Caawinaad & Taageero</h3>
            {isLoadingSupportSettings && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
            )}
          </div>
          {isAdmin && onUpdateSupportContacts && (
            <button
              type="button"
              onClick={handleToggleSupportEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{editingSupport ? 'Jooji' : 'Wax ka beddel'}</span>
            </button>
          )}
        </div>

        {supportSettingsError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span className="font-mono break-words">{supportSettingsError}</span>
          </div>
        )}

        {isAdmin && editingSupport && (
          <form
            onSubmit={(e) => void handleSaveSupport(e)}
            className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Lambarka WhatsApp
              </label>
              <input
                type="tel"
                required
                value={whatsappDraft}
                onChange={(e) => setWhatsappDraft(e.target.value)}
                placeholder="+252634617742"
                className="w-full px-3 py-2 font-mono text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Lambarka Telefoonka
              </label>
              <input
                type="tel"
                required
                value={supportDraft}
                onChange={(e) => setSupportDraft(e.target.value)}
                placeholder="+252634617742"
                className="w-full px-3 py-2 font-mono text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Iimaylka Taageerada (support_email)
              </label>
              <input
                type="email"
                required
                value={emailDraft}
                onChange={(e) => setEmailDraft(e.target.value)}
                placeholder="taageero@hadadalbo.so"
                className="w-full px-3 py-2 font-mono text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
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
                className="w-full px-3 py-2 font-mono text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={savingSupport}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                {savingSupport ? 'Kaydinaya...' : 'Kaydi'}
              </button>
              {supportFeedback && (
                <span
                  className={`text-xs break-words ${
                    supportFeedback.type === 'error'
                      ? 'text-rose-700 font-mono'
                      : 'text-emerald-700 font-medium'
                  }`}
                >
                  {supportFeedback.message}
                </span>
              )}
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <a
            href={supportLinks.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3.5 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <div className="font-semibold text-slate-900">WhatsApp</div>
              <div className="text-xs text-slate-500 font-mono">
                {supportLinks.displayWhatsappNumber}
              </div>
            </div>
          </a>
          <a
            href={supportLinks.telHref}
            className="flex items-center gap-3 p-3.5 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors cursor-pointer"
          >
            <Phone className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <div className="font-semibold text-slate-900">Wac Xarunta</div>
              <div className="text-xs text-slate-500 font-mono">
                {supportLinks.displaySupportPhone}
              </div>
            </div>
          </a>
          <button
            type="button"
            onClick={() => setEscrowModalOpen(true)}
            className="flex items-center gap-3 p-3.5 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors cursor-pointer text-left w-full"
          >
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <div className="font-semibold text-slate-900">Ilaalinta Escrow</div>
              <div className="text-xs text-slate-500">Lacagtaada waa mid ammaan ah</div>
            </div>
          </button>
        </div>
        {supportFeedback && !editingSupport && (
          <p
            className={`text-xs break-words ${
              supportFeedback.type === 'error'
                ? 'text-rose-700 font-mono'
                : 'text-emerald-700 font-medium'
            }`}
          >
            {supportFeedback.message}
          </p>
        )}
        <a
          href={supportLinks.mailtoHref}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline transition-colors cursor-pointer w-fit"
        >
          <Mail className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono">{supportLinks.displaySupportEmail}</span>
        </a>
      </div>

      {escrowModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setEscrowModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="escrow-modal-title"
        >
          <div
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="escrow-modal-title"
                    className="font-display font-bold text-lg text-slate-900 leading-tight"
                  >
                    Ilaalinta Escrow
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Sida Hada Dalbo u ilaaliso lacagtaada
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEscrowModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Xidh"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-4">
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Lacagta oo si ammaan ah loo hayo
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Markaad dalab samayso, lacagtaada waxaa lagu hayaa nidaamka Escrow ee Hada Dalbo mana lagu wareejinayo ganacsadaha ilaa aad alaabta hesho.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Xaqiijinta alaabta markay ku soo gaadho
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Marka alaabta laguu keeno, hubi tayada iyo tirada. Ka dib markaad xaqiijiso inay sax tahay, lacagta ayaa loo sii daynayaa ganacsadaha.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Xaq u yeelashada celinta lacagta haddii cillad timaaddo
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Haddii alaabtu khaldanto, wax gaadhaan, ama aysan ku soo gaadhin, waxaad xaq u leedahay in lacagtaada dib laguugu celiyo.
                  </p>
                </div>
              </li>
            </ol>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEscrowModalOpen(false)}
                className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Xidh
              </button>
              <a
                href={supportLinks.escrowWhatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>La xiriir Taageerada</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
