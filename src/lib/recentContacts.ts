import AsyncStorage from '@react-native-async-storage/async-storage';

export const RECENT_CONTACTS_KEY = 'rodwork.recentContacts';
export const RECENT_CONTACTS_LIMIT = 20;

export type RecentContact = {
  providerId: number;
  name: string;
  lastViewedAt: string;
  contactReferenceId?: number;
  reviewed?: boolean;
};

function isRecentContact(value: unknown): value is RecentContact {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const row = value as Record<string, unknown>;
  return (
    typeof row.providerId === 'number' &&
    typeof row.name === 'string' &&
    typeof row.lastViewedAt === 'string'
  );
}

export async function loadRecentContacts(): Promise<RecentContact[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_CONTACTS_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter(isRecentContact)
      .sort(
        (a, b) =>
          new Date(b.lastViewedAt).getTime() -
          new Date(a.lastViewedAt).getTime(),
      )
      .slice(0, RECENT_CONTACTS_LIMIT);
  } catch {
    return [];
  }
}

export async function recordRecentContact(input: {
  providerId: number;
  name: string;
  contactReferenceId?: number;
  reviewed?: boolean;
}): Promise<RecentContact[]> {
  const now = new Date().toISOString();
  const existing = await loadRecentContacts();
  const previous = existing.find(row => row.providerId === input.providerId);
  const next: RecentContact[] = [
    {
      providerId: input.providerId,
      name: input.name,
      lastViewedAt: now,
      contactReferenceId:
        input.contactReferenceId ?? previous?.contactReferenceId,
      reviewed:
        input.reviewed !== undefined ? input.reviewed : previous?.reviewed,
    },
    ...existing.filter(row => row.providerId !== input.providerId),
  ].slice(0, RECENT_CONTACTS_LIMIT);

  try {
    await AsyncStorage.setItem(RECENT_CONTACTS_KEY, JSON.stringify(next));
  } catch {
    // Storage failures must not block ProviderDetail.
  }
  return next;
}

export async function markRecentContactReviewed(
  providerId: number,
): Promise<void> {
  const existing = await loadRecentContacts();
  const next = existing.map(row =>
    row.providerId === providerId ? {...row, reviewed: true} : row,
  );
  try {
    await AsyncStorage.setItem(RECENT_CONTACTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export async function clearRecentContacts(): Promise<void> {
  try {
    await AsyncStorage.removeItem(RECENT_CONTACTS_KEY);
  } catch {
    // ignore
  }
}
