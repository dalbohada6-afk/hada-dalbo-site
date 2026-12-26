import { supabase, SUPABASE_URL } from './supabase';
import {
  formatSupabaseError,
  fromDbCategoryId,
  fromDbSellerId,
} from './supabaseProducts';
import { City, EscrowStatus, Order, OrderItem, OrderStatus, PaymentMethod, RefundStatus } from '../types';
import { ORDER_STATUS_SOMALI } from '../components/StatusUtils';

export interface OrderActionResult {
  ok: boolean;
  order?: Order;
  error?: string;
}

export interface FetchOrdersResult {
  orders: Order[];
  error?: string;
}

const VALID_CITIES: City[] = ['Hargeisa', 'Borama', 'Burco'];

function normalizeCity(raw: unknown): City {
  const s = String(raw ?? '').trim();
  const match = VALID_CITIES.find((c) => c.toLowerCase() === s.toLowerCase());
  return match ?? 'Hargeisa';
}

function normalizeStatusFromDb(raw: unknown): OrderStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  const map: Record<string, OrderStatus> = {
    pending: 'Pending',
    sugaya: 'Pending',
    confirmed: 'Confirmed',
    'la xaqiijiyey': 'Confirmed',
    processing: 'Processing',
    'la diyaarinayo': 'Processing',
    'ready for pickup': 'Ready for pickup',
    'diyaar u ah qaadis': 'Ready for pickup',
    'picked up': 'Picked up',
    'la qaaday': 'Picked up',
    'on the way': 'On the way',
    'jidka ku jira': 'On the way',
    delivered: 'Delivered',
    'la gaarsiiyey': 'Delivered',
    completed: 'Completed',
    dhammaystiran: 'Completed',
    cancelled: 'Cancelled',
    'la joojiyey': 'Cancelled',
    'la joojiyay': 'Cancelled',
  };
  return map[s] ?? 'Pending';
}

function normalizeEscrowFromDb(raw: unknown): EscrowStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'released' || s.includes('sii daayey')) return 'Released';
  if (s === 'refunded' || s.includes('soo celiyey')) return 'Refunded';
  return 'Held';
}

function normalizeRefundStatusFromDb(raw: unknown): RefundStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'requested' || s.includes('codsad')) return 'Requested';
  if (s === 'refunded' || s.includes('soo celiy')) return 'Refunded';
  if (s === 'rejected' || s.includes('diid')) return 'Rejected';
  return 'None';
}

function normalizePaymentMethod(raw: unknown): {
  paymentMethod: PaymentMethod;
  mobileProvider?: 'Zaad' | 'eDahab';
} {
  const s = String(raw ?? '');
  const lower = s.toLowerCase();
  if (lower.includes('cash')) {
    return { paymentMethod: 'Cash on Delivery' };
  }
  if (lower.includes('edahab')) {
    return { paymentMethod: 'Mobile Money (Zaad / eDahab)', mobileProvider: 'eDahab' };
  }
  if (lower.includes('zaad')) {
    return { paymentMethod: 'Mobile Money (Zaad / eDahab)', mobileProvider: 'Zaad' };
  }
  return { paymentMethod: 'Mobile Money (Zaad / eDahab)' };
}

// Rows written by the enforce_order_integrity trigger store canonical DB ids
// (e.g. seller_id "1", category_id "5"); older rows store local ids
// (e.g. "sel-mohamed", "cat-food"). Normalize both shapes to local ids.
function normalizeItemSellerId(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return 'sel-mohamed';
  const s = String(raw).trim();
  return /^\d+$/.test(s) ? fromDbSellerId(s) : s;
}

function normalizeItemCategoryId(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return 'cat-fashion';
  const s = String(raw).trim();
  return /^\d+$/.test(s) ? fromDbCategoryId(s) : s;
}

function parseDbItems(raw: unknown, defaultCommissionRate = 10): OrderItem[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];

  return list.map((entry, idx) => {
    const obj = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const quantity = Math.max(1, Number(obj.quantity ?? obj.qty ?? 1) || 1);
    const unitPrice = Number(obj.unit_price ?? obj.unitPrice ?? obj.price ?? 0) || 0;
    const lineTotal =
      obj.line_total !== undefined || obj.lineTotal !== undefined
        ? Number(obj.line_total ?? obj.lineTotal) || 0
        : Number((unitPrice * quantity).toFixed(2));
    const commissionRate = Number(obj.commission_rate ?? obj.commissionRate ?? defaultCommissionRate);
    const commissionAmount =
      obj.commission_amount !== undefined || obj.commissionAmount !== undefined
        ? Number(obj.commission_amount ?? obj.commissionAmount) || 0
        : Number(((lineTotal * commissionRate) / 100).toFixed(2));
    const sellerNet =
      obj.seller_net !== undefined || obj.sellerNet !== undefined
        ? Number(obj.seller_net ?? obj.sellerNet) || 0
        : Number((lineTotal - commissionAmount).toFixed(2));

    return {
      productId: String(obj.product_id ?? obj.productId ?? `item-${idx}`),
      productName: String(obj.product_name ?? obj.productName ?? obj.name ?? 'Alaab'),
      sellerId: normalizeItemSellerId(obj.seller_id ?? obj.sellerId),
      shopName: String(obj.shop_name ?? obj.shopName ?? 'Hada Dalbo'),
      categoryId: normalizeItemCategoryId(obj.category_id ?? obj.categoryId),
      quantity,
      unitPrice,
      isWholesaleApplied: Boolean(obj.is_wholesale_applied ?? obj.isWholesaleApplied ?? false),
      lineTotal,
      commissionRate,
      commissionAmount,
      sellerNet,
    };
  });
}

