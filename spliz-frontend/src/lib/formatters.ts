export function formatCurrency(paise: number | undefined | null): string {
  if (paise === undefined || paise === null || isNaN(paise)) return '₹0.00';
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function formatRupees(paise: number | undefined | null): string {
  if (paise === undefined || paise === null || isNaN(paise)) return '0.00';
  return (paise / 100).toFixed(2);
}

export function parseRupeesToPaise(val: string | number): number {
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num)) return 0;
  return Math.round(num * 100);
}

export function formatDate(dateStr: string | undefined | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRelativeTime(dateStr: string | undefined | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);

  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return formatDate(dateStr);
}

export function computeInitials(name: string | undefined | null): string {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const CATEGORY_ICONS: Record<string, string> = {
  Food: 'utensils',
  Dining: 'utensils',
  Groceries: 'basket',
  Travel: 'car',
  Transport: 'car',
  Hotel: 'bed',
  Stay: 'bed',
  Tickets: 'ticket',
  Entertainment: 'ticket',
  Shopping: 'basket',
  Utilities: 'receipt',
  General: 'coin',
};

export function getCategoryIcon(cat: string | undefined): string {
  if (!cat) return 'receipt';
  return CATEGORY_ICONS[cat] || 'receipt';
}
