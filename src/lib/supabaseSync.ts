import { supabase } from './supabase';
import { fetchProductsFromSupabase } from './supabaseProducts';
import { Category, MarketplaceState, Order, PayoutRecord, Seller } from '../types';

export async function loadInitialProductsFromSupabase() {
  return fetchProductsFromSupabase();
}

export interface RemoteAppSettings {
  id: string;
  whatsappNumber: string;
  supportPhone: string;
  supportEmail?: string;
  returnShippingFee?: number;
  updatedAt?: string;
}

export interface AppSettingsResult {
  ok: boolean;
  settings?: RemoteAppSettings;
  error?: string;
}

function formatSupabaseError(error: {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}): string {
  const parts = [error.message || 'Supabase error'];
  if (error.code) parts.push(`[${error.code}]`);
  if (error.details) parts.push(error.details);
  if (error.hint) parts.push(`Hint: ${error.hint}`);
  return parts.join(' · ');
}

function mapAppSettingsRow(row: Record<string, unknown>): RemoteAppSettings {
  const rawFee = Number(row.return_shipping_fee);
  return {
    id: typeof row.id === 'string' ? row.id : 'default',
    whatsappNumber:
      typeof row.whatsapp_number === 'string' ? row.whatsapp_number.trim() : '',
    supportPhone:
      typeof row.support_phone === 'string' ? row.support_phone.trim() : '',
    supportEmail:
      typeof row.support_email === 'string' && row.support_email.trim()
        ? row.support_email.trim()
        : undefined,
    returnShippingFee:
      row.return_shipping_fee !== null &&
      row.return_shipping_fee !== undefined &&
      Number.isFinite(rawFee) &&
      rawFee >= 0
        ? rawFee
        : undefined,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : undefined,
  };
}

export async function fetchAppSettingsFromSupabase(): Promise<AppSettingsResult> {
  if (!supabase) {
    return { ok: false, error: 'Supabase client lama diyaarin.' };
  }
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('id, whatsapp_number, support_phone, support_email, return_shipping_fee, updated_at')
      .eq('id', 'default')
      .maybeSingle();

    if (error) {
      return { ok: false, error: formatSupabaseError(error) };
    }
    if (!data) {
      return {
        ok: false,
        error: "Safka id = 'default' lagama helin public.app_settings.",
      };
    }

    return {
      ok: true,
      settings: mapAppSettingsRow(data as Record<string, unknown>),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Khalad lama filaan ah.',
    };
  }
}

export async function saveSupportSettingsToSupabase(payload: {
  whatsappNumber: string;
  supportPhone: string;
  supportEmail?: string;
  returnShippingFee?: number;
}): Promise<AppSettingsResult> {
  if (!supabase) {
    return { ok: false, error: 'Supabase client lama diyaarin.' };
  }

  try {
    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
    if (sessionErr) {
      return { ok: false, error: formatSupabaseError(sessionErr) };
    }
    if (!sessionData.session) {
      return {
        ok: false,
        error: 'Fadlan marka hore soo gal akoonka Maamulka (Supabase Auth session lama helin).',
      };
    }

    const now = new Date().toISOString();
    const updateBody: Record<string, string | number> = {
      whatsapp_number: payload.whatsappNumber,
      support_phone: payload.supportPhone,
      updated_at: now,
    };
    if (payload.supportEmail !== undefined) {
      updateBody.support_email = payload.supportEmail;
    }
    if (
      payload.returnShippingFee !== undefined &&
      Number.isFinite(payload.returnShippingFee) &&
      payload.returnShippingFee >= 0
    ) {
      updateBody.return_shipping_fee = Number(payload.returnShippingFee.toFixed(2));
    }

    // 1) Try UPDATE WHERE id = 'default' first
    const { data: updatedRow, error: updateErr } = await supabase
      .from('app_settings')
      .update(updateBody)
      .eq('id', 'default')
      .select('id, whatsapp_number, support_phone, support_email, return_shipping_fee, updated_at')
      .maybeSingle();

    if (updateErr) {
      return { ok: false, error: formatSupabaseError(updateErr) };
    }

    if (updatedRow) {
      return {
        ok: true,
        settings: mapAppSettingsRow(updatedRow as Record<string, unknown>),
      };
    }

    // 2) If no row matched (empty table or missing 'default' row), try UPSERT
    const { data: upsertedRow, error: upsertErr } = await supabase
      .from('app_settings')
      .upsert(
        {
          id: 'default',
          ...updateBody,
        },
        { onConflict: 'id' }
      )
      .select('id, whatsapp_number, support_phone, support_email, return_shipping_fee, updated_at')
      .maybeSingle();

    if (upsertErr) {
      return { ok: false, error: formatSupabaseError(upsertErr) };
    }

    if (!upsertedRow) {
      return {
        ok: false,
        error:
          "Kaydintu waxay ku soo celisay 0 saf (public.app_settings WHERE id = 'default'). Fadlan hubi RLS policy-ga admin_users.",
      };
    }

    return {
      ok: true,
      settings: mapAppSettingsRow(upsertedRow as Record<string, unknown>),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Khalad lama filaan ah.',
    };
  }
}

// Keep non-product table sync non-blocking because those tables may still have strict RLS
export const dbSync = {
  async upsertSeller(seller: Seller) {
    if (!supabase) return;
    await supabase
      .from('sellers')
      .upsert({
        id: seller.id,
        owner_name: seller.ownerName,
        shop_name: seller.shopName,
        phone: seller.phone,
        city: seller.city,
      })
      .then(() => undefined, () => undefined);
  },
  async upsertCategory(category: Category) {
    if (!supabase) return;
    await supabase
      .from('categories')
      .upsert({
        id: category.id,
        name_so: category.name,
      })
      .then(() => undefined, () => undefined);
  },
  async upsertOrder(_order: Order) {
    // Handled strictly via src/lib/supabaseOrders.ts
  },
  async upsertPayout(_payout: PayoutRecord) {
    // Handled locally until public.payouts table is added
  },
  async upsertSettings(supportPhone: string, whatsappNumber?: string) {
    return saveSupportSettingsToSupabase({
      supportPhone,
      whatsappNumber: whatsappNumber ?? supportPhone,
    });
  },
};

export async function seedSupabaseDatabase(_state: MarketplaceState): Promise<void> {
  // Never overwrite live public.products rows on reset
}
