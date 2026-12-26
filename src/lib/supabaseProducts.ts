import { supabase, SUPABASE_URL } from './supabase';
import { City, Product, ProductStatus, ProductVisualKey } from '../types';
import { IMAGE_ASSETS } from '../data/seed';

export interface SupabaseErrorDetail {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
}

export interface ProductActionResult {
  ok: boolean;
  product?: Product;
  error?: string;
  imageError?: string;
}

export const SELLER_MAP: Array<{ localId: string; dbId: number; city: City }> = [
  { localId: 'sel-mohamed', dbId: 1, city: 'Hargeisa' },
  { localId: 'sel-techhub', dbId: 2, city: 'Hargeisa' },
  { localId: 'sel-borama', dbId: 3, city: 'Borama' },
  { localId: 'sel-burco', dbId: 4, city: 'Burco' },
  { localId: 'sel-sahra', dbId: 5, city: 'Hargeisa' },
];

// Category IDs must match the live public.categories table:
// 3 = Alaabta Guriga (home), 4 = Jewellery & Accessories.
export const CATEGORY_MAP: Array<{ localId: string; dbId: number }> = [
  { localId: 'cat-fashion', dbId: 1 },
  { localId: 'cat-electronics', dbId: 2 },
  { localId: 'cat-home', dbId: 3 },
  { localId: 'cat-jewellery', dbId: 4 },
  { localId: 'cat-food', dbId: 5 },
  { localId: 'cat-beauty', dbId: 6 },
  { localId: 'cat-education', dbId: 7 },
  { localId: 'cat-construction', dbId: 8 },
  { localId: 'cat-kids', dbId: 9 },
];

export const GROUP_MAP: Array<{ localId: string; dbId: number; label: string }> = [
  { localId: 'grp-surwaal-jeans', dbId: 1, label: 'Surwaal Jeans Classic (Cotton 100%)' },
  { localId: 'grp-charger-65w', dbId: 2, label: 'Telefoon Charger Original 65W USB-C' },
];

