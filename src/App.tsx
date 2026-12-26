/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback, useEffect } from 'react';
import { Store, Shield, LogOut, CheckCircle2, Loader2 } from 'lucide-react';
import { AppMode } from './types';
import { useMarketplaceStore } from './hooks/useMarketplaceStore';
import { useAdminAuth } from './hooks/useAdminAuth';
import { AuthGate } from './components/AuthGate';
import { CustomerApp } from './components/customer/CustomerApp';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AdminLogin } from './components/admin/AdminLogin';

function isDirectAdminRoute(): boolean {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    path === '/maamul' ||
    path.startsWith('/maamul/') ||
    hash === '#admin' ||
    hash === '#/admin' ||
    hash.startsWith('#/admin/') ||
    hash === '#maamul' ||
    hash === '#/maamul' ||
    hash.startsWith('#/maamul/')
  );
}

export default function App() {
  const [mode, setMode] = useState<AppMode>('customer');
  const [homeResetKey, setHomeResetKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const store = useMarketplaceStore();
  const auth = useAdminAuth();

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const isVerifiedAdmin = auth.isAuthenticated && auth.isAdmin;
  const canOpenAdminDashboard = isVerifiedAdmin && auth.isAdminReauthenticated;

  // Load live products and app settings only after authentication succeeds (and refresh when admin role resolves)
  useEffect(() => {
    if (auth.isLoading || !auth.isAuthenticated) return;
    void store.refreshProducts();
    void store.refreshAppSettings();
  }, [
    auth.isLoading,
    auth.isAuthenticated,
    isVerifiedAdmin,
    store.refreshProducts,
    store.refreshAppSettings,
  ]);

  // Keep whatsapp_number and support_phone fresh whenever the user returns to the app tab
  useEffect(() => {
    if (auth.isLoading || !auth.isAuthenticated) return;
    const handleFocus = () => {
      void store.refreshAppSettings();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [auth.isLoading, auth.isAuthenticated, store.refreshAppSettings]);

  // Load real orders strictly from public.orders: user's own orders in Macmiil, ALL orders + refund requests in Maamul
  useEffect(() => {
    if (auth.isLoading || !auth.isAuthenticated) return;
    if (mode === 'admin' && canOpenAdminDashboard) {
      void store.refreshAdminOrders();
      void store.refreshRefundRequests();
      void store.refreshAppSettings();
    } else if (mode === 'customer') {
      void store.refreshUserOrders();
      void store.refreshUserRefundRequests();
    }
  }, [
    auth.isLoading,
    auth.isAuthenticated,
    mode,
    canOpenAdminDashboard,
    store.refreshAdminOrders,
    store.refreshRefundRequests,
    store.refreshAppSettings,
    store.refreshUserOrders,
    store.refreshUserRefundRequests,
  ]);

  // Enforce strict silent redirect to customer home when a non-admin or guest visits an admin URL
  useEffect(() => {
    const enforceRouteAccess = () => {
      if (auth.isLoading) return;
      if (isDirectAdminRoute()) {
        if (isVerifiedAdmin) {
          setMode('admin');
        } else {
          window.history.replaceState(null, '', '/');
          setMode('customer');
          setHomeResetKey((k) => k + 1);
        }
      }
    };

    enforceRouteAccess();
    window.addEventListener('popstate', enforceRouteAccess);
    window.addEventListener('hashchange', enforceRouteAccess);
    return () => {
      window.removeEventListener('popstate', enforceRouteAccess);
      window.removeEventListener('hashchange', enforceRouteAccess);
    };
  }, [auth.isLoading, isVerifiedAdmin]);

  // Ensure non-admins never remain in admin mode
  useEffect(() => {
    if (!auth.isLoading && mode === 'admin' && !isVerifiedAdmin) {
      if (isDirectAdminRoute()) {
        window.history.replaceState(null, '', '/');
      }
      setMode('customer');
      setHomeResetKey((k) => k + 1);
    }
  }, [auth.isLoading, mode, isVerifiedAdmin]);

  const handleSwitchMode = useCallback(
    (nextMode: AppMode) => {
      if (nextMode === 'admin') {
        if (!isVerifiedAdmin) {
          if (isDirectAdminRoute()) {
            window.history.replaceState(null, '', '/');
          }
          setMode('customer');
          return;
        }
        setMode('admin');
        return;
      }

      if (isDirectAdminRoute()) {
        window.history.replaceState(null, '', '/');
      }
      auth.lockAdmin();
      // Drop admin-loaded orders/refunds so the customer view never flashes
      // marketplace-wide data while the customer's own rows are being fetched.
      store.clearOrders();
      setMode('customer');
    },
    [isVerifiedAdmin, auth.lockAdmin, store.clearOrders]
  );

  const handleSignUp = useCallback(
    async (email: string, password: string) => {
      const res = await auth.signUp(email, password);
      if (res.ok && !res.needsEmailConfirmation) {
        setMode('customer');
        setHomeResetKey((k) => k + 1);
        notify('Ku soo dhawow Hada Dalbo!');
      }
      return res;
    },
    [auth.signUp, notify]
  );

  const handleSignIn = useCallback(
    async (email: string, password: string) => {
      const res = await auth.signIn(email, password);
      if (res.ok) {
        setMode('customer');
        setHomeResetKey((k) => k + 1);
        notify('Si guul leh ayaad u soo gashay.');
      }
      return res;
    },
    [auth.signIn, notify]
  );

  const handleSignOut = useCallback(async () => {
    store.clearOrders();
    await auth.signOut();
    if (isDirectAdminRoute()) {
      window.history.replaceState(null, '', '/');
    }
    setMode('customer');
    setHomeResetKey((k) => k + 1);
  }, [auth.signOut, store.clearOrders]);

  // 1) Initial session check: render a neutral blank loader (zero storefront or admin UI)
  if (auth.isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            Hada <span className="text-emerald-600">Dalbo</span>
          </div>
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        </div>
      </div>
    );
  }

  // 2) Unauthenticated entry screen: dedicated Alibaba-style Is-diiwaangeli / Gal page ONLY
  if (!auth.isAuthenticated) {
    return (
      <AuthGate
        isConfigured={auth.isConfigured}
        isSubmitting={auth.isSubmitting}
        authError={auth.authError}
        signUpNotice={auth.signUpNotice}
        onSignUp={handleSignUp}
        onSignIn={handleSignIn}
        onClearMessages={auth.clearMessages}
      />
    );
  }

  // 3) Authenticated App Frontend
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top-Level Bar — Maamul switcher appears ONLY for verified public.admin_users accounts */}
      <div className="sticky top-0 z-40 h-[44px] bg-slate-900 text-white px-3 sm:px-6 flex items-center justify-between gap-3 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display text-xs sm:text-sm font-bold tracking-tight whitespace-nowrap shrink-0">
            Hada Dalbo
          </span>
          <span className="hidden sm:inline text-slate-500 text-xs">·</span>
          <span className="hidden sm:inline text-xs text-slate-300 truncate">
            Suuqa Somaliland
          </span>
        </div>

        {isVerifiedAdmin && (
          <div className="flex items-center gap-1 p-0.5 bg-slate-800 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => handleSwitchMode('customer')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'customer'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Macmiil</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('admin')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'admin'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Maamul</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title="Ka bax akoonkaaga"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Ka bax</span>
        </button>
      </div>

      {/* Active View */}
      {mode === 'admin' && isVerifiedAdmin ? (
        !canOpenAdminDashboard ? (
          <AdminLogin
            adminEmail={auth.user?.email ?? ''}
            isSubmitting={auth.isReauthenticating}
            reauthError={auth.reauthError}
            onReauthenticate={auth.reauthenticateAdmin}
            onSignOut={handleSignOut}
            onClearError={auth.clearReauthError}
            onBackToStore={() => handleSwitchMode('customer')}
          />
        ) : (
          <AdminDashboard
            state={store.state}
            adminKpis={store.adminKpis}
            sellerFinancials={store.sellerFinancials}
            isLoadingProducts={store.isLoadingProducts}
            productsError={store.productsError}
            onRefreshProducts={store.refreshProducts}
            isLoadingOrders={store.isLoadingOrders}
            ordersError={store.ordersError}
            onRefreshOrders={store.refreshAdminOrders}
            refundRequests={store.refundRequests}
            isLoadingRefunds={store.isLoadingRefunds}
            refundsError={store.refundsError}
            onRefreshRefunds={store.refreshRefundRequests}
            onRefreshAppSettings={store.refreshAppSettings}
            onApproveRefund={store.approveRefundRequest}
            onRejectRefund={store.rejectRefundRequest}
            onAddProduct={store.addProduct}
            onUpdateProduct={store.updateProduct}
            onDeleteProduct={store.deleteProduct}
            onAddSeller={store.addSeller}
            onUpdateSeller={store.updateSeller}
            onUpdateOrderStatus={store.updateOrderStatus}
            onAssignDriver={store.assignDriver}
            onUpdateDefaultCommissionRate={store.updateDefaultCommissionRate}
            onUpdateSupportContacts={store.updateSupportContacts}
            onUpdateCategoryCommission={store.updateCategoryCommission}
            onAddCategory={store.addCategory}
            onUpdateCategory={store.updateCategory}
            onMarkSellerPaid={store.markSellerPaid}
            onNotify={notify}
            adminEmail={auth.user?.email ?? ''}
            onSignOut={handleSignOut}
          />
        )
      ) : (
        <CustomerApp
          state={store.state}
          onAddToCart={store.addToCart}
          onUpdateCartQty={store.updateCartQty}
          onRemoveFromCart={store.removeFromCart}
          onPlaceOrder={store.placeOrder}
          onRequestRefund={store.requestOrderRefund}
          onUpdateProfile={store.updateCustomerProfile}
          onNotify={notify}
          isLoadingOrders={store.isLoadingOrders}
          ordersError={store.ordersError}
          onRefreshOrders={store.refreshUserOrders}
          refundRequests={store.userRefundRequests}
          onRefreshRefunds={store.refreshUserRefundRequests}
          authEmail={auth.user?.email ?? null}
          onSignOut={handleSignOut}
          isAdmin={isVerifiedAdmin}
          isLoadingSupportSettings={store.isLoadingSupportSettings}
          supportSettingsError={store.supportSettingsError}
          onRefreshSupportSettings={store.refreshAppSettings}
          onUpdateSupportContacts={store.updateSupportContacts}
          homeResetKey={homeResetKey}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-lg border border-slate-700 flex items-center gap-2 text-xs font-medium max-w-[90vw]"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