export function mapDbOrderRowToOrder(
  row: Record<string, unknown>,
  defaultCommissionRate = 10
): Order {
  const status = normalizeStatusFromDb(row.status);
  const escrowStatus = normalizeEscrowFromDb(row.escrow_status);
  const { paymentMethod, mobileProvider } = normalizePaymentMethod(row.payment_method);
  const items = parseDbOrderItems(row.items, defaultCommissionRate);
  const itemsSubtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const deliveryFee = Number(row.delivery_fee ?? 0) || 0;
  const subtotal =
    row.subtotal !== null && row.subtotal !== undefined
      ? Number(row.subtotal) || 0
      : Number(itemsSubtotal.toFixed(2));
  const totalAmount =
    row.total_amount !== null && row.total_amount !== undefined
      ? Number(row.total_amount) || 0
      : Number((subtotal + deliveryFee).toFixed(2));
  const address = String(row.delivery_address ?? row.address ?? '');
  const city = normalizeCity(row.delivery_city ?? row.city);
  const createdAt = row.created_at ? String(row.created_at) : new Date().toISOString();
  const updatedAt = row.updated_at ? String(row.updated_at) : createdAt;

  let payoutStatus: Order['payoutStatus'] = 'Pending';
  if (status === 'Completed') payoutStatus = 'Ready';
  else if (status === 'Cancelled') payoutStatus = 'Refunded';

  return {
    id: String(row.id),
    orderCode: row.order_code ? String(row.order_code) : undefined,
    userId: row.user_id ? String(row.user_id) : row.customer_id ? String(row.customer_id) : undefined,
    customerName: String(row.customer_name ?? 'Macmiil'),
    customerPhone: String(row.customer_phone ?? ''),
    city,
    deliveryAddress: address,
    deliveryInstructions: String(row.delivery_instructions ?? ''),
    paymentMethod,
    mobileProvider,
    items,
    subtotal,
    deliveryFee,
    totalAmount,
    status,
    escrowStatus,
    refundStatus: normalizeRefundStatusFromDb(row.refund_status),
    refundReason: row.refund_reason ? String(row.refund_reason) : undefined,
    refundRequestedAt: row.refund_requested_at ? String(row.refund_requested_at) : undefined,
    refundedAt: row.refunded_at ? String(row.refunded_at) : undefined,
    createdAt,
    updatedAt,
    payoutStatus,
  };
}

function parseDbOrderItems(raw: unknown, defaultCommissionRate = 10): OrderItem[] {
  return parseDbItems(raw, defaultCommissionRate);
}

