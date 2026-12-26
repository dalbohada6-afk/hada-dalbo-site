import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
  AlertCircle,
  Loader2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  MessageCircle,
} from 'lucide-react';
import { Order, RefundRequest } from '../../types';
import { RefundActionResult } from '../../lib/supabaseRefunds';
import {
  formatMoney,
  formatDateShort,
  ORDER_STATUS_SOMALI,
  ESCROW_STATUS_SOMALI,
  getEscrowTextColor,
} from '../StatusUtils';

interface AdminRefundsProps {
  requests: RefundRequest[];
  orders: Order[];
  returnShippingFee: number;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onRefreshAppSettings?: () => Promise<void>;
  onApprove: (
    requestId: string,
    orderId: string,
    adminNote?: string,
    returnFeeDeducted?: number,
    netRefundAmount?: number
  ) => Promise<RefundActionResult>;
  onReject: (requestId: string, orderId: string, adminNote?: string) => Promise<RefundActionResult>;
  onNotify: (msg: string) => void;
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

function buildCustomerWhatsappUrl(
  rawPhone: string | undefined,
  req: RefundRequest,
  orderTotal: number
): string | null {
  const digitsRaw = (rawPhone ?? '').replace(/\D/g, '');
  if (digitsRaw.length < 7) return null;
  let normalized = digitsRaw;
  if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  } else if (normalized.startsWith('0') && normalized.length >= 9) {
    normalized = `252${normalized.slice(1)}`;
  } else if (!normalized.startsWith('252') && normalized.length <= 9) {
    normalized = `252${normalized}`;
  }

  const fee = req.returnFeeDeducted ?? 0;
  const net =
    req.netRefundAmount !== undefined
      ? req.netRefundAmount
      : Math.max(0, Number((orderTotal - fee).toFixed(2)));
  const statusText =
    req.status === 'Refunded'
      ? 'La Ansixiyay & Waa La Celiyay'
      : 'La Diiday';

  const lines = [
    `Salaan macmiil,`,
    `Waxaan kugu soo wargelinaynaa go'aanka codsigaaga refund ee Dalabka #${req.orderId} (Hada Dalbo):`,
    `- Xaaladda: ${statusText}`,
    req.status === 'Refunded' ? `- Wadarta Dalabka: $${orderTotal.toFixed(2)}` : null,
    req.status === 'Refunded' ? `- Khidmadda Celinta: -$${fee.toFixed(2)}` : null,
    req.status === 'Refunded' ? `- Lacagta Saafiga ee la celiyey: $${net.toFixed(2)}` : null,
    req.adminNote ? `- Qoraalka Maamulka: ${req.adminNote}` : null,
    `Mahadsanid, Hada Dalbo.`,
  ].filter(Boolean);

