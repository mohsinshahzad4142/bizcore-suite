import { CURRENCIES } from '../constants/modules';
import { CurrencyCode, DateFormatOption, ThemeMode } from '../types/bizcore';

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatDateByPreference(
  isoString: string | null | undefined,
  format: DateFormatOption
): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const monthShort = MONTHS_SHORT[date.getMonth()];

  switch (format) {
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`;
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`;
    case 'DD MMM YYYY':
      return `${day} ${monthShort} ${year}`;
    case 'YYYY-MM-DD':
    default:
      return `${year}-${month}-${day}`;
  }
}

export function formatDateTimeByPreference(
  isoString: string | null | undefined,
  format: DateFormatOption
): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  const datePart = formatDateByPreference(isoString, format);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${datePart} ${hours}:${minutes}`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return 'Unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getCurrencyMeta(code: CurrencyCode) {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function formatCurrency(amount: number, code: CurrencyCode): string {
  const meta = getCurrencyMeta(code);
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return meta.symbol.length > 1 ? `${meta.symbol} ${formatted}` : `${meta.symbol}${formatted}`;
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return null;
  }
  return {
    r: parseInt(cleaned.slice(0, 2), 16),
    g: parseInt(cleaned.slice(2, 4), 16),
    b: parseInt(cleaned.slice(4, 6), 16),
  };
}

function relativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function getContrastTextColor(hex: string): '#ffffff' | '#0f172a' {
  const rgb = parseHexRgb(hex);
  if (!rgb) return '#ffffff';
  const lum = relativeLuminance(rgb.r, rgb.g, rgb.b);
  return lum > 0.38 ? '#0f172a' : '#ffffff';
}

export function applyBrandAccentTokens(hexColor: string): void {
  if (typeof document === 'undefined') return;
  const rgb = parseHexRgb(hexColor) ?? { r: 37, g: 99, b: 235 };
  const validHex = `#${[rgb.r, rgb.g, rgb.b]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')}`;

  const darken = (v: number) => Math.max(0, Math.round(v * 0.85));
  const hoverHex = `#${[darken(rgb.r), darken(rgb.g), darken(rgb.b)]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')}`;

  const root = document.documentElement;
  root.style.setProperty('--brand-accent', validHex);
  root.style.setProperty('--brand-accent-hover', hoverHex);
  root.style.setProperty('--brand-accent-soft', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.11)`);
  root.style.setProperty('--brand-accent-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.28)`);
  root.style.setProperty('--brand-accent-contrast', getContrastTextColor(validHex));
}

export function applyThemeClass(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}
