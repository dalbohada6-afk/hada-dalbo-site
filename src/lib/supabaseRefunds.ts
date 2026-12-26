import { supabase } from './supabase';
import { formatSupabaseError } from './supabaseProducts';
import { RefundRequest, RefundRequestStatus } from '../types';

export const REFUND_EVIDENCE_BUCKET = 'refund-evidence';

export interface RefundActionResult {
  ok: boolean;
  request?: RefundRequest;
  error?: string;
}

export interface EvidenceUploadResult {
  ok: boolean;
  publicUrl?: string;
  error?: string;
}

export interface FetchRefundRequestsResult {
  requests: RefundRequest[];
  error?: string;
}

function sanitizeStorageFileName(fileName: string): string {
  const cleaned = fileName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'evidence.jpg';
}

export async function uploadRefundEvidenceImage(
  file: File
): Promise<EvidenceUploadResult> {
  if (!supabase) {
    return { ok: false, error: 'Supabase lama xidhin.' };
  }

  if (!file.type || !file.type.startsWith('image/')) {
    return {
      ok: false,
      error: 'Fadlan dooro fayl sawir ah (JPEG, PNG, WEBP, iwm).',
    };
  }

  const maxBytes = 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: 'Cabbirka sawirku waa weyn yahay. Fadlan dooro sawir ka yar 10 MB.',
    };
  }

  try {
    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (sessionErr || !userId) {
      return {
        ok: false,
        error: sessionErr
          ? formatSupabaseError(sessionErr)
          : 'Fadlan marka hore soo gal akoonkaaga si aad sawir u soo geliso.',
      };
    }

    const safeName = sanitizeStorageFileName(file.name);
    // Storage RLS requires the first folder segment to equal auth.uid().
    const filePath = `${userId}/${Date.now()}-${safeName}`;

    const { error: uploadErr } = await supabase.storage
      .from(REFUND_EVIDENCE_BUCKET)
      .upload(filePath, file, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadErr) {
      return {
        ok: false,
        error: `Sawirka laguma gelin karin Supabase Storage (${REFUND_EVIDENCE_BUCKET}): ${formatSupabaseError(
          uploadErr
        )}`,
      };
    }

    const { data: publicUrlData } = supabase.storage
      .from(REFUND_EVIDENCE_BUCKET)
      .getPublicUrl(filePath);

    if (!publicUrlData?.publicUrl) {
      return {
        ok: false,
        error: `Sawirka waa la geliyey laakiin public URL lagama helin (${REFUND_EVIDENCE_BUCKET}).`,
      };
    }

    return { ok: true, publicUrl: publicUrlData.publicUrl };
  } catch (err) {
    return {
      ok: false,
      error: `Upload-ka sawirka waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}

function normalizeRequestStatus(raw: unknown): RefundRequestStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'refunded' || s === 'approved' || s.includes('ansix') || s.includes('celiy')) {
    return 'Refunded';
  }
  if (s === 'rejected' || s.includes('diid')) {
    return 'Rejected';
  }
  return 'Pending';
}

function mapRefundRequestRow(row: Record<string, unknown>): RefundRequest {
  const createdAt = row.created_at ? String(row.created_at) : new Date().toISOString();
  const rawFee = Number(row.return_fee_deducted);
  const rawNet = Number(row.net_refund_amount);
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    orderCode:
      typeof row.order_code === 'string' && row.order_code.trim()
        ? row.order_code.trim()
        : undefined,
    customerId: String(row.customer_id ?? ''),
    reason: String(row.reason ?? ''),
    details: String(row.details ?? ''),
    policyAccepted: Boolean(row.policy_accepted),
    evidenceUrl:
      typeof row.evidence_url === 'string' && row.evidence_url.trim()
        ? row.evidence_url.trim()
        : undefined,
    returnFeeDeducted:
      row.return_fee_deducted !== null &&
      row.return_fee_deducted !== undefined &&
      Number.isFinite(rawFee)
        ? rawFee
        : undefined,
    netRefundAmount:
      row.net_refund_amount !== null &&
      row.net_refund_amount !== undefined &&
      Number.isFinite(rawNet)
        ? rawNet
        : undefined,
    status: normalizeRequestStatus(row.status),
    adminNote: row.admin_note ? String(row.admin_note) : undefined,
    createdAt,
    updatedAt: row.updated_at ? String(row.updated_at) : createdAt,
  };
}

async function requireVerifiedAdminUser(): Promise<{ userId?: string; error?: string }> {
  if (!supabase) return { error: 'Supabase lama xidhin.' };
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    return { error: 'Fadlan mar kale soo gal akoonka Maamulka.' };
  }
  const { data: adminRow, error: adminErr } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (adminErr || !adminRow || String(adminRow.user_id) !== userData.user.id) {
    return { error: 'Akoonkan ma laha xuquuq Maamul (public.admin_users).' };
  }
  return { userId: userData.user.id };
}

/**
 * Customer-safe refund request flow.
 *
 * Inserts a single row into public.refund_requests. The database trigger
 * public.handle_refund_request_insert() then (atomically, server-side):
 *  - checks the order exists, belongs to the caller and is refund-eligible
 *  - forces status='Pending', policy_accepted=true, zero fee, no approver/note
 *  - marks public.orders.refund_status='Requested' on the caller's order
 * Customers have no direct UPDATE privilege on public.orders.
 */
export async function submitRefundRequestToSupabase(payload: {
  orderId: string;
  reason: string;
  details: string;
  policyAccepted: boolean;
  evidenceUrl?: string;
}): Promise<RefundActionResult> {
  if (!supabase) {
    return { ok: false, error: 'Supabase lama xidhin.' };
  }

  const trimmedReason = payload.reason.trim();
  const trimmedDetails = payload.details.trim();
  const trimmedEvidence = (payload.evidenceUrl ?? '').trim();
  if (!trimmedReason) {
    return { ok: false, error: 'Fadlan dooro sababta aad refund-ka u codsanayso.' };
  }
  if (!payload.policyAccepted) {
    return {
      ok: false,
      error:
        'Fadlan aqbal shuruudda celinta iyo jarista khidmadda haddii aysan jirin cillad cad.',
    };
  }

  const rawOrderId = payload.orderId.trim();
  if (!/^\d+$/.test(rawOrderId) || !Number.isSafeInteger(Number(rawOrderId))) {
    return { ok: false, error: `ID-ga dalabka (${payload.orderId}) ma saxna.` };
  }
  const numericOrderId = Number(rawOrderId);

  try {
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (userErr || !userId) {
      return {
        ok: false,
        error: userErr
          ? formatSupabaseError(userErr)
          : 'Fadlan marka hore soo gal akoonkaaga.',
      };
    }

    const { data: insertedReq, error: insertErr } = await supabase
      .from('refund_requests')
      .insert({
        order_id: numericOrderId,
        customer_id: userId,
        reason: trimmedReason,
        details: trimmedDetails,
        policy_accepted: true,
        evidence_url: trimmedEvidence || null,
        status: 'Pending',
      })
      .select('*')
      .maybeSingle();

    if (insertErr) {
      return {
        ok: false,
        error: `Codsiqa refund-ka lama aqbalin: ${formatSupabaseError(insertErr)}`,
      };
    }

    if (!insertedReq) {
      return {
        ok: false,
        error: 'INSERT public.refund_requests returned 0 rows. Hubi RLS policy-ga public.refund_requests.',
      };
    }

    return {
      ok: true,
      request: mapRefundRequestRow(insertedReq as Record<string, unknown>),
    };
  } catch (err) {
    return {
      ok: false,
      error: `Xidhiidhka Supabase waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}

export async function fetchUserRefundRequestsFromSupabase(): Promise<FetchRefundRequestsResult> {
  if (!supabase) {
    return { requests: [], error: 'Supabase lama xidhin.' };
  }

  try {
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (userErr || !userId) {
      return { requests: [] };
    }

    const { data, error } = await supabase
      .from('refund_requests')
      .select('*')
      .eq('customer_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      return {
        requests: [],
        error: `Akhriyidda codsiyada refund waa fashilantay: ${formatSupabaseError(error)}`,
      };
    }

    return {
      requests: (data ?? []).map((row) =>
        mapRefundRequestRow(row as Record<string, unknown>)
      ),
    };
  } catch (err) {
    return {
      requests: [],
      error: `Xidhiidhka Supabase waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}

export async function fetchAllRefundRequestsFromSupabase(): Promise<FetchRefundRequestsResult> {
  if (!supabase) {
    return { requests: [], error: 'Supabase lama xidhin.' };
  }

  try {
    const authCheck = await requireVerifiedAdminUser();
    if (authCheck.error) {
      return { requests: [], error: authCheck.error };
    }

    const { data, error } = await supabase
      .from('refund_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return {
        requests: [],
        error: `Akhriyidda public.refund_requests waa fashilantay: ${formatSupabaseError(error)}`,
      };
    }

    return {
      requests: (data ?? []).map((row) =>
        mapRefundRequestRow(row as Record<string, unknown>)
      ),
    };
  } catch (err) {
    return {
      requests: [],
      error: `Xidhiidhka Supabase waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}

/**
 * Admin approval. A single UPDATE on public.refund_requests is performed; the
 * database trigger public.handle_refund_request_update() then atomically:
 *  - rejects edits to already-decided requests
 *  - recomputes net_refund_amount = order.total_amount - return_fee_deducted
 *  - records approved_by = auth.uid()
 *  - marks the order Cancelled / escrow Refunded / refund_status Refunded
 */
export async function approveRefundRequestInSupabase(
  requestId: string,
  orderId: string,
  adminNote = '',
  returnFeeDeducted = 0,
  netRefundAmount?: number
): Promise<RefundActionResult> {
  // Kept in the signature for compatibility; both are derived server-side.
  void orderId;
  void netRefundAmount;

  if (!supabase) {
    return { ok: false, error: 'Supabase lama xidhin.' };
  }
  if (!requestId.trim()) {
    return { ok: false, error: 'ID-ga codsiga refund-ka ma saxna.' };
  }

  const safeFee =
    Number.isFinite(returnFeeDeducted) && returnFeeDeducted >= 0
      ? Number(returnFeeDeducted.toFixed(2))
      : 0;

  try {
    const authCheck = await requireVerifiedAdminUser();
    if (authCheck.error) {
      return { ok: false, error: authCheck.error };
    }

    const { data: updatedReq, error: reqErr } = await supabase
      .from('refund_requests')
      .update({
        status: 'Refunded',
        admin_note: adminNote.trim() || null,
        return_fee_deducted: safeFee,
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId.trim())
      .select('*')
      .maybeSingle();

    if (reqErr) {
      return {
        ok: false,
        error: `Ansixinta refund-ka waa fashilantay: ${formatSupabaseError(reqErr)}`,
      };
    }
    if (!updatedReq) {
      return {
        ok: false,
        error: `UPDATE public.refund_requests (ID ${requestId}) wuxuu soo celiyey 0 rows.`,
      };
    }

    return {
      ok: true,
      request: mapRefundRequestRow(updatedReq as Record<string, unknown>),
    };
  } catch (err) {
    return {
      ok: false,
      error: `Xidhiidhka Supabase waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}

/**
 * Admin rejection. The database trigger public.handle_refund_request_update()
 * resets fee/net fields, records approved_by and sets the order's
 * refund_status='Rejected' without touching order status or escrow.
 */
export async function rejectRefundRequestInSupabase(
  requestId: string,
  orderId: string,
  adminNote = ''
): Promise<RefundActionResult> {
  void orderId;

  if (!supabase) {
    return { ok: false, error: 'Supabase lama xidhin.' };
  }
  if (!requestId.trim()) {
    return { ok: false, error: 'ID-ga codsiga refund-ka ma saxna.' };
  }

  try {
    const authCheck = await requireVerifiedAdminUser();
    if (authCheck.error) {
      return { ok: false, error: authCheck.error };
    }

    const { data: updatedReq, error: reqErr } = await supabase
      .from('refund_requests')
      .update({
        status: 'Rejected',
        admin_note: adminNote.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId.trim())
      .select('*')
      .maybeSingle();

    if (reqErr) {
      return {
        ok: false,
        error: `Diidmada refund-ka waa fashilantay: ${formatSupabaseError(reqErr)}`,
      };
    }
    if (!updatedReq) {
      return {
        ok: false,
        error: `UPDATE public.refund_requests (ID ${requestId}) wuxuu soo celiyey 0 rows.`,
      };
    }

    return {
      ok: true,
      request: mapRefundRequestRow(updatedReq as Record<string, unknown>),
    };
  } catch (err) {
    return {
      ok: false,
      error: `Xidhiidhka Supabase waa fashilmay: ${formatSupabaseError(err)}`,
    };
  }
}