  return `https://wa.me/${normalized}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export const AdminRefunds: React.FC<AdminRefundsProps> = ({
  requests,
  orders,
  returnShippingFee,
  isLoading,
  error,
  onRefresh,
  onRefreshAppSettings,
  onApprove,
  onReject,
  onNotify,
}) => {
  const [filter, setFilter] = useState<'Pending' | 'Refunded' | 'Rejected' | 'all'>('Pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [validDefectById, setValidDefectById] = useState<Record<string, boolean>>({});
  const [customFeeById, setCustomFeeById] = useState<Record<string, string>>({});
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (onRefreshAppSettings) {
      void onRefreshAppSettings();
    }
  }, [onRefreshAppSettings]);

  const pendingCount = requests.filter((r) => r.status === 'Pending').length;
  const filtered = requests.filter((r) => filter === 'all' || r.status === filter);

  const getIsValidDefect = (req: RefundRequest, matchedOrder?: Order): boolean => {
    if (req.id in validDefectById) {
      return validDefectById[req.id];
    }
    // If already shipped without evidence, default to deducting return fee; otherwise default to valid defect (no fee)
    const isShipped = matchedOrder ? matchedOrder.status !== 'Pending' : false;
    if (isShipped && !req.evidenceUrl) {
      return false;
    }
    return true;
  };

  const getEffectiveFee = (
    req: RefundRequest,
    matchedOrder?: Order
  ): { fee: number; isCustom: boolean; rawValue: string; invalid: boolean } => {
    const hasCustom = req.id in customFeeById && customFeeById[req.id].trim() !== '';
    if (hasCustom) {
      const parsed = Number(customFeeById[req.id]);
      if (!Number.isFinite(parsed) || parsed < 0) {
        return { fee: 0, isCustom: true, rawValue: customFeeById[req.id], invalid: true };
      }
      return {
        fee: Number(parsed.toFixed(2)),
        isCustom: true,
        rawValue: customFeeById[req.id],
        invalid: false,
      };
    }
    const isValidDefect = getIsValidDefect(req, matchedOrder);
    const defaultFee = isValidDefect ? 0 : Number(returnShippingFee.toFixed(2));
    return {
      fee: defaultFee,
      isCustom: false,
      rawValue: defaultFee.toFixed(2),
      invalid: false,
    };
  };

  const handleRefreshAll = async () => {
    await Promise.all([
      onRefresh(),
      onRefreshAppSettings ? onRefreshAppSettings() : Promise.resolve(),
    ]);
  };

  const handleApprove = async (req: RefundRequest, matchedOrder?: Order) => {
    const totalAmount = matchedOrder?.totalAmount ?? 0;
    const feeState = getEffectiveFee(req, matchedOrder);
    if (feeState.invalid) {
      setActionError('Khidmadda la jarayo (return_fee_deducted) waa inay noqotaa tiro sax ah (0 ama ka badan).');
      return;
    }
    if (feeState.fee > totalAmount) {
      setActionError(
        `Khidmadda la jarayo ($${feeState.fee.toFixed(2)}) kama badnaan karto wadarta dalabka ($${totalAmount.toFixed(2)}).`
      );
      return;
    }

    setBusyId(req.id);
    setActionError(null);
    const note = notesById[req.id] ?? '';
    const returnFeeDeducted = feeState.fee;
    const netRefundAmount = Math.max(0, Number((totalAmount - returnFeeDeducted).toFixed(2)));

    const res = await onApprove(
      req.id,
      req.orderId,
      note,
      returnFeeDeducted,
      netRefundAmount
    );
    setBusyId(null);
    if (!res.ok) {
      setActionError(res.error ?? 'Ansixinta refund-ka waa fashilantay.');
      return;
    }
    onNotify(
      `Dalabka #${req.orderId} waa la ansixiyey (Net Refund: $${netRefundAmount.toFixed(2)}, Return Fee: -$${returnFeeDeducted.toFixed(2)}).`
    );
  };

  const handleReject = async (req: RefundRequest) => {
    setBusyId(req.id);
    setActionError(null);
    const note = notesById[req.id] ?? '';
    const res = await onReject(req.id, req.orderId, note);
    setBusyId(null);
    if (!res.ok) {
      setActionError(res.error ?? 'Diidmada refund-ka waa fashilantay.');
      return;
    }
    onNotify(`Codsiga refund ee dalabka #${req.orderId} waa la diiday (Rejected).`);
  };

  const statusBadge = (status: RefundRequest['status']) => {
    switch (status) {
      case 'Refunded':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Rejected':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'Pending':
      default:
        return 'bg-amber-50 text-amber-800 border-amber-200';
    }
  };

  const statusLabel = (status: RefundRequest['status']) => {
    switch (status) {
      case 'Refunded':
        return 'La Ansixiyey (Refunded)';
      case 'Rejected':
        return 'La Diiday (Rejected)';
      case 'Pending':
      default:
        return 'Sugaya (Pending)';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Codsiyada Refund
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Dib u eeg codsiyada celinta lacagta, caddaynta, iyo khidmadda celinta (
            <span className="font-mono font-semibold text-slate-700">
              ${returnShippingFee.toFixed(2)}
            </span>{' '}
            oo ka timid <span className="font-mono text-slate-700">public.app_settings</span>).
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void handleRefreshAll()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap self-start sm:self-center"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Dib u soo akhri</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'Pending', label: `Sugaya (${pendingCount})` },
            { id: 'Refunded', label: 'La Ansixiyey' },
            { id: 'Rejected', label: 'La Diiday' },
            { id: 'all', label: `Dhammaan (${requests.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              filter === item.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {(error || actionError) && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-3 text-xs text-rose-900"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed break-words font-mono">{actionError || error}</p>
        </div>
      )}

      {isLoading && requests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 flex items-center justify-center gap-2.5 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          <span>Waa la soo akhrinayaa codsiyada refund...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <RotateCcw className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="font-display font-semibold text-slate-900">
            Ma jiro codsi refund qaybtan
          </p>
          <p className="text-sm text-slate-500">
            Marka macmiilku codsado refund, halkan ayaad ka ansixin ama ku diidi kartaa.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const matchedOrder = orders.find(
              (o) => o.id === req.orderId || (o.orderCode && o.orderCode === req.orderId)
            );
            const isBusy = busyId === req.id;
            const isShipped = matchedOrder ? matchedOrder.status !== 'Pending' : false;
            const isValidDefect = getIsValidDefect(req, matchedOrder);
            const feeState = getEffectiveFee(req, matchedOrder);
            const feeToDeduct = feeState.fee;
            const orderTotal = matchedOrder?.totalAmount ?? 0;
            const calculatedNet = Math.max(0, Number((orderTotal - feeToDeduct).toFixed(2)));

            return (
              <article
                key={req.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono font-bold text-base text-slate-900">
                        Dalab #{req.orderId}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${statusBadge(
                          req.status
                        )}`}
                      >
                        {statusLabel(req.status)}
                      </span>
                      {matchedOrder && isShipped && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border border-amber-200 bg-amber-50 text-amber-800">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Ka baxay magaalada</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      La codsaday: {formatDateShort(req.createdAt)}
                      {matchedOrder ? (
                        <>
                          {' '}
                          · {matchedOrder.customerName} ({matchedOrder.customerPhone}) ·{' '}
                          {matchedOrder.city}
                        </>
                      ) : null}
                    </p>
                  </div>

                  {matchedOrder && (
                    <div className="text-right">
                      <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                        {formatMoney(matchedOrder.totalAmount)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {ORDER_STATUS_SOMALI[matchedOrder.status]} ·{' '}
                        <span className={`font-semibold ${getEscrowTextColor(matchedOrder.escrowStatus)}`}>
                          {ESCROW_STATUS_SOMALI[matchedOrder.escrowStatus]}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Reason, Details, Policy Accepted & Evidence */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Sababta
                    </div>
                    <div className="font-semibold text-slate-900">{req.reason}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Faahfaahin Dheeraad ah
                    </div>
                    <div className="text-xs text-slate-700 leading-relaxed">
                      {req.details || 'Faahfaahin laguma soo lifaaqin.'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Oggolaanshaha Shuruudda (policy_accepted)
                    </div>
                    {req.policyAccepted ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>Haa — Macmiilku wuu oggolaaday shuruudda</span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Maya / Lama xaqiijin</span>
                      </div>
                    )}
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Sawirka Caddaynta (evidence_url)
                    </div>
                    {req.evidenceUrl ? (
                      isHttpUrl(req.evidenceUrl) ? (
                        brokenImages[req.id] ? (
                          <a
                            href={req.evidenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-emerald-700 hover:underline break-all"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            <span>Fur sawirka caddaynta</span>
                          </a>
                        ) : (
                          <a
                            href={req.evidenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group inline-flex items-center gap-3 w-fit"
                          >
                            <img
                              src={req.evidenceUrl}
                              alt={`Caddaynta dalabka #${req.orderId}`}
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [req.id]: true }))
                              }
                              className="w-20 h-20 rounded-lg object-cover border border-slate-200 group-hover:border-emerald-500 transition-colors shrink-0 bg-white"
                            />
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 group-hover:underline">
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              <span>Fur sawirka weyn</span>
                            </span>
                          </a>
                        )
                      ) : (
                        <div className="text-xs text-slate-800 leading-relaxed break-words">
                          {req.evidenceUrl}
                        </div>
                      )
                    ) : (
                      <div className="text-xs text-slate-500">
                        Sawir caddayn ah laguma soo lifaaqin.
                      </div>
                    )}
                  </div>
                </div>

                {/* Saved calculation summary on already-approved requests */}
                {req.status === 'Refunded' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                    <div>
                      <div className="text-emerald-800/80 font-medium">Wadarta Dalabka</div>
                      <div className="font-mono font-semibold text-slate-900 text-sm">
                        {matchedOrder ? formatMoney(matchedOrder.totalAmount) : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-emerald-800/80 font-medium">Khidmadda la jaray</div>
                      <div className="font-mono font-semibold text-rose-700 text-sm">
                        ${(req.returnFeeDeducted ?? 0).toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-emerald-800/80 font-medium">Lacagta Saafiga ee la celiyey</div>
                      <div className="font-mono font-bold text-emerald-800 text-sm">
                        {req.netRefundAmount !== undefined
                          ? `$${req.netRefundAmount.toFixed(2)}`
                          : '—'}
                      </div>
                    </div>
                  </div>
                )}

                {req.adminNote && req.status !== 'Pending' && (
                  <p className="text-xs text-slate-600">
                    <strong className="text-slate-800">Qoraalka Maamulka:</strong> {req.adminNote}
                  </p>
                )}

                {req.status !== 'Pending' && (
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                    <span className="text-xs text-slate-500">
                      La socodsii macmiilka go'aanka refund-ka:
                    </span>
                    {(() => {
                      const waUrl = buildCustomerWhatsappUrl(
                        matchedOrder?.customerPhone,
                        req,
                        orderTotal
                      );
                      if (!waUrl) {
                        return (
                          <span className="text-xs text-slate-400">
                            Lambarka macmiilku ma jiro.
                          </span>
                        );
                      }
                      return (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>WhatsApp Ogeysiis</span>
                        </a>
                      );
                    })()}
                  </div>
                )}

                {req.status === 'Pending' && (
                  <div className="pt-3 border-t border-slate-100 space-y-4">
                    {/* Defect / Fee Toggle */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-700">
                        Go'aanka Khidmadda Celinta Alaabta
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label
                          className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                            isValidDefect
                              ? 'border-emerald-500 bg-emerald-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`defect-policy-${req.id}`}
                            checked={isValidDefect && !feeState.isCustom}
                            onChange={() => {
                              setValidDefectById((prev) => ({ ...prev, [req.id]: true }));
                              setCustomFeeById((prev) => {
                                const next = { ...prev };
                                delete next[req.id];
                                return next;
                              });
                            }}
                            className="mt-0.5 accent-emerald-600 cursor-pointer"
                          />
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-slate-900">
                              Cillad cad ayaa jirta (No fee)
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Khidmadda celinta: <span className="font-mono font-semibold">$0.00</span>
                            </div>
                          </div>
                        </label>

                        <label
                          className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                            !isValidDefect
                              ? 'border-amber-500 bg-amber-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`defect-policy-${req.id}`}
                            checked={!isValidDefect && !feeState.isCustom}
                            onChange={() => {
                              setValidDefectById((prev) => ({ ...prev, [req.id]: false }));
                              setCustomFeeById((prev) => {
                                const next = { ...prev };
                                delete next[req.id];
                                return next;
                              });
                            }}
                            className="mt-0.5 accent-amber-600 cursor-pointer"
                          />
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-slate-900">
                              Sabab aan caddayn (Jar khidmadda celinta)
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Khidmadda celinta:{' '}
                              <span className="font-mono font-semibold text-rose-700">
                                -${returnShippingFee.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </label>
                      </div>
                    </div>

                    {/* Manual Override for return_fee_deducted */}
                    <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                      <div className="flex-1 max-w-xs">
                        <label
                          htmlFor={`fee-override-${req.id}`}
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Wax ka beddel Khidmadda la jarayo (return_fee_deducted $)
                        </label>
                        <input
                          id={`fee-override-${req.id}`}
                          type="number"
                          step="0.01"
                          min="0"
                          max={orderTotal > 0 ? orderTotal : undefined}
                          value={feeState.rawValue}
                          onChange={(e) =>
                            setCustomFeeById((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          placeholder={returnShippingFee.toFixed(2)}
                          className="w-full px-3 py-2 font-mono text-sm font-semibold border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 tabular-nums"
                        />
                      </div>
                      {feeState.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            setCustomFeeById((prev) => {
                              const next = { ...prev };
                              delete next[req.id];
                              return next;
                            })
                          }
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-end"
                        >
                          Ku celi tooska
                        </button>
                      )}
                    </div>

                    {/* Automatic Refund Calculation Breakdown */}
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <div className="text-slate-500">Total (Wadarta Dalabka)</div>
                        <div className="font-mono font-semibold text-sm text-slate-900 tabular-nums">
                          ${orderTotal.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Return Fee (return_fee_deducted)</div>
                        <div
                          className={`font-mono font-semibold text-sm tabular-nums ${
                            feeToDeduct > 0 ? 'text-rose-700' : 'text-slate-700'
                          }`}
                        >
                          -${feeToDeduct.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Net Refund (net_refund_amount)</div>
                        <div className="font-mono font-bold text-base text-emerald-700 tabular-nums">
                          ${calculatedNet.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Qoraalka Maamulka (ikhtiyaari)
                      </label>
                      <input
                        type="text"
                        value={notesById[req.id] ?? ''}
                        onChange={(e) =>
                          setNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Tusaale: Lacagta waa laguu soo celiyey Zaad."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReject(req)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-rose-300 text-rose-700 bg-white text-xs font-semibold hover:bg-rose-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Diid (Rejected)</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleApprove(req, matchedOrder)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        {isBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                        <span>Ansixi & Celin (Refunded)</span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