export function toDbSellerId(localId: string): number {
  const mapped = SELLER_MAP.find((s) => s.localId === localId);
  if (mapped) return mapped.dbId;
  const parsed = parseInt(localId, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function fromDbSellerId(dbId: number | string | null | undefined): string {
  const num = Number(dbId);
  const mapped = SELLER_MAP.find((s) => s.dbId === num);
  return mapped ? mapped.localId : String(dbId ?? 'sel-mohamed');
}

export function toDbCategoryId(localId: string): number {
  const mapped = CATEGORY_MAP.find((c) => c.localId === localId);
  if (mapped) return mapped.dbId;
  const parsed = parseInt(localId, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function fromDbCategoryId(dbId: number | string | null | undefined): string {
  const num = Number(dbId);
  const mapped = CATEGORY_MAP.find((c) => c.dbId === num);
  return mapped ? mapped.localId : String(dbId ?? 'cat-fashion');
}

export function toDbGroupId(value?: string): number | null {
  if (!value || !value.trim()) return null;
  const clean = value.trim();
  const mapped = GROUP_MAP.find((g) => g.localId === clean);
  if (mapped) return mapped.dbId;
  const parsed = parseInt(clean, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function fromDbGroupId(dbId: number | string | null | undefined): {
  id?: string;
  label?: string;
} {
  if (dbId === null || dbId === undefined || dbId === '') return {};
  const num = Number(dbId);
  const mapped = GROUP_MAP.find((g) => g.dbId === num);
  if (mapped) return { id: mapped.localId, label: mapped.label };
  return { id: String(dbId), label: `Group #${dbId}` };
}

function getFallbackVisual(categoryId: string, name: string): {
  imageUrl?: string;
  visualKey?: ProductVisualKey;
} {
  const n = name.toLowerCase();
  if (n.includes('jeans') || n.includes('surwaal')) {
    return { imageUrl: IMAGE_ASSETS.jeans, visualKey: 'jeans' };
  }
  if (n.includes('charger') || n.includes('dajiye')) {
    return { imageUrl: IMAGE_ASSETS.charger, visualKey: 'charger' };
  }
  if (n.includes('kabo') || n.includes('kabaha') || n.includes('shoe')) {
    return { imageUrl: IMAGE_ASSETS.shoes, visualKey: 'shoes' };
  }
  if (n.includes('kildhi') || n.includes('shaah') || n.includes('kettle')) {
    return { imageUrl: IMAGE_ASSETS.kettle, visualKey: 'kettle' };
  }
  if (n.includes('dahab') || n.includes('silsilad') || n.includes('jinjin')) {
    return { imageUrl: IMAGE_ASSETS.jewellery, visualKey: 'jewellery' };
  }
  if (categoryId === 'cat-food') return { visualKey: 'dates' };
  if (categoryId === 'cat-beauty') return { visualKey: 'perfume' };
  if (categoryId === 'cat-education') return { visualKey: 'notebook' };
  if (categoryId === 'cat-construction') return { visualKey: 'drill' };
  if (categoryId === 'cat-kids') return { visualKey: 'toys' };
  return {};
}

export function formatSupabaseError(err: unknown): string {
  if (!err) return 'Khalad aan la garanayn ayaa ka dhacay Supabase.';
  if (typeof err === 'string') return err;
  const e = err as SupabaseErrorDetail;
  const parts: string[] = [];
  if (e.message) parts.push(e.message);
  if (e.code) parts.push(`Code: ${e.code}`);
  if (e.details) parts.push(`Details: ${e.details}`);
  if (e.hint) parts.push(`Hint: ${e.hint}`);
  return parts.length > 0 ? parts.join(' · ') : 'Khalad Supabase ah ayaa dhacay.';
}

async function requireAuthenticatedAdminSession(): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!supabase) {
    return {
      ok: false,
      error: 'Supabase lama xidhin. Hubi in VITE_SUPABASE_URL iyo VITE_SUPABASE_PUBLISHABLE_KEY ay ku jiraan .env.local.',
    };
  }

  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    return {
      ok: false,
      error: 'Fadlan marka hore ku soo gal akoonkaaga si aad u maamusho alaabta iyo sawirrada.',
    };
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    return {
      ok: false,
      error: 'Kalfadhigaaga waa dhacay. Fadlan mar kale soo gal.',
    };
  }

  const { data: adminRow, error: adminErr } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (adminErr || !adminRow || String(adminRow.user_id) !== userData.user.id) {
    return {
      ok: false,
      error: 'Akoonkan kuma jiro public.admin_users mana laha xuquuq uu wax kaga beddelo alaabta.',
    };
  }

  return { ok: true };
}

export function mapDbProductRowToProduct(
  row: Record<string, unknown>,
  imageByProductId?: Map<string, string>,
  fallbackImage?: string
): Product {
  const idStr = String(row.id);
  const sellerLocalId = fromDbSellerId(row.seller_id as number);
  const sellerInfo = SELLER_MAP.find((s) => s.localId === sellerLocalId);
  const categoryLocalId = fromDbCategoryId(row.category_id as number);
  const groupInfo = fromDbGroupId(row.group_id as number | null);
  const name = String(row.name_so ?? row.name ?? 'Alaab');
  const rawStatus = String(row.status ?? 'available').toLowerCase();
  const status: ProductStatus =
    rawStatus === 'out_of_stock' || rawStatus === 'out of stock'
      ? 'Out of Stock'
      : 'Available';

  const dbImage = imageByProductId?.get(idStr);
  const fallback = getFallbackVisual(categoryLocalId, name);
  const finalImageUrl = dbImage || fallbackImage || (row.image_url ? String(row.image_url) : fallback.imageUrl);

  return {
    id: idStr,
    name,
    categoryId: categoryLocalId,
    comparisonGroupId: groupInfo.id,
    comparisonGroupLabel: groupInfo.label,
    description: String(row.description_so ?? row.description ?? ''),
    imageUrl: finalImageUrl,
    visualKey: fallback.visualKey,
    retailPrice: Number(row.retail_price ?? 0),
    wholesalePrice:
      row.wholesale_price === null || row.wholesale_price === undefined
        ? undefined
        : Number(row.wholesale_price),
    wholesaleMinQty:
      row.min_wholesale_qty === null || row.min_wholesale_qty === undefined
        ? undefined
        : Number(row.min_wholesale_qty),
    stock: Number(row.stock_qty ?? row.stock ?? 0),
    sellerId: sellerLocalId,
    location: sellerInfo?.city ?? 'Hargeisa',
    status,
    hidden: Boolean(row.is_hidden ?? row.hidden ?? false),
    isFeatured: true,
    isNewArrival: true,
    isSpecialOffer: row.wholesale_price !== null && row.wholesale_price !== undefined,
    createdAt: row.created_at ? String(row.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10),
  };
}

export async function fetchProductsFromSupabase(): Promise<{
  products: Product[] | null;
  error?: string;
}> {
  if (!supabase) {
    return {
      products: null,
      error: 'Supabase lama xidhin (VITE_SUPABASE_URL ama VITE_SUPABASE_PUBLISHABLE_KEY ayaa maqan).',
    };
  }

  try {
    const { data: prodRows, error: prodErr } = await supabase
      .from('products')
      .select('*')
      .order('id', { ascending: false });

    if (prodErr) {
      return {
        products: null,
        error: `Akhriyidda public.products (${SUPABASE_URL}) waa fashilantay: ${formatSupabaseError(prodErr)}`,
      };
    }

    const imageByProductId = new Map<string, string>();
    const { data: imgRows } = await supabase
      .from('product_images')
      .select('product_id, image_url, sort_order')
      .order('sort_order', { ascending: true });

    if (Array.isArray(imgRows)) {
      for (const r of imgRows) {
        const pid = String(r.product_id);
        if (!imageByProductId.has(pid) && r.image_url) {
          imageByProductId.set(pid, String(r.image_url));
        }
      }
    }

    const products = (prodRows ?? []).map((row) =>
      mapDbProductRowToProduct(row as Record<string, unknown>, imageByProductId)
    );

    return { products };
  } catch (err) {
    return {
      products: null,
      error: `Xidhiidhka Supabase (${SUPABASE_URL}) waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}

export async function insertProductToSupabase(
  product: Omit<Product, 'id' | 'createdAt'>
): Promise<ProductActionResult> {
  const authCheck = await requireAuthenticatedAdminSession();
  if (!authCheck.ok) {
    return { ok: false, error: authCheck.error };
  }
  if (!supabase) {
    return {
      ok: false,
      error: 'Supabase lama xidhin. Hubi in VITE_SUPABASE_URL iyo VITE_SUPABASE_PUBLISHABLE_KEY ay ku jiraan .env.local.',
    };
  }

  const minWholesaleQty =
    typeof product.wholesaleMinQty === 'number' &&
    Number.isFinite(product.wholesaleMinQty) &&
    product.wholesaleMinQty >= 1
      ? Math.round(product.wholesaleMinQty)
      : product.wholesalePrice !== undefined
      ? 5
      : 1;

  const payload = {
    seller_id: toDbSellerId(product.sellerId),
    category_id: toDbCategoryId(product.categoryId),
    group_id: toDbGroupId(product.comparisonGroupId),
    name_so: product.name,
    description_so: product.description,
    retail_price: product.retailPrice,
    wholesale_price: product.wholesalePrice ?? null,
    min_wholesale_qty: minWholesaleQty,
    stock_qty: product.stock,
    is_hidden: product.hidden,
    status: product.status === 'Out of Stock' ? 'out_of_stock' : 'available',
  };

  let data: Record<string, unknown> | null = null;
  try {
    const res = await supabase
      .from('products')
      .insert(payload)
      .select('*')
      .single();

    if (res.error || !res.data) {
      return {
        ok: false,
        error: `INSERT public.products (${SUPABASE_URL}) waa fashilmay: ${formatSupabaseError(res.error)}`,
      };
    }
    data = res.data as Record<string, unknown>;
  } catch (err) {
    return {
      ok: false,
      error: `Xidhiidhka Supabase (${SUPABASE_URL}) waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }

  let imageError: string | undefined;
  const trimmedImage = product.imageUrl?.trim();
  if (trimmedImage) {
    const imgRes = await supabase.from('product_images').insert({
      product_id: data.id,
      image_url: trimmedImage,
      sort_order: 0,
    });
    if (imgRes.error) {
      imageError = `Alaabta waa la geliyey public.products (ID #${data.id}), laakiin INSERT public.product_images waa fashilmay: ${formatSupabaseError(imgRes.error)}`;
    }
  }

  const mapped = mapDbProductRowToProduct(
    data as Record<string, unknown>,
    undefined,
    trimmedImage || undefined
  );
  mapped.location = product.location;
  mapped.isFeatured = product.isFeatured;
  mapped.isNewArrival = product.isNewArrival;
  mapped.isSpecialOffer = product.isSpecialOffer;

  return { ok: true, product: mapped, imageError };
}

export async function updateProductInSupabase(
  id: string,
  patch: Partial<Product>
): Promise<ProductActionResult> {
  const authCheck = await requireAuthenticatedAdminSession();
  if (!authCheck.ok) {
    return { ok: false, error: authCheck.error };
  }
  if (!supabase) {
    return {
      ok: false,
      error: 'Supabase lama xidhin. Hubi VITE_SUPABASE_URL iyo VITE_SUPABASE_PUBLISHABLE_KEY.',
    };
  }

  const numericId = parseInt(id, 10);
  if (!Number.isFinite(numericId)) {
    return {
      ok: false,
      error: `ID-ga alaabta (${id}) ma aha number sax ah oo ku jira public.products. Fadlan marka hore "Dib u soo akhri" ku dhufo.`,
    };
  }

  const dbPatch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.sellerId !== undefined) dbPatch.seller_id = toDbSellerId(patch.sellerId);
  if (patch.categoryId !== undefined) dbPatch.category_id = toDbCategoryId(patch.categoryId);
  if (patch.comparisonGroupId !== undefined) dbPatch.group_id = toDbGroupId(patch.comparisonGroupId);
  if (patch.name !== undefined) dbPatch.name_so = patch.name;
  if (patch.description !== undefined) dbPatch.description_so = patch.description;
  if (patch.retailPrice !== undefined) dbPatch.retail_price = patch.retailPrice;
  if ('wholesalePrice' in patch) {
    dbPatch.wholesale_price = patch.wholesalePrice ?? null;
    if (patch.wholesalePrice === undefined) {
      dbPatch.min_wholesale_qty = 1;
    }
  }
  if ('wholesaleMinQty' in patch) {
    dbPatch.min_wholesale_qty =
      typeof patch.wholesaleMinQty === 'number' &&
      Number.isFinite(patch.wholesaleMinQty) &&
      patch.wholesaleMinQty >= 1
        ? Math.round(patch.wholesaleMinQty)
        : 1;
  }
  if (patch.stock !== undefined) dbPatch.stock_qty = patch.stock;
  if (patch.hidden !== undefined) dbPatch.is_hidden = patch.hidden;
  if (patch.status !== undefined) {
    dbPatch.status = patch.status === 'Out of Stock' ? 'out_of_stock' : 'available';
  }

  let data: Record<string, unknown> | null = null;
  try {
    const { data: updatedRow, error } = await supabase
      .from('products')
      .update(dbPatch)
      .eq('id', numericId)
      .select('*')
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: `UPDATE public.products (${SUPABASE_URL}) waa fashilmay: ${formatSupabaseError(error)}`,
      };
    }

    if (!updatedRow) {
      const { data: existingRow, error: checkErr } = await supabase
        .from('products')
        .select('id')
        .eq('id', numericId)
        .maybeSingle();

      if (checkErr) {
        return {
          ok: false,
          error: `UPDATE public.products (ID #${numericId}) wax row ah ma beddelin (0 rows): ${formatSupabaseError(checkErr)}`,
        };
      }

      if (!existingRow) {
        return {
          ok: false,
          error: `Alaabta ID #${numericId} lagama helin public.products (waa la tirtiray ama waa ID duug ah). Fadlan ku dhufo "Dib u soo akhri".`,
        };
      }

      return {
        ok: false,
        error: `UPDATE public.products (ID #${numericId}) wuxuu soo celiyey 0 rows sababtoo ah RLS policy-ga UPDATE uma furna akoonkaaga (hubi in user_id-gaagu ku jiro public.admin_users).`,
      };
    }

    data = updatedRow as Record<string, unknown>;
  } catch (err) {
    return {
      ok: false,
      error: `Xidhiidhka Supabase (${SUPABASE_URL}) waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }

  let imageError: string | undefined;
  if ('imageUrl' in patch && patch.imageUrl?.trim()) {
    const trimmed = patch.imageUrl.trim();
    try {
      const { data: existingImgs, error: imgSelectErr } = await supabase
        .from('product_images')
        .select('id')
        .eq('product_id', numericId)
        .order('sort_order', { ascending: true })
        .limit(1);

      if (imgSelectErr) {
        imageError = `Akhriyidda public.product_images waa fashilantay: ${formatSupabaseError(imgSelectErr)}`;
      } else if (existingImgs && existingImgs.length > 0) {
        const updImg = await supabase
          .from('product_images')
          .update({ image_url: trimmed })
          .eq('id', existingImgs[0].id)
          .select('id')
          .maybeSingle();
        if (updImg.error) {
          imageError = `UPDATE public.product_images waa fashilmay: ${formatSupabaseError(updImg.error)}`;
        } else if (!updImg.data) {
          imageError = `UPDATE public.product_images (product #${numericId}) wuxuu soo celiyey 0 rows (hubi RLS policy-ga UPDATE ee product_images).`;
        }
      } else {
        const insImg = await supabase
          .from('product_images')
          .insert({
            product_id: numericId,
            image_url: trimmed,
            sort_order: 0,
          })
          .select('id')
          .maybeSingle();
        if (insImg.error) {
          imageError = `INSERT public.product_images waa fashilmay: ${formatSupabaseError(insImg.error)}`;
        }
      }
    } catch (imgErr) {
      imageError = `Cusboonaysiinta sawirka (product_images) waa fashilantay: ${formatSupabaseError(imgErr)}`;
    }
  }

  const mapped = mapDbProductRowToProduct(
    data,
    undefined,
    patch.imageUrl?.trim() || undefined
  );

  return { ok: true, product: mapped, imageError };
}

export async function deleteProductInSupabase(id: string): Promise<ProductActionResult> {
  const authCheck = await requireAuthenticatedAdminSession();
  if (!authCheck.ok) {
    return { ok: false, error: authCheck.error };
  }
  if (!supabase) {
    return {
      ok: false,
      error: 'Supabase lama xidhin. Hubi VITE_SUPABASE_URL iyo VITE_SUPABASE_PUBLISHABLE_KEY.',
    };
  }

  const numericId = parseInt(id, 10);
  if (!Number.isFinite(numericId)) {
    return {
      ok: false,
      error: `ID-ga alaabta (${id}) ma aha number sax ah oo ku jira public.products.`,
    };
  }

  try {
    // Try removing linked images first (ignore missing policy errors on child delete)
    await supabase.from('product_images').delete().eq('product_id', numericId);

    const { error } = await supabase.from('products').delete().eq('id', numericId);
    if (error) {
      return {
        ok: false,
        error: `DELETE public.products (${SUPABASE_URL}) waa fashilmay: ${formatSupabaseError(error)}`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: `Xidhiidhka Supabase (${SUPABASE_URL}) waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}
