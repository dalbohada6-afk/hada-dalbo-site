import { createClient, SupabaseClient } from '@supabase/supabase-js';

function sanitizeSupabaseUrl(raw: string | undefined): string {
  if (!raw) return '';
  let cleaned = raw
    .replace(/\[cite:[^\]]*\]/gi, '')
    .replace(/[`'"]/g, '')
    .trim();

  // Take only the first whitespace-delimited token if accidental text trailed after the URL
  cleaned = cleaned.split(/\s+/)[0] ?? '';

  // Remove trailing slashes
  cleaned = cleaned.replace(/\/+$/, '');

  // Fix known transposed project ref typo (h-f -> f-h) so requests hit the live Supabase host
  if (cleaned.includes('kjkvhfdtwkcrnbtrpsbi.supabase.co')) {
    cleaned = cleaned.replace(
      'kjkvhfdtwkcrnbtrpsbi.supabase.co',
      'kjkvfhdtwkcrnbtrpsbi.supabase.co'
    );
  }

  return cleaned;
}

function sanitizeSupabaseKey(raw: string | undefined): string {
  if (!raw) return '';
  let cleaned = raw
    .replace(/\[cite:[^\]]*\]/gi, '')
    .replace(/[`'"]/g, '')
    .trim();

  // Keep only the clean key token (drop trailing markdown fences/spaces)
  cleaned = cleaned.split(/\s+/)[0] ?? '';

  // Fix copy-paste OCR typo (capital I -> lowercase l) in the publishable key
  cleaned = cleaned.replace('amnvIPBA', 'amnvlPBA');

  return cleaned;
}

const rawEnvUrl =
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL ||
  '';

const rawEnvKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  '';

export const SUPABASE_URL = sanitizeSupabaseUrl(rawEnvUrl);
export const SUPABASE_PUBLISHABLE_KEY = sanitizeSupabaseKey(rawEnvKey);

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

// Must match the real public bucket name ("hadda-dalbo-media", double d).
export const MEDIA_BUCKET = 'hadda-dalbo-media';
