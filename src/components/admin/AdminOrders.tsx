import React, { useState } from 'react';
import { RefreshCw, AlertCircle, Loader2, X } from 'lucide-react';
import { Order, Driver, OrderStatus } from '../../types';
import { OrderActionResult } from '../../lib/supabaseOrders';
import {
  ALL_ORDER_STATUSES,
  ORDER_STATUS_SOMALI,
  ESCROW_STATUS_SOMALI,
  formatMoney,
  formatDateShort,
  getEscrowTextColor,
} from '../StatusUtils';

interface AdminOrdersProps {
  orders: Order[];
  drivers: Driver[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<OrderActionResult>;
  onAssignDriver: (orderId: string, driverId: string) => void;
  onNotify: (msg: string) => void;
}

export const AdminOrders: React.FC<AdminOrdersProps> = ({
  orders,
  drivers,
  isLoading,
  error,
  onRefresh,
  onUpdateStatus,
  onAssignDriver,
  onNotify,
}) => {
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleStatusChange = async (ord: Order, next: OrderStatus) => {
    setActionError(null);
    setBusyOrderId(ord.id);
    try {
      const res = await onUpdateStatus(ord.id, next);
      if (!res.ok) {
        setActionError(res.error ?? 'Cusboonaysiinta xaaladda dalabku way fashilantay.');
        return;
      }
      if (next === 'Completed') {
        onNotify(`Dalabka #${ord.id} waa dhammaystirmay — Escrow la sii daayey!`);
      } else if (next === 'Cancelled') {
        onNotify(`Dalabka #${ord.id} waa la joojiyey — Escrow la soo celiyey ($0 komishan).`);
      } else {
        onNotify(`Dalabka #${ord.id}: ${ORDER_STATUS_SOMALI[next]}`);
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Dalabyada & Gaarsiinta</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Dalabyada tooska ah ee ka yimid miiska <span className="font-mono text-slate-700">public.orders</span> (ugu dambeeya ayaa kor yaal).
          </p>
        </div>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => void onRefresh()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap self-start sm:self-center"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Dib u soo akhri</span>
        </button>
      </div>

      {(error || actionError) && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-3 text-xs text-rose-900"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <p className="flex-1 leading-relaxed break-words font-mono">{actionError ?? error}</p>
          {actionError && (
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-rose-500 hover:text-rose-800 cursor-pointer shrink-0"
              aria-label="Xidh fariinta"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        {isLoading && orders.length === 0 ? (
          <div className="p-12 flex items-center justify-center gap-2.5 text-sm text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Waa la soo akhrinayaa dalabyada...</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-display font-semibold text-slate-900">Weli wax dalab ah ma jiraan</p>
            <p className="text-sm text-slate-500 mt-1">
              Marka macmiil dalab ka diro suuqa, halkan ayuu si toos ah uga soo muuqanayaa.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Dalabka</th>
                <th className="py-3 px-4">Macmiilka</th>
                <th className="py-3 px-4">Alaabta & Dukaanka</th>
                <th className="py-3 px-4 text-right">Wadarta</th>
                <th className="py-3 px-4">Escrow</th>
                <th className="py-3 px-4">Darawalka</th>
                <th className="py-3 px-4">Xaaladda</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm align-top">
              {orders.map((ord) => (
                <tr key={ord.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-mono font-semibold text-slate-900 tabular-nums">#{ord.id}</div>
                    <div className="text-xs text-slate-500">{formatDateShort(ord.createdAt)}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {ord.paymentMethod}
                      {ord.mobileProvider ? ` (${ord.mobileProvider})` : ''}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-900">{ord.customerName}</div>
                    <div className="text-xs font-mono text-slate-500">{ord.customerPhone}</div>
                    <div className="text-xs text-slate-500 mt-0.5 max-w-[200px]">
                      {ord.city} — {ord.deliveryAddress}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <ul className="space-y-1 text-xs">
                      {ord.items.map((item, idx) => (
                        <li key={idx} className="text-slate-700">
                          <strong className="text-slate-900">{item.productName}</strong> × {item.quantity}{' '}
                          <span className="font-mono text-slate-600">({formatMoney(item.unitPrice)})</span>
                          {item.shopName ? <span className="text-slate-500"> · {item.shopName}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    <div className="font-semibold text-slate-900">{formatMoney(ord.totalAmount)}</div>
                    <div className="text-[11px] text-slate-500">Delivery {formatMoney(ord.deliveryFee)}</div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className={`text-xs font-semibold ${getEscrowTextColor(ord.escrowStatus)}`}>
                      {ESCROW_STATUS_SOMALI[ord.escrowStatus]}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      value={ord.driverId ?? ''}
                      aria-label={`Darawalka loo xilsaaray dalabka #${ord.id}`}
                      onChange={(e) => {
                        onAssignDriver(ord.id, e.target.value);
                        const d = drivers.find((drv) => drv.id === e.target.value);
                        onNotify(
                          d
                            ? `${d.name} ayaa loo xilsaaray dalabka #${ord.id}.`
                            : `Darawalka laga saaray dalabka #${ord.id}.`
                        );
                      }}
                      className="w-44 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      <option value="">Dooro darawal...</option>
                      {drivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.city})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      value={ord.status}
                      aria-label={`Xaaladda dalabka #${ord.id}`}
                      disabled={busyOrderId === ord.id}
                      onChange={(e) => void handleStatusChange(ord, e.target.value as OrderStatus)}
                      className="w-44 px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      {ALL_ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_SOMALI[st]} ({st})
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
