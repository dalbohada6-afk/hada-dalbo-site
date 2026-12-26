import React, { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  Store,
  ShoppingBag,
  Wallet,
  Tags,
  Menu,
  X,
  LogOut,
  RefreshCw,
  AlertCircle,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import {
  MarketplaceState,
  AdminTab,
  Product,
  Seller,
  OrderStatus,
  Category,
  RefundRequest,
} from '../../types';
import { SellerFinancials } from '../../hooks/useMarketplaceStore';
import { ProductActionResult } from '../../lib/supabaseProducts';
import { OrderActionResult } from '../../lib/supabaseOrders';
import { RefundActionResult } from '../../lib/supabaseRefunds';
import { AdminProducts } from './AdminProducts';
import { AdminSellers } from './AdminSellers';
import { AdminOrders } from './AdminOrders';
import { AdminRefunds } from './AdminRefunds';
import { AdminFinance } from './AdminFinance';
import { AdminCategories } from './AdminCategories';
import {
  formatMoney,
  ORDER_STATUS_SOMALI,
  ESCROW_STATUS_SOMALI,
  getEscrowTextColor,
} from '../StatusUtils';

interface AdminDashboardProps {
  state: MarketplaceState;
  adminKpis: {
    totalSales: number;
    totalCommission: number;
    deliveryRevenue: number;
    heldEscrow: number;
    activeOrders: number;
    totalOrders: number;
  };
  sellerFinancials: SellerFinancials[];
  isLoadingProducts: boolean;
  productsError: string | null;
  onRefreshProducts: () => Promise<void>;
  isLoadingOrders: boolean;
  ordersError: string | null;
  onRefreshOrders: () => Promise<void>;
  refundRequests: RefundRequest[];
  isLoadingRefunds: boolean;
  refundsError: string | null;
  onRefreshRefunds: () => Promise<void>;
  onRefreshAppSettings?: () => Promise<void>;
  onApproveRefund: (
    requestId: string,
    orderId: string,
    adminNote?: string,
    returnFeeDeducted?: number,
    netRefundAmount?: number
  ) => Promise<RefundActionResult>;
  onRejectRefund: (requestId: string, orderId: string, adminNote?: string) => Promise<RefundActionResult>;
  onAddProduct: (product: Omit<Product, 'id' | 'createdAt'>) => Promise<ProductActionResult>;
  onUpdateProduct: (id: string, patch: Partial<Product>) => Promise<ProductActionResult>;
  onDeleteProduct: (id: string) => Promise<ProductActionResult>;
  onAddSeller: (seller: Omit<Seller, 'id' | 'joinedAt'>) => void;
  onUpdateSeller: (id: string, patch: Partial<Seller>) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<OrderActionResult>;
  onAssignDriver: (orderId: string, driverId: string) => void;
  onUpdateDefaultCommissionRate: (rate: number) => void;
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
  onAddCategory: (cat: Omit<Category, 'id'>) => void;
  onUpdateCategory: (id: string, patch: Partial<Category>) => void;
  onMarkSellerPaid: (sellerId: string, amount: number, orderIds: string[], method?: string) => void;
  onNotify: (msg: string) => void;
  adminEmail: string;
  onSignOut: () => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  state,
  adminKpis,
  sellerFinancials,
  isLoadingProducts,
  productsError,
  onRefreshProducts,
  isLoadingOrders,
  ordersError,
  onRefreshOrders,
  refundRequests,
  isLoadingRefunds,
  refundsError,
  onRefreshRefunds,
  onRefreshAppSettings,
  onApproveRefund,
  onRejectRefund,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onAddSeller,
  onUpdateSeller,
  onUpdateOrderStatus,
  onAssignDriver,
  onUpdateDefaultCommissionRate,
  onUpdateSupportContacts,
  onUpdateCategoryCommission,
  onAddCategory,
  onUpdateCategory,
  onMarkSellerPaid,
  onNotify,
  adminEmail,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pendingRefundCount = refundRequests.filter((r) => r.status === 'Pending').length;

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Guudmar', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'products', label: 'Alaabta', icon: <Package className="w-4 h-4" /> },
    { id: 'sellers', label: 'Ganacsatada', icon: <Store className="w-4 h-4" /> },
    { id: 'orders', label: 'Dalabyada', icon: <ShoppingBag className="w-4 h-4" /> },
    {
      id: 'refunds',
      label: 'Codsiyada Refund',
      icon: <RotateCcw className="w-4 h-4" />,
      badge: pendingRefundCount,
    },
    { id: 'finance', label: 'Maaliyadda & Komishanka', icon: <Wallet className="w-4 h-4" /> },
    { id: 'categories', label: 'Qaybaha', icon: <Tags className="w-4 h-4" /> },
  ];

  const handleNav = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-[calc(100vh-44px)] bg-slate-50 flex flex-col lg:flex-row">
      {/* Mobile Admin Header */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between">
        <span className="font-display font-bold text-slate-900">
          Maamulka Hada Dalbo
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          aria-label="Fur liiska"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? 'block' : 'hidden'
        } lg:block w-full lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 lg:sticky lg:top-[44px] lg:h-[calc(100vh-44px)] overflow-y-auto`}
      >
        <div className="hidden lg:block px-3 pb-4 mb-3 border-b border-slate-100">
          <div className="font-display font-extrabold text-lg text-slate-900">
            Hada <span className="text-emerald-600">Dalbo</span>
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Xarunta Maamulka Suuqa</div>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left ${
                  active
                    ? 'bg-emerald-50 text-emerald-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className={active ? 'text-emerald-700' : 'text-slate-400'}>{item.icon}</span>
                <span className="truncate flex-1">{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-mono font-semibold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-6 pt-4 border-t border-slate-100 px-3 text-xs text-slate-500 space-y-3">
          <div className="space-y-1">
            <div>Komishanka guud: <strong className="font-mono text-slate-800">{state.defaultCommissionRate}%</strong></div>
            <div>Magaalooyinka: Hargeisa, Borama, Burco</div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[11px] font-medium text-slate-400">Akoonka Maamulka</div>
              <div className="text-xs font-semibold text-slate-800 truncate" title={adminEmail}>
                {adminEmail}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Ka bax (Sign Out)</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">Guudmar (Overview)</h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  Xogta tooska ah ee ka timid <span className="font-mono text-slate-700">public.orders</span> (Hargeisa, Borama, Burco).
                </p>
              </div>
              <button
                type="button"
                disabled={isLoadingOrders}
                onClick={() => void onRefreshOrders()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap self-start sm:self-center"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingOrders ? 'animate-spin' : ''}`} />
                <span>Dib u soo akhri</span>
              </button>
            </div>

            {ordersError && (
              <div
                role="alert"
                className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-3 text-xs text-rose-900"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed break-words font-mono">{ordersError}</p>
              </div>
            )}

            {/* 5 Requested KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="text-xs font-medium text-slate-500">Wadarta Iibka</div>
                <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {formatMoney(adminKpis.totalSales)}
                </div>
                <div className="text-[11px] text-slate-500">Total Sales</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="text-xs font-medium text-slate-500">Komishanka Hada Dalbo</div>
                <div className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                  {formatMoney(adminKpis.totalCommission)}
                </div>
                <div className="text-[11px] text-slate-500">Orders la dhammaystiray</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="text-xs font-medium text-slate-500">Dakhliga Gaarsiinta</div>
                <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {formatMoney(adminKpis.deliveryRevenue)}
                </div>
                <div className="text-[11px] text-slate-500">Delivery Revenue</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="text-xs font-medium text-slate-500">Ku Xanniban Escrow</div>
                <div className="font-mono text-2xl font-semibold text-amber-700 tabular-nums">
                  {formatMoney(adminKpis.heldEscrow)}
                </div>
                <div className="text-[11px] text-slate-500">Held Escrow</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                <div className="text-xs font-medium text-slate-500">Dalabyada Socda</div>
                <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {adminKpis.activeOrders}
                </div>
                <div className="text-[11px] text-slate-500">
                  Ka mid ah {adminKpis.totalOrders} dalab
                </div>
              </div>
            </div>

            {/* Recent Orders Snapshot */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <h2 className="font-display font-bold text-base text-slate-900">Dalabyada Ugu Dambeeyey</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  Dhammaan maamul
                </button>
              </div>
              {isLoadingOrders && state.orders.length === 0 ? (
                <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Waa la soo akhrinayaa dalabyada...</span>
                </div>
              ) : state.orders.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Weli wax dalab ah kuma jiraan <span className="font-mono text-slate-700">public.orders</span>.
                </div>
              ) : (
                <table className="w-full text-left border-collapse min-w-[640px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4">ID</th>
                      <th className="py-2.5 px-4">Macmiilka</th>
                      <th className="py-2.5 px-4">Magaalada</th>
                      <th className="py-2.5 px-4 text-right">Wadarta</th>
                      <th className="py-2.5 px-4">Escrow</th>
                      <th className="py-2.5 px-4">Xaaladda</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {state.orders.slice(0, 6).map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">#{ord.id}</td>
                        <td className="py-3 px-4 text-slate-800">{ord.customerName}</td>
                        <td className="py-3 px-4 text-slate-600">{ord.city}</td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatMoney(ord.totalAmount)}
                        </td>
                        <td className={`py-3 px-4 text-xs font-semibold ${getEscrowTextColor(ord.escrowStatus)}`}>
                          {ESCROW_STATUS_SOMALI[ord.escrowStatus]}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-700">
                          {ORDER_STATUS_SOMALI[ord.status]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {/* Quick Seller Summary */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <h2 className="font-display font-bold text-base text-slate-900">Xaaladda Ganacsatada</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('finance')}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  U gudub Maaliyadda
                </button>
              </div>
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Dukaanka</th>
                    <th className="py-2.5 px-4">Magaalada</th>
                    <th className="py-2.5 px-4 text-right">Iibka Guud</th>
                    <th className="py-2.5 px-4 text-right">Hadhaaga (Owed)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {sellerFinancials.map((sf) => (
                    <tr key={sf.sellerId} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">{sf.shopName}</td>
                      <td className="py-3 px-4 text-slate-600">{sf.city}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                        {formatMoney(sf.completedSales)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                        {formatMoney(sf.netBalanceOwed)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        )}

        {activeTab === 'products' && (
          <AdminProducts
            products={state.products}
            sellers={state.sellers}
            categories={state.categories}
            isLoadingProducts={isLoadingProducts}
            productsError={productsError}
            onRefreshProducts={onRefreshProducts}
            onAddProduct={onAddProduct}
            onUpdateProduct={onUpdateProduct}
            onDeleteProduct={onDeleteProduct}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'sellers' && (
          <AdminSellers
            financials={sellerFinancials}
            payouts={state.payouts}
            onAddSeller={onAddSeller}
            onUpdateSeller={onUpdateSeller}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'orders' && (
          <AdminOrders
            orders={state.orders}
            drivers={state.drivers}
            isLoading={isLoadingOrders}
            error={ordersError}
            onRefresh={onRefreshOrders}
            onUpdateStatus={onUpdateOrderStatus}
            onAssignDriver={onAssignDriver}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'refunds' && (
          <AdminRefunds
            requests={refundRequests}
            orders={state.orders}
            returnShippingFee={state.returnShippingFee}
            isLoading={isLoadingRefunds}
            error={refundsError}
            onRefresh={onRefreshRefunds}
            onRefreshAppSettings={onRefreshAppSettings}
            onApprove={onApproveRefund}
            onReject={onRejectRefund}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'finance' && (
          <AdminFinance
            defaultCommissionRate={state.defaultCommissionRate}
            supportPhone={state.supportPhone}
            whatsappNumber={state.whatsappNumber}
            supportEmail={state.supportEmail}
            returnShippingFee={state.returnShippingFee}
            categories={state.categories}
            orders={state.orders}
            sellerFinancials={sellerFinancials}
            payouts={state.payouts}
            onUpdateDefaultRate={onUpdateDefaultCommissionRate}
            onUpdateSupportContacts={onUpdateSupportContacts}
            onUpdateCategoryCommission={onUpdateCategoryCommission}
            onMarkSellerPaid={onMarkSellerPaid}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'categories' && (
          <AdminCategories
            categories={state.categories}
            products={state.products}
            defaultCommissionRate={state.defaultCommissionRate}
            supportPhone={state.supportPhone}
            whatsappNumber={state.whatsappNumber}
            supportEmail={state.supportEmail}
            returnShippingFee={state.returnShippingFee}
            onAddCategory={onAddCategory}
            onUpdateCategory={onUpdateCategory}
            onUpdateSupportContacts={onUpdateSupportContacts}
            onNotify={onNotify}
          />
        )}
      </main>
    </div>
  );
};
