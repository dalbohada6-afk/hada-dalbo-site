import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  MarketplaceState,
  Product,
  Seller,
  OrderStatus,
  PaymentMethod,
  City,
  Category,
  CustomerProfile,
  OrderItem,
  Order,
  PayoutRecord,
  RefundRequest,
} from '../types';
import { INITIAL_MARKETPLACE_STATE } from '../data/seed';
import {
  dbSync,
  fetchAppSettingsFromSupabase,
  saveSupportSettingsToSupabase,
  seedSupabaseDatabase,
} from '../lib/supabaseSync';
import { supabase } from '../lib/supabase';
import {
  fetchProductsFromSupabase,
  insertProductToSupabase,
  updateProductInSupabase,
  deleteProductInSupabase,
  ProductActionResult,
} from '../lib/supabaseProducts';

import {
  fetchUserOrdersFromSupabase,
  fetchAllOrdersFromSupabase,
  insertOrderToSupabase,
  updateOrderStatusInSupabase,
  OrderActionResult,
} from '../lib/supabaseOrders';
import {
  submitRefundRequestToSupabase,
  fetchUserRefundRequestsFromSupabase,
  fetchAllRefundRequestsFromSupabase,
  approveRefundRequestInSupabase,
  rejectRefundRequestInSupabase,
  RefundActionResult,
} from '../lib/supabaseRefunds';
import {
  DEFAULT_SUPPORT_PHONE,
  DEFAULT_RETURN_SHIPPING_FEE,
} from '../components/StatusUtils';

const STORAGE_KEY = 'hada_dalbo_state_v1';
// Demo values shipped by early builds of the app (seeded fake customer + payouts).
const LEGACY_DEMO_PROFILE_EMAIL = 'cabdiqani@example.so';
const LEGACY_DEMO_PAYOUT_IDS = new Set(['PAY-204', 'PAY-205']);

function loadInitialState(): MarketplaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...INITIAL_MARKETPLACE_STATE, orders: [] };
    const parsed = JSON.parse(raw) as Partial<MarketplaceState>;
    if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.sellers)) {
      return { ...INITIAL_MARKETPLACE_STATE, orders: [] };
    }
    // Never restore the fabricated demo customer profile or demo payout history.
    const parsedProfile = parsed.customerProfile as CustomerProfile | undefined;
    const safeProfile: CustomerProfile =
      parsedProfile && parsedProfile.email !== LEGACY_DEMO_PROFILE_EMAIL
        ? {
            ...INITIAL_MARKETPLACE_STATE.customerProfile,
            ...parsedProfile,
            addresses: Array.isArray(parsedProfile.addresses) ? parsedProfile.addresses : [],
          }
        : { ...INITIAL_MARKETPLACE_STATE.customerProfile };
    const safePayouts = (Array.isArray(parsed.payouts) ? parsed.payouts : []).filter(
      (p) => p && !LEGACY_DEMO_PAYOUT_IDS.has(p.id)
    );
    // Never hydrate private orders or app_settings values from localStorage — always load from Supabase
    return {
      ...INITIAL_MARKETPLACE_STATE,
      ...parsed,
      customerProfile: safeProfile,
      payouts: safePayouts,
      supportPhone: DEFAULT_SUPPORT_PHONE,
      whatsappNumber: DEFAULT_SUPPORT_PHONE,
      supportEmail: undefined,
      returnShippingFee: DEFAULT_RETURN_SHIPPING_FEE,
      orders: [],
    };
  } catch {
    return { ...INITIAL_MARKETPLACE_STATE, orders: [] };
  }
}

export interface SellerFinancials {
  sellerId: string;
  shopName: string;
  ownerName: string;
  city: City;
  phone: string;
  address: string;
  shopImageUrl?: string;
  completedSales: number;
  pendingEscrowSales: number;
  commissionDeducted: number;
  netEarnedTotal: number;
  totalPaidOut: number;
  netBalanceOwed: number;
  unpaidCompletedOrderIds: string[];
  ordersCount: number;
}

