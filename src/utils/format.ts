import * as Linking from 'expo-linking';

import { PUBLIC_WEB_URL } from '@/api/config';

/** Format ISO date or YYYY-MM-DD strings consistently for mobile & web display. */
export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const normalized = value.length === 10 ? `${value}T00:00:00` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

/** Format numeric quantities with up to 3 decimal digits. */
export function formatQuantity(value?: string | number | null): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(num)
    : String(value);
}

/** Extract verification reference from a scanned QR URL or raw code string. */
export function extractVerificationReference(value: string): string {
  const scanned = value.trim();
  if (!scanned) return '';
  try {
    const url = new URL(scanned);
    const path = url.pathname.split('/').filter(Boolean);
    const verifyIndex = path.lastIndexOf('verify');
    if (verifyIndex >= 0 && path[verifyIndex + 1]) {
      return decodeURIComponent(path[verifyIndex + 1]);
    }
    return decodeURIComponent(path[path.length - 1] ?? scanned);
  } catch {
    return scanned.replace(/^\/+|\/+$/g, '').split('/').pop() ?? scanned;
  }
}

/** Build the consumer-facing verification URL (prefers web origin for external scanners). */
export function getPublicVerificationUrl(qrReference: string): string {
  const encoded = encodeURIComponent(qrReference);
  if (PUBLIC_WEB_URL) {
    return `${PUBLIC_WEB_URL}/verify/${encoded}`;
  }
  return Linking.createURL(`/verify/${encoded}`);
}

/** Compute 1-2 uppercase initials for user avatar display. */
export function getInitials(name?: string | null): string {
  if (!name) return 'MT';
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return initials || 'MT';
}

export const TEN_DIGIT_PHONE_REGEX = /^\d{10}$/;

/** Strip non-digits and cap input at 10 digits for mobile/contact fields. */
export function sanitizePhoneInput(value: string): string {
  return value.replace(/\D/g, '').slice(0, 10);
}

/** Normalize prefilled phone strings (e.g. "+919876543210") to 10 digits. */
export function normalizePrefillPhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length > 10) {
    return digits.slice(-10);
  }
  return digits;
}