export async function insertOrderToSupabase(payload: {
  customerName: string;
  customerPhone: string;
  city: City;
  deliveryAddress: string;
  deliveryInstructions: string;
  paymentMethod: PaymentMethod;
  mobileProvider?: 'Zaad' | 'eDahab';
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
}): Promise<OrderActionResult> {
  if (!supabase) {
    return {
      ok: false,
      error: 'Supabase lama xidhin. Fadlan hubi habaynta VITE_SUPABASE_URL.',
    };
  }

  try {
    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
    const sessionUserId = sessionData.session?.user?.id;
    if (sessionErr || !sessionUserId) {
      return {
        ok: false,
        error: sessionErr
          ? formatSupabaseError(sessionErr)
          : 'Fadlan marka hore soo gal akoonkaaga si aad dalab u dirto.',
      };
    }

    const dbItems = payload.items.map((item) => ({
      product_id: item.productId,
      name: item.productName,
      product_name: item.productName,
      quantity: item.quantity,
      price: item.unitPrice,
      unit_price: item.unitPrice,
      line_total: item.lineTotal,
      seller_id: item.sellerId,
      shop_name: item.shopName,
      category_id: item.categoryId,
      is_wholesale_applied: item.isWholesaleApplied,
      commission_rate: item.commissionRate,
      commission_amount: item.commissionAmount,
      seller_net: item.sellerNet,
    }));

    const paymentLabel =
      payload.paymentMethod === 'Cash on Delivery'
        ? 'Cash on Delivery'
        : `Mobile Money (${payload.mobileProvider ?? 'Zaad'})`;

    // The database trigger public.enforce_order_integrity() re-validates and
    // recomputes items, subtotal, delivery fee, total, status and escrow from
    // the live products/categories tables, so these values are display hints.
    const insertRow = {
      customer_id: sessionUserId,
      user_id: sessionUserId,
      customer_name: payload.customerName,
      customer_phone: payload.customerPhone,
      delivery_city: payload.city,
      delivery_address: payload.deliveryAddress,
      delivery_instructions: payload.deliveryInstructions,
      payment_method: paymentLabel,
      subtotal: Number(payload.subtotal),
      total_amount: Number(payload.totalAmount),
      delivery_fee: Number(payload.deliveryFee),
      items: dbItems,
      status: 'Sugaya',
      escrow_status: 'Held',
      refund_status: 'None',
    };

    const { data, error } = await supabase
      .from('orders')
      .insert(insertRow)
      .select('*')
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: formatSupabaseError(error),
      };
    }

    if (!data) {
      return {
        ok: false,
        error:
          'INSERT public.orders returned 0 rows (check SELECT/INSERT RLS policies on public.orders).',
      };
    }

    return {
      ok: true,
      order: mapDbOrderRowToOrder(data as Record<string, unknown>),
    };
  } catch (err) {
    return {
      ok: false,
      error: `Xidhiidhka Supabase (${SUPABASE_URL}) waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}

export async function fetchUserOrdersFromSupabase(
  defaultCommissionRate = 10
): Promise<FetchOrdersResult> {
  if (!supabase) {
    return {
      orders: [],
      error: 'Supabase lama xidhin.',
    };
  }

  try {
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return { orders: [] };
    }

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', userData.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return {
        orders: [],
        error: `Akhriyidda dalabyadaada waa fashilantay: ${formatSupabaseError(error)}`,
      };
    }

    return {
      orders: (data ?? []).map((row) =>
        mapDbOrderRowToOrder(row as Record<string, unknown>, defaultCommissionRate)
      ),
    };
  } catch (err) {
    return {
      orders: [],
      error: `Xidhiidhka Supabase waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}

export async function fetchAllOrdersFromSupabase(
  defaultCommissionRate = 10
): Promise<FetchOrdersResult> {
  if (!supabase) {
    return {
      orders: [],
      error: 'Supabase lama xidhin.',
    };
  }

  try {
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return {
        orders: [],
        error: 'Kalfadhigaaga Maamulka ma furna.',
      };
    }

    const { data: adminRow, error: adminErr } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', userData.user.id)
      .maybeSingle();

    if (adminErr || !adminRow || String(adminRow.user_id) !== userData.user.id) {
      return {
        orders: [],
        error: 'Akoonkan kuma jiro public.admin_users.',
      };
    }

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return {
        orders: [],
        error: `Akhriyidda public.orders waa fashilantay: ${formatSupabaseError(error)}`,
      };
    }

    return {
      orders: (data ?? []).map((row) =>
        mapDbOrderRowToOrder(row as Record<string, unknown>, defaultCommissionRate)
      ),
    };
  } catch (err) {
    return {
      orders: [],
      error: `Xidhiidhka Supabase waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}

export async function updateOrderStatusInSupabase(
  orderId: string,
  newStatus: OrderStatus,
  nextEscrow: EscrowStatus
): Promise<OrderActionResult> {
  if (!supabase) {
    return { ok: false, error: 'Supabase lama xidhin.' };
  }

  const numericId = Number(orderId);
  if (!Number.isFinite(numericId)) {
    return {
      ok: false,
      error: `ID-ga dalabka (${orderId}) ma aha number sax ah oo ku jira public.orders.`,
    };
  }

  try {
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return { ok: false, error: 'Fadlan mar kale soo gal akoonka Maamulka.' };
    }

    const { data: adminRow, error: adminErr } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', userData.user.id)
      .maybeSingle();

    if (adminErr || !adminRow || String(adminRow.user_id) !== userData.user.id) {
      return {
        ok: false,
        error: 'Akoonkan ma laha xuquuq uu ku beddelo xaaladda dalabka.',
      };
    }

    const { data, error } = await supabase
      .from('orders')
      .update({
        status: ORDER_STATUS_SOMALI[newStatus],
        escrow_status: nextEscrow,
        updated_at: new Date().toISOString(),
      })
      .eq('id', numericId)
      .select('*')
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: `UPDATE public.orders waa fashilmay: ${formatSupabaseError(error)}`,
      };
    }

    if (!data) {
      return {
        ok: false,
        error: `UPDATE public.orders (ID #${numericId}) wuxuu soo celiyey 0 rows. Hubi RLS policy-ga UPDATE ee public.orders.`,
      };
    }

    return {
      ok: true,
      order: mapDbOrderRowToOrder(data as Record<string, unknown>),
    };
  } catch (err) {
    return {
      ok: false,
      error: `Xidhiidhka Supabase waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}
