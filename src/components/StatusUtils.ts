import { OrderStatus, EscrowStatus, RefundStatus } from '../types';

export const ORDER_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready for pickup',
  'Picked up',
  'On the way',
  'Delivered',
  'Completed',
];

export const ALL_ORDER_STATUSES: OrderStatus[] = [...ORDER_STEPS, 'Cancelled'];

export const ORDER_STATUS_SOMALI: Record<OrderStatus, string> = {
  Pending: 'Sugaya',
  Confirmed: 'La Xaqiijiyey',
  Processing: 'La Diyaarinayo',
  'Ready for pickup': 'Diyaar u ah Qaadis',
  'Picked up': 'La Qaaday',
  'On the way': 'Jidka ku Jira',
  Delivered: 'La Gaarsiiyey',
  Completed: 'Dhammaystiran',
  Cancelled: 'La Joojiyey',
};

export const ESCROW_STATUS_SOMALI: Record<EscrowStatus, string> = {
  Held: 'Ku Xanniban (Held)',
  Released: 'La Sii Daayey (Released)',
  Refunded: 'La Soo Celiyey (Refunded)',
};

export const REFUND_STATUS_SOMALI: Record<RefundStatus, string> = {
  None: 'Ma Jiro',
  Requested: 'Refund La Codsaday',
  Refunded: 'La Soo Celiyey (Refunded)',
  Rejected: 'Refund La Diiday (Rejected)',
};

export const PAYOUT_STATUS_SOMALI: Record<'Pending' | 'Ready' | 'Paid' | 'Refunded', string> = {
  Pending: 'Escrow Sugaya',
  Ready: 'Diyaar u ah Bixin',
  Paid: 'La Bixiyey',
  Refunded: 'La Celiyey',
};

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2).replace(/\.00$/, '')}`;
}

export function formatDateShort(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function getStatusTextColor(status: OrderStatus): string {
  switch (status) {
    case 'Completed':
    case 'Delivered':
      return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    case 'On the way':
    case 'Picked up':
      return 'text-teal-700 bg-teal-50 border-teal-200';
    case 'Cancelled':
      return 'text-rose-700 bg-rose-50 border-rose-200';
    case 'Pending':
    case 'Confirmed':
    case 'Processing':
    case 'Ready for pickup':
    default:
      return 'text-amber-800 bg-amber-50 border-amber-200';
  }
}

export function getRefundStatusTextColor(status: RefundStatus): string {
  switch (status) {
    case 'Refunded':
      return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    case 'Rejected':
      return 'text-rose-700 bg-rose-50 border-rose-200';
    case 'Requested':
      return 'text-amber-800 bg-amber-50 border-amber-200';
    case 'None':
    default:
      return 'text-slate-600 bg-slate-50 border-slate-200';
  }
}

export function getEscrowTextColor(status: EscrowStatus): string {
  switch (status) {
    case 'Released':
      return 'text-emerald-700';
    case 'Refunded':
      return 'text-rose-700';
    case 'Held':
    default:
      return 'text-amber-700';
  }
}

export const DEFAULT_SUPPORT_PHONE = '+252634617742';
export const DEFAULT_SUPPORT_EMAIL = 'taageero@hadadalbo.so';
export const DEFAULT_RETURN_SHIPPING_FEE = 1;
export const SUPPORT_EMAIL_SUBJECT = 'Caawinaad - Hada Dalbo';
export const WHATSAPP_PREFILLED_TEXT =
  'Salaan Hada Dalbo, waxaan u baahan ahay caawinaad.';
export const ESCROW_WHATSAPP_PREFILLED_TEXT =
  'Salaan Hada Dalbo, waxaan u baahan ahay caawinaad ku saabsan Ilaalinta Escrow.';

function normalizePhoneDigits(rawPhone?: string): string {
  const fallbackDigits = DEFAULT_SUPPORT_PHONE.replace(/\D/g, '');
  const cleanedDigits = (rawPhone ?? '').replace(/\D/g, '');
  return cleanedDigits.length >= 7 ? cleanedDigits : fallbackDigits;
}

function normalizeSupportEmail(rawEmail?: string): string {
  const trimmed = (rawEmail ?? '').trim();
  if (trimmed && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return trimmed;
  }
  return DEFAULT_SUPPORT_EMAIL;
}

export function buildSupportLinks(
  rawSupportPhone?: string,
  rawWhatsappNumber?: string,
  rawSupportEmail?: string
): {
  displayPhone: string;
  displaySupportPhone: string;
  displayWhatsappNumber: string;
  displaySupportEmail: string;
  digits: string;
  telHref: string;
  whatsappHref: string;
  escrowWhatsappHref: string;
  mailtoHref: string;
} {
  const supportDigits = normalizePhoneDigits(rawSupportPhone);
  const whatsappDigits = normalizePhoneDigits(rawWhatsappNumber ?? rawSupportPhone);
  const displaySupportPhone = `+${supportDigits}`;
  const displayWhatsappNumber = `+${whatsappDigits}`;
  const displaySupportEmail = normalizeSupportEmail(rawSupportEmail);
  const encodedText = encodeURIComponent(WHATSAPP_PREFILLED_TEXT);
  const encodedEscrowText = encodeURIComponent(ESCROW_WHATSAPP_PREFILLED_TEXT);
  const encodedSubject = encodeURIComponent(SUPPORT_EMAIL_SUBJECT);

  return {
    displayPhone: displaySupportPhone,
    displaySupportPhone,
    displayWhatsappNumber,
    displaySupportEmail,
    digits: whatsappDigits,
    telHref: `tel:${displaySupportPhone}`,
    whatsappHref: `https://wa.me/${whatsappDigits}?text=${encodedText}`,
    escrowWhatsappHref: `https://wa.me/${whatsappDigits}?text=${encodedEscrowText}`,
    mailtoHref: `mailto:${displaySupportEmail}?subject=${encodedSubject}`,
  };
}



