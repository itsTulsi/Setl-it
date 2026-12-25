import { BudgetPeriod, SplitMethod } from '../types';

const PREF_SPLIT_KEY = 'setlit_pref_split_method';
const PREF_DATE_KEY = 'setlit_pref_date_format';
const PREF_THEME_KEY = 'setlit_pref_theme';
const AVATAR_TONES = [
  'avatar-sab',
  'avatar-tulsi',
  'avatar-arjun',
  'avatar-meera',
  'avatar-karthik',
  'avatar-dev',
];

export function localIsoDate(date: Date = new Date()): string {
  // 'en-CA' always produces YYYY-MM-DD in the user's local timezone
  return date.toLocaleDateString('en-CA');
}

export function getSavedDateFormat(): string {
  if (typeof localStorage === 'undefined') return 'DD MMM YYYY';
  return localStorage.getItem(PREF_DATE_KEY) || 'DD MMM YYYY';
}

export function getSavedDefaultSplit(): SplitMethod {
  if (typeof localStorage === 'undefined') return 'EQUAL';
  const saved = localStorage.getItem(PREF_SPLIT_KEY);
  if (saved === 'EQUAL' || saved === 'EXACT' || saved === 'PERCENTAGE' || saved === 'BY_SHARES') {
    return saved;
  }
  return 'EQUAL';
}

export function getSavedTheme(): string {
  if (typeof localStorage === 'undefined') return 'light';
  return localStorage.getItem(PREF_THEME_KEY) || 'light';
}

export function applyThemePreference(theme?: string): void {
  if (typeof document === 'undefined') return;
  const resolved = theme || getSavedTheme();
  if (typeof localStorage !== 'undefined' && theme) {
    localStorage.setItem(PREF_THEME_KEY, theme);
  }
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = resolved === 'dark' || (resolved === 'system' && prefersDark);
  document.body.classList.toggle('theme-dark', isDark);
}

export function syncSavedPreferences(prefs?: {
  defaultSplitMethod?: SplitMethod;
  dateFormat?: string;
  theme?: string;
}): void {
  if (!prefs) return;
  if (typeof localStorage !== 'undefined') {
    if (prefs.defaultSplitMethod) localStorage.setItem(PREF_SPLIT_KEY, prefs.defaultSplitMethod);
    if (prefs.dateFormat) localStorage.setItem(PREF_DATE_KEY, prefs.dateFormat);
    if (prefs.theme) localStorage.setItem(PREF_THEME_KEY, prefs.theme);
  }
  if (prefs.theme) applyThemePreference(prefs.theme);
}

export function getAvatarToneClass(seed?: string | null): string {
  if (!seed) return AVATAR_TONES[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function formatSplitMethodLabel(method?: string): string {
  switch (method) {
    case 'EQUAL':
      return 'Equal split';
    case 'EXACT':
      return 'Exact amounts';
    case 'PERCENTAGE':
      return 'Percentage split';
    case 'BY_SHARES':
      return 'By shares';
    default:
      return method || 'Equal split';
  }
}

export function formatRoleLabel(role?: string): string {
  switch (role) {
    case 'OWNER':
      return 'Owner';
    case 'ADMIN':
      return 'Admin';
    case 'MEMBER':
      return 'Member';
    default:
      return 'Member';
  }
}

export function formatBudgetPeriodLabel(period?: BudgetPeriod | string): string {
  switch (period) {
    case 'WEEKLY':
      return 'Weekly';
    case 'MONTHLY':
      return 'Monthly';
    case 'TOTAL':
      return 'Overall';
    default:
      return 'Monthly';
  }
}

export function normalizeIndianMobile(raw: string): string {
  const cleaned = raw.trim().replace(/[\s()-]+/g, '');
  if (/^\d{10}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  return cleaned;
}

export function formatCurrency(paise: number | undefined | null): string {
  const num = Number(paise ?? 0);
  const abs = Math.abs(num);
  const rupees = abs / 100;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
  return `${num < 0 ? '-' : ''}₹${formatted}`;
}

export function formatRupees(paise: number | undefined | null): string {
  const num = Number(paise ?? 0);
  return (num / 100).toFixed(2);
}

export function parseRupeesToPaise(str: string | number): number {
  const num = typeof str === 'number' ? str : parseFloat(String(str).replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

export function formatDate(dateStr?: string | null, preferredFormat?: string): string {
  if (!dateStr) return '';
  const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = isoMatch
    ? new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]))
    : new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;

  const fmt = preferredFormat || getSavedDateFormat();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');

  if (fmt === 'YYYY-MM-DD') {
    return `${y}-${m}-${d}`;
  }
  if (fmt === 'DD/MM/YYYY') {
    return `${d}/${m}/${y}`;
  }
  if (fmt === 'MM/DD/YYYY') {
    return `${m}/${d}/${y}`;
  }
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRelativeTime(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(dateStr);
}

export function computeInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getCategoryIcon(category?: string): string {
  const c = (category || '').toLowerCase();
  if (c.includes('food') || c.includes('dinner') || c.includes('meal')) return 'food';
  if (c.includes('stay') || c.includes('hotel') || c.includes('villa')) return 'stay';
  if (c.includes('transport') || c.includes('cab') || c.includes('bus') || c.includes('fuel')) return 'transport';
  if (c.includes('ticket') || c.includes('activity')) return 'tickets';
  if (c.includes('grocer') || c.includes('coffee')) return 'groceries';
  if (c.includes('essential') || c.includes('home') || c.includes('rent')) return 'essentials';
  if (c.includes('supp') || c.includes('print')) return 'supplies';
  return 'tag';
}

export function buildUpiPaymentLink(params: {
  upiId: string;
  payeeName: string;
  amountPaise: number;
  note?: string;
}): string {
  const amountRupees = (Math.max(0, params.amountPaise) / 100).toFixed(2);
  const query = new URLSearchParams({
    pa: params.upiId,
    pn: params.payeeName,
    am: amountRupees,
    cu: 'INR',
    tn: params.note || 'Setl-it settlement',
  });
  return `upi://pay?${query.toString()}`;
}
