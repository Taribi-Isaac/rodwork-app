/**
 * Hardcoded browse-grid fallback when /api/taxonomy/categories fails (§6.5).
 * No numeric IDs — Results falls back to `q` / categoryLabel only.
 */
export type FallbackCategory = {
  key: string;
  label: string;
  icon: string;
};

export const FALLBACK_CATEGORIES: FallbackCategory[] = [
  {key: 'electrician', label: 'Electrician', icon: '⚡'},
  {key: 'plumber', label: 'Plumber', icon: '🔧'},
  {key: 'mechanic', label: 'Mechanic', icon: '🚗'},
  {key: 'cleaner', label: 'Cleaner', icon: '🧹'},
  {key: 'carpenter', label: 'Carpenter', icon: '🪚'},
  {key: 'ac', label: 'AC Technician', icon: '❄️'},
];

const SLUG_ICONS: Record<string, string> = {
  electrician: '⚡',
  plumber: '🔧',
  mechanic: '🚗',
  cleaner: '🧹',
  carpenter: '🪚',
  'ac-technician': '❄️',
  ac: '❄️',
};

/** Soft brand-adjacent fills for category initial circles (WCAG AA with white). */
const CATEGORY_TINTS: Record<string, string> = {
  electrician: '#000066',
  plumber: '#005B8F',
  mechanic: '#1A4D6E',
  cleaner: '#0D6E6E',
  carpenter: '#3D4A66',
  'ac-technician': '#004D73',
  ac: '#004D73',
};

export function iconForCategorySlug(slug: string): string {
  return SLUG_ICONS[slug] ?? '🔧';
}

export function initialForCategoryLabel(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) {
    return '?';
  }
  return trimmed.charAt(0).toUpperCase();
}

export function tintForCategoryKey(key: string): string {
  return CATEGORY_TINTS[key] ?? '#000066';
}