export function getEffectiveUnitPrice(product: Product, quantity: number): {
  unitPrice: number;
  isWholesaleApplied: boolean;
} {
  if (
    product.wholesalePrice !== undefined &&
    product.wholesaleMinQty !== undefined &&
    quantity >= product.wholesaleMinQty
  ) {
    return { unitPrice: product.wholesalePrice, isWholesaleApplied: true };
  }
  return { unitPrice: product.retailPrice, isWholesaleApplied: false };
}

export function useMarketplaceStore() {
  const [state, setState] = useState<MarketplaceState>(loadInitialState);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [refundRequests, setRefundRequests] = useState<RefundRequest[]>([]);
  const [userRefundRequests, setUserRefundRequests] = useState<RefundRequest[]>([]);
  const [isLoadingRefunds, setIsLoadingRefunds] = useState(false);
  const [refundsError, setRefundsError] = useState<string | null>(null);
  const [isLoadingSupportSettings, setIsLoadingSupportSettings] = useState(false);
  const [supportSettingsError, setSupportSettingsError] = useState<string | null>(null);

  useEffect(() => {
    try {
      // Never cache private orders or public.app_settings values in localStorage
      const {
        supportPhone: _sp,
        whatsappNumber: _wn,
        supportEmail: _se,
        returnShippingFee: _rsf,
        ...localSlice
      } = state;
      void _sp;
      void _wn;
      void _se;
      void _rsf;
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ...localSlice, orders: [] })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const refreshProducts = useCallback(async () => {
    setIsLoadingProducts(true);
    setProductsError(null);
    try {
      const res = await fetchProductsFromSupabase();
      if (res.error) {
        setProductsError(res.error);
        return;
      }
      if (res.products) {
        const freshProducts = res.products;
        setState((prev) => ({
          ...prev,
          products: freshProducts,
          // Drop cart lines whose product no longer exists in the live catalog.
          cart: prev.cart.filter((ci) =>
            freshProducts.some((p) => p.id === ci.productId && !p.hidden)
          ),
        }));
      }
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  const refreshUserOrders = useCallback(async () => {
    setIsLoadingOrders(true);
    setOrdersError(null);
    try {
      const res = await fetchUserOrdersFromSupabase(state.defaultCommissionRate);
      if (res.error) {
        setOrdersError(res.error);
        setState((prev) => ({ ...prev, orders: [] }));
        return;
      }
      setState((prev) => ({ ...prev, orders: res.orders }));
    } finally {
      setIsLoadingOrders(false);
    }
  }, [state.defaultCommissionRate]);

  const refreshAdminOrders = useCallback(async () => {
    setIsLoadingOrders(true);
    setOrdersError(null);
    try {
      const res = await fetchAllOrdersFromSupabase(state.defaultCommissionRate);
      if (res.error) {
        setOrdersError(res.error);
        setState((prev) => ({ ...prev, orders: [] }));
        return;
      }
      setState((prev) => ({ ...prev, orders: res.orders }));
    } finally {
      setIsLoadingOrders(false);
    }
  }, [state.defaultCommissionRate]);

  const clearOrders = useCallback(() => {
    setOrdersError(null);
    setRefundsError(null);
    setRefundRequests([]);
    setUserRefundRequests([]);
    setState((prev) => ({ ...prev, orders: [] }));
  }, []);

  const refreshUserRefundRequests = useCallback(async () => {
    try {
      const res = await fetchUserRefundRequestsFromSupabase();
      if (res.error) {
        return;
      }
      setUserRefundRequests(res.requests);
    } catch {
      // Non-blocking for customer orders list
    }
  }, []);

  const refreshRefundRequests = useCallback(async () => {
    setIsLoadingRefunds(true);
    setRefundsError(null);
    try {
      const res = await fetchAllRefundRequestsFromSupabase();
      if (res.error) {
        setRefundsError(res.error);
        setRefundRequests([]);
        return;
      }
      setRefundRequests(res.requests);
    } finally {
      setIsLoadingRefunds(false);
    }
  }, []);

  const requestOrderRefund = useCallback(
    async (payload: {
      orderId: string;
      reason: string;
      details: string;
      policyAccepted: boolean;
      evidenceUrl?: string;
    }): Promise<RefundActionResult> => {
      const res = await submitRefundRequestToSupabase(payload);
      if (!res.ok) return res;
      const now = new Date().toISOString();
      if (res.request) {
        setUserRefundRequests((prev) => [res.request!, ...prev]);
      }
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((ord) =>
          ord.id === payload.orderId
            ? {
                ...ord,
                refundStatus: 'Requested',
                refundReason: payload.reason.trim(),
                refundRequestedAt: now,
                updatedAt: now,
              }
            : ord
        ),
      }));
      return res;
    },
    []
  );

  const approveRefundRequest = useCallback(
    async (
      requestId: string,
      orderId: string,
      adminNote = '',
      returnFeeDeducted = 0,
      netRefundAmount?: number
    ): Promise<RefundActionResult> => {
      const res = await approveRefundRequestInSupabase(
        requestId,
        orderId,
        adminNote,
        returnFeeDeducted,
        netRefundAmount
      );
      if (!res.ok) return res;
      const now = new Date().toISOString();
      setRefundRequests((prev) =>
        prev.map((req) =>
          req.id === requestId
            ? (res.request ?? {
                ...req,
                status: 'Refunded',
                adminNote,
                returnFeeDeducted,
                netRefundAmount,
                updatedAt: now,
              })
            : req
        )
      );
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((ord) =>
          ord.id === orderId
            ? {
                ...ord,
                status: 'Cancelled',
                escrowStatus: 'Refunded',
                refundStatus: 'Refunded',
                refundedAt: now,
                payoutStatus: 'Refunded',
                updatedAt: now,
              }
            : ord
        ),
      }));
      return res;
    },
    []
  );

  const rejectRefundRequest = useCallback(
    async (
      requestId: string,
      orderId: string,
      adminNote = ''
    ): Promise<RefundActionResult> => {
      const res = await rejectRefundRequestInSupabase(requestId, orderId, adminNote);
      if (!res.ok) return res;
      const now = new Date().toISOString();
      setRefundRequests((prev) =>
        prev.map((req) =>
          req.id === requestId ? (res.request ?? { ...req, status: 'Rejected', adminNote, updatedAt: now }) : req
        )
      );
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((ord) =>
          ord.id === orderId
            ? {
                ...ord,
                refundStatus: 'Rejected',
                updatedAt: now,
              }
            : ord
        ),
      }));
      return res;
    },
    []
  );

  const refreshAppSettings = useCallback(async () => {
    setIsLoadingSupportSettings(true);
    setSupportSettingsError(null);
    try {
      const res = await fetchAppSettingsFromSupabase();
      if (!res.ok || !res.settings) {
        setSupportSettingsError(res.error ?? 'Laguma guulaysan soo akhrinta public.app_settings.');
        return;
      }
      const { whatsappNumber, supportPhone, supportEmail, returnShippingFee } = res.settings;
      setState((prev) => ({
        ...prev,
        supportPhone:
          supportPhone && supportPhone.replace(/\D/g, '').length >= 7
            ? supportPhone
            : prev.supportPhone,
        whatsappNumber:
          whatsappNumber && whatsappNumber.replace(/\D/g, '').length >= 7
            ? whatsappNumber
            : prev.whatsappNumber,
        supportEmail: supportEmail ?? prev.supportEmail,
        returnShippingFee:
          returnShippingFee !== undefined && Number.isFinite(returnShippingFee) && returnShippingFee >= 0
            ? returnShippingFee
            : prev.returnShippingFee,
      }));
    } finally {
      setIsLoadingSupportSettings(false);
    }
  }, []);

  // Products and orders are loaded once the user signs in/up via App.tsx

  const getCommissionRate = useCallback(
    (categoryId: string): number => {
      const cat = state.categories.find((c) => c.id === categoryId);
      if (cat && typeof cat.commissionOverride === 'number' && !Number.isNaN(cat.commissionOverride)) {
        return cat.commissionOverride;
      }
      return state.defaultCommissionRate;
    },
    [state.categories, state.defaultCommissionRate]
  );

  // Cart Actions (quantities are clamped to live stock)
  const addToCart = useCallback((productId: string, quantity = 1) => {
    const addQty = Math.max(1, Math.floor(quantity));
    setState((prev) => {
      const product = prev.products.find((p) => p.id === productId);
      if (
        !product ||
        product.hidden ||
        product.status === 'Out of Stock' ||
        product.stock <= 0
      ) {
        return prev;
      }
      const existing = prev.cart.find((item) => item.productId === productId);
      const capped = Math.min((existing?.quantity ?? 0) + addQty, product.stock);
      if (existing) {
        return {
          ...prev,
          cart: prev.cart.map((item) =>
            item.productId === productId ? { ...item, quantity: capped } : item
          ),
        };
      }
      return {
        ...prev,
        cart: [...prev.cart, { productId, quantity: capped }],
      };
    });
  }, []);

  const updateCartQty = useCallback((productId: string, quantity: number) => {
    setState((prev) => {
      const product = prev.products.find((p) => p.id === productId);
      const removeLine = () => ({
        ...prev,
        cart: prev.cart.filter((item) => item.productId !== productId),
      });
      if (quantity <= 0 || !product) return removeLine();
      const capped = Math.min(Math.max(1, Math.floor(quantity)), product.stock);
      if (capped <= 0) return removeLine();
      return {
        ...prev,
        cart: prev.cart.map((item) =>
          item.productId === productId ? { ...item, quantity: capped } : item
        ),
      };
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter((item) => item.productId !== productId),
    }));
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, cart: [] }));
  }, []);

  // Checkout -> INSERT directly into Supabase public.orders (status='Sugaya', escrow_status='Held')
  const placeOrder = useCallback(
    async (payload: {
      customerName: string;
      customerPhone: string;
      city: City;
      deliveryAddress: string;
      deliveryInstructions: string;
      paymentMethod: PaymentMethod;
      mobileProvider?: 'Zaad' | 'eDahab';
      overrideItems?: Array<{ productId: string; quantity: number }>;
    }): Promise<OrderActionResult> => {
      const sourceItems = payload.overrideItems ?? state.cart;
      if (sourceItems.length === 0) {
        return { ok: false, error: 'Gaadhigaaga alaabtu waa madhan yahay.' };
      }

      const orderItems: OrderItem[] = [];
      let subtotal = 0;

      for (const ci of sourceItems) {
        const product = state.products.find((p) => p.id === ci.productId);
        if (!product || product.hidden) {
          return {
            ok: false,
            error: 'Alaabta la xushay mid baa lama helin. Fadlan dib u soo akhri bogga.',
          };
        }
        if (product.status === 'Out of Stock' || product.stock <= 0) {
          return { ok: false, error: `Alaabta "${product.name}" hadda waa dhammaatay.` };
        }
        const quantity = Math.floor(ci.quantity);
        if (!Number.isFinite(quantity) || quantity < 1) {
          return { ok: false, error: 'Tirada alaabta ma saxna.' };
        }
        if (quantity > product.stock) {
          return {
            ok: false,
            error: `Kaydka ku filan ma jiro alaabta "${product.name}" (hadda: ${product.stock}).`,
          };
        }
        const seller = state.sellers.find((s) => s.id === product.sellerId);
        const { unitPrice, isWholesaleApplied } = getEffectiveUnitPrice(product, quantity);
        const lineTotal = Number((unitPrice * quantity).toFixed(2));
        const rate = getCommissionRate(product.categoryId);
        const commissionAmount = Number(((lineTotal * rate) / 100).toFixed(2));
        const sellerNet = Number((lineTotal - commissionAmount).toFixed(2));

        subtotal += lineTotal;
        orderItems.push({
          productId: product.id,
          productName: product.name,
          sellerId: product.sellerId,
          shopName: seller?.shopName ?? 'Hada Dalbo',
          categoryId: product.categoryId,
          quantity,
          unitPrice,
          isWholesaleApplied,
          lineTotal,
          commissionRate: rate,
          commissionAmount,
          sellerNet,
        });
      }

      if (orderItems.length === 0) {
        return { ok: false, error: 'Alaabta la xushay lama helin. Fadlan dib u soo akhri bogga.' };
      }

      const deliveryFee = state.deliveryFee;
      const roundedSubtotal = Number(subtotal.toFixed(2));
      const totalAmount = Number((roundedSubtotal + deliveryFee).toFixed(2));

      const result = await insertOrderToSupabase({
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        city: payload.city,
        deliveryAddress: payload.deliveryAddress,
        deliveryInstructions: payload.deliveryInstructions,
        paymentMethod: payload.paymentMethod,
        mobileProvider: payload.mobileProvider,
        items: orderItems,
        subtotal: roundedSubtotal,
        deliveryFee,
        totalAmount,
      });

      if (!result.ok || !result.order) {
        return result;
      }

      const createdOrder = result.order;

      setState((prev) => ({
        ...prev,
        orders: [createdOrder, ...prev.orders],
        cart: payload.overrideItems ? prev.cart : [],
      }));

      // Stock is decremented atomically by the database trigger
      // public.enforce_order_integrity(); reload products to reflect live stock.
      void refreshProducts();

      return result;
    },
    [state.cart, state.products, state.sellers, state.deliveryFee, getCommissionRate, refreshProducts]
  );

  // Admin: Products CRUD — STRICT direct Supabase INSERT / UPDATE / DELETE on public.products
  const addProduct = useCallback(
    async (product: Omit<Product, 'id' | 'createdAt'>): Promise<ProductActionResult> => {
      const result = await insertProductToSupabase(product);
      if (!result.ok || !result.product) {
        return result;
      }
      setState((prev) => ({
        ...prev,
        products: [result.product!, ...prev.products],
      }));
      return result;
    },
    []
  );

  const updateProduct = useCallback(
    async (id: string, patch: Partial<Product>): Promise<ProductActionResult> => {
      const result = await updateProductInSupabase(id, patch);
      if (!result.ok || !result.product) {
        return result;
      }
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === id ? { ...p, ...patch, id: result.product!.id } : p
        ),
      }));
      return result;
    },
    []
  );

  const deleteProduct = useCallback(async (id: string): Promise<ProductActionResult> => {
    const result = await deleteProductInSupabase(id);
    if (!result.ok) {
      return result;
    }
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
      cart: prev.cart.filter((c) => c.productId !== id),
    }));
    return result;
  }, []);

  // Admin: Sellers CRUD
  const addSeller = useCallback((seller: Omit<Seller, 'id' | 'joinedAt'>) => {
    const newSeller: Seller = {
      ...seller,
      id: `sel-${Date.now()}`,
      joinedAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      sellers: [newSeller, ...prev.sellers],
    }));
    void dbSync.upsertSeller(newSeller);
  }, []);

  const updateSeller = useCallback((id: string, patch: Partial<Seller>) => {
    setState((prev) => ({
      ...prev,
      sellers: prev.sellers.map((s) => {
        if (s.id !== id) return s;
        const updated = { ...s, ...patch };
        void dbSync.upsertSeller(updated);
        return updated;
      }),
    }));
  }, []);

  // Admin: Order Status persisted directly to public.orders
  const updateOrderStatus = useCallback(
    async (orderId: string, newStatus: OrderStatus): Promise<OrderActionResult> => {
      let nextEscrow: Order['escrowStatus'] = 'Held';
      if (newStatus === 'Completed') nextEscrow = 'Released';
      else if (newStatus === 'Cancelled') nextEscrow = 'Refunded';

      const result = await updateOrderStatusInSupabase(orderId, newStatus, nextEscrow);
      if (!result.ok) {
        return result;
      }

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((order) => {
          if (order.id !== orderId) return order;
          let nextPayoutStatus: Order['payoutStatus'];
          if (newStatus === 'Completed') {
            nextPayoutStatus = order.payoutStatus === 'Paid' ? 'Paid' : 'Ready';
          } else if (newStatus === 'Cancelled') {
            nextPayoutStatus = 'Refunded';
          } else {
            nextPayoutStatus = 'Pending';
          }

          return {
            ...order,
            status: newStatus,
            escrowStatus: nextEscrow,
            payoutStatus: nextPayoutStatus,
            // Commission is snapshotted at order time by the database trigger;
            // always use the persisted items returned by Supabase.
            items: result.order?.items ?? order.items,
            updatedAt: result.order?.updatedAt ?? new Date().toISOString(),
          };
        }),
      }));

      return result;
    },
    []
  );

  const assignDriver = useCallback((orderId: string, driverId: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((order) => {
        if (order.id !== orderId) return order;
        const updatedOrder = {
          ...order,
          driverId: driverId || undefined,
          updatedAt: new Date().toISOString(),
        };
        void dbSync.upsertOrder(updatedOrder);
        return updatedOrder;
      }),
    }));
  }, []);

  // Admin: Finance, Commission & Support Contact Config
  const updateDefaultCommissionRate = useCallback((rate: number) => {
    const safeRate = Math.max(0, Math.min(50, Number(rate.toFixed(1))));
    setState((prev) => ({
      ...prev,
      defaultCommissionRate: safeRate,
    }));
  }, []);

  const updateSupportContacts = useCallback(
    async (payload: {
      supportPhone: string;
      whatsappNumber: string;
      supportEmail?: string;
      returnShippingFee?: number;
    }): Promise<{
      ok: boolean;
      supportPhone?: string;
      whatsappNumber?: string;
      supportEmail?: string;
      returnShippingFee?: number;
      displayPhone?: string;
      syncedToSupabase?: boolean;
      error?: string;
    }> => {
      const supportDigits = payload.supportPhone.replace(/\D/g, '');
      const whatsappDigits = payload.whatsappNumber.replace(/\D/g, '');

      if (supportDigits.length < 7 || supportDigits.length > 15) {
        return {
          ok: false,
          error: 'Fadlan geli lambar telefoon oo sax ah (tusaale: +252634617742).',
        };
      }
      if (whatsappDigits.length < 7 || whatsappDigits.length > 15) {
        return {
          ok: false,
          error: 'Fadlan geli lambar WhatsApp oo sax ah (tusaale: +252634617742).',
        };
      }

      let normalizedEmail: string | undefined;
      if (payload.supportEmail !== undefined) {
        const trimmedEmail = payload.supportEmail.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
          return {
            ok: false,
            error: 'Fadlan geli iimayl taageero oo sax ah (tusaale: taageero@hadadalbo.so).',
          };
        }
        normalizedEmail = trimmedEmail;
      }

      let normalizedReturnFee: number | undefined;
      if (payload.returnShippingFee !== undefined) {
        if (!Number.isFinite(payload.returnShippingFee) || payload.returnShippingFee < 0) {
          return {
            ok: false,
            error: 'Khidmadda celinta alaabta waa inay noqotaa tiro sax ah (0 ama ka badan).',
          };
        }
        normalizedReturnFee = Number(payload.returnShippingFee.toFixed(2));
      }

      const normalizedSupport = `+${supportDigits}`;
      const normalizedWhatsapp = `+${whatsappDigits}`;

      const syncResult = await saveSupportSettingsToSupabase({
        supportPhone: normalizedSupport,
        whatsappNumber: normalizedWhatsapp,
        supportEmail: normalizedEmail,
        returnShippingFee: normalizedReturnFee,
      });

      if (!syncResult.ok || !syncResult.settings) {
        return {
          ok: false,
          syncedToSupabase: false,
          error: syncResult.error ?? 'Kaydinta public.app_settings waa fashilantay.',
        };
      }

      const saved = syncResult.settings;
      setSupportSettingsError(null);
      setState((prev) => ({
        ...prev,
        supportPhone: saved.supportPhone || normalizedSupport,
        whatsappNumber: saved.whatsappNumber || normalizedWhatsapp,
        supportEmail: saved.supportEmail ?? normalizedEmail ?? prev.supportEmail,
        returnShippingFee:
          saved.returnShippingFee ?? normalizedReturnFee ?? prev.returnShippingFee,
      }));

      return {
        ok: true,
        supportPhone: saved.supportPhone || normalizedSupport,
        whatsappNumber: saved.whatsappNumber || normalizedWhatsapp,
        supportEmail: saved.supportEmail ?? normalizedEmail,
        returnShippingFee: saved.returnShippingFee ?? normalizedReturnFee,
        displayPhone: saved.whatsappNumber || normalizedWhatsapp,
        syncedToSupabase: true,
      };
    },
    []
  );

  const updateSupportPhone = useCallback(
    async (rawPhone: string) =>
      updateSupportContacts({ supportPhone: rawPhone, whatsappNumber: rawPhone }),
    [updateSupportContacts]
  );

  const updateCategoryCommission = useCallback((categoryId: string, override?: number) => {
    const safe =
      override === undefined || Number.isNaN(override)
        ? undefined
        : Math.max(0, Math.min(50, Number(override.toFixed(1))));
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => {
        if (c.id !== categoryId) return c;
        const updated = { ...c, commissionOverride: safe };
        void dbSync.upsertCategory(updated);
        return updated;
      }),
    }));
  }, []);

  const addCategory = useCallback((cat: Omit<Category, 'id'>) => {
    const newCat: Category = { ...cat, id: `cat-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      categories: [...prev.categories, newCat],
    }));
    void dbSync.upsertCategory(newCat);
  }, []);

  const updateCategory = useCallback((id: string, patch: Partial<Category>) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => {
        if (c.id !== id) return c;
        const updated = { ...c, ...patch };
        void dbSync.upsertCategory(updated);
        return updated;
      }),
    }));
  }, []);

  // Admin: Mark Seller Balance Paid ("Bixiyey")
  const markSellerPaid = useCallback(
    (sellerId: string, amount: number, orderIds: string[], method = 'Zaad Transfer') => {
      const seller = state.sellers.find((s) => s.id === sellerId);
      if (!seller || amount <= 0) return;
      const newPayout: PayoutRecord = {
        id: `PAY-${206 + state.payouts.length}`,
        sellerId,
        shopName: seller.shopName,
        amount: Number(amount.toFixed(2)),
        method,
        reference: `${method.startsWith('eDahab') ? 'ED' : 'ZD'}-${Math.floor(100000 + Math.random() * 899999)}`,
        paidAt: new Date().toISOString().slice(0, 10),
        orderIds,
      };
      setState((prev) => {
        const nextPayouts = [newPayout, ...prev.payouts];
        return {
          ...prev,
          payouts: nextPayouts,
          orders: prev.orders.map((ord) => {
            if (!orderIds.includes(ord.id)) return ord;
            const orderSellerIds = Array.from(new Set(ord.items.map((i) => i.sellerId)));
            const allSellersPaid = orderSellerIds.every((sid) =>
              nextPayouts.some((p) => p.sellerId === sid && p.orderIds.includes(ord.id))
            );
            const updatedOrder: Order = {
              ...ord,
              payoutStatus: allSellersPaid ? 'Paid' : 'Ready',
            };
            void dbSync.upsertOrder(updatedOrder);
            return updatedOrder;
          }),
        };
      });
      void dbSync.upsertPayout(newPayout);
    },
    [state.sellers, state.payouts.length]
  );

  // Customer Profile
  const updateCustomerProfile = useCallback((patch: Partial<CustomerProfile>) => {
    setState((prev) => ({
      ...prev,
      customerProfile: { ...prev.customerProfile, ...patch },
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_MARKETPLACE_STATE);
    void seedSupabaseDatabase(INITIAL_MARKETPLACE_STATE);
    void refreshProducts();
  }, [refreshProducts]);

  // Derived Seller Financials (automatically synchronized with orders & payouts)
  const sellerFinancials = useMemo<SellerFinancials[]>(() => {
    return state.sellers.map((seller) => {
      let completedSales = 0;
      let pendingEscrowSales = 0;
      let commissionDeducted = 0;
      let netEarnedTotal = 0;
      let ordersCount = 0;
      const paidOrderIds = new Set<string>();

      for (const p of state.payouts) {
        if (p.sellerId === seller.id) {
          p.orderIds.forEach((oid) => paidOrderIds.add(oid));
        }
      }

      const unpaidCompletedOrderIds: string[] = [];

      for (const ord of state.orders) {
        const matchingItems = ord.items.filter((i) => i.sellerId === seller.id);
        if (matchingItems.length === 0) continue;
        ordersCount += 1;

        if (ord.status === 'Cancelled') continue;

        const orderSellerSales = matchingItems.reduce((sum, i) => sum + i.lineTotal, 0);
        const orderSellerComm = matchingItems.reduce((sum, i) => sum + i.commissionAmount, 0);
        const orderSellerNet = matchingItems.reduce((sum, i) => sum + i.sellerNet, 0);

        if (ord.status === 'Completed') {
          completedSales += orderSellerSales;
          commissionDeducted += orderSellerComm;
          netEarnedTotal += orderSellerNet;
          if (!paidOrderIds.has(ord.id) && ord.payoutStatus !== 'Paid') {
            unpaidCompletedOrderIds.push(ord.id);
          }
        } else {
          pendingEscrowSales += orderSellerSales;
        }
      }

      const totalPaidOut = state.payouts
        .filter((p) => p.sellerId === seller.id)
        .reduce((sum, p) => sum + p.amount, 0);

      // Balance owed comes strictly from unpaid completed orders
      const unpaidBalance = state.orders
        .filter((o) => unpaidCompletedOrderIds.includes(o.id))
        .reduce((sum, o) => {
          const itemsNet = o.items
            .filter((i) => i.sellerId === seller.id)
            .reduce((s, i) => s + i.sellerNet, 0);
          return sum + itemsNet;
        }, 0);

      return {
        sellerId: seller.id,
        shopName: seller.shopName,
        ownerName: seller.ownerName,
        city: seller.city,
        phone: seller.phone,
        address: seller.address,
        shopImageUrl: seller.shopImageUrl,
        completedSales: Number(completedSales.toFixed(2)),
        pendingEscrowSales: Number(pendingEscrowSales.toFixed(2)),
        commissionDeducted: Number(commissionDeducted.toFixed(2)),
        netEarnedTotal: Number(netEarnedTotal.toFixed(2)),
        totalPaidOut: Number(totalPaidOut.toFixed(2)),
        netBalanceOwed: Number(unpaidBalance.toFixed(2)),
        unpaidCompletedOrderIds,
        ordersCount,
      };
    });
  }, [state.sellers, state.orders, state.payouts]);

  // Derived Admin KPIs
  const adminKpis = useMemo(() => {
    let totalSales = 0;
    let totalCommission = 0;
    let deliveryRevenue = 0;
    let heldEscrow = 0;
    let activeOrders = 0;

    for (const ord of state.orders) {
      if (ord.status !== 'Cancelled') {
        totalSales += ord.subtotal;
        deliveryRevenue += ord.deliveryFee;
      }
      if (ord.status === 'Completed') {
        totalCommission += ord.items.reduce((s, i) => s + i.commissionAmount, 0);
      }
      if (ord.escrowStatus === 'Held') {
        heldEscrow += ord.totalAmount;
      }
      if (ord.status !== 'Completed' && ord.status !== 'Cancelled') {
        activeOrders += 1;
      }
    }

    return {
      totalSales: Number(totalSales.toFixed(2)),
      totalCommission: Number(totalCommission.toFixed(2)),
      deliveryRevenue: Number(deliveryRevenue.toFixed(2)),
      heldEscrow: Number(heldEscrow.toFixed(2)),
      activeOrders,
      totalOrders: state.orders.length,
    };
  }, [state.orders]);

  return {
    state,
    adminKpis,
    sellerFinancials,
    isLoadingProducts,
    productsError,
    refreshProducts,
    isLoadingOrders,
    ordersError,
    refreshUserOrders,
    refreshAdminOrders,
    refundRequests,
    userRefundRequests,
    isLoadingRefunds,
    refundsError,
    refreshUserRefundRequests,
    refreshRefundRequests,
    requestOrderRefund,
    approveRefundRequest,
    rejectRefundRequest,
    isLoadingSupportSettings,
    supportSettingsError,
    refreshAppSettings,
    clearOrders,
    getCommissionRate,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    placeOrder,
    addProduct,
    updateProduct,
    deleteProduct,
    addSeller,
    updateSeller,
    updateOrderStatus,
    assignDriver,
    updateDefaultCommissionRate,
    updateSupportPhone,
    updateSupportContacts,
    updateCategoryCommission,
    addCategory,
    updateCategory,
    markSellerPaid,
    updateCustomerProfile,
    resetDemoData,
  };
}
