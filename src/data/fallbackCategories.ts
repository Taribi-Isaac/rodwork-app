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

export function iconForCategorySlug(slug: string): string {
  return SLUG_ICONS[slug] ?? '🔧';
}
