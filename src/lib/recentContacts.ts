import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fetchRecentContacts,
  getBearerToken,
  type RecentContactApiRow,
} from './api';

export const RECENT_CONTACTS_KEY = 'rodwork.recentContacts';
export const RECENT_CONTACTS_LIMIT = 20;

export type RecentContact = {
  providerId: number;
  name: string;
  lastViewedAt: string;
  contactReferenceId?: number;
  reviewed?: boolean;
  locationShareToken?: string;
  locationShareExpiresAt?: string;
  photoUrl?: string | null;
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

function mapApiRow(row: RecentContactApiRow): RecentContact {
  return {
    providerId: row.provider_id,
    name: row.display_name ?? 'Provider',
    lastViewedAt: row.created_at ?? new Date().toISOString(),
    contactReferenceId: row.id,
    reviewed: row.has_review,
    photoUrl: row.photo_url,
  };
}

export function isLocationShareActive(contact: RecentContact, now = Date.now()): boolean {
  if (!contact.locationShareToken || !contact.locationShareExpiresAt) {
    return false;
  }
  const expires = new Date(contact.locationShareExpiresAt).getTime();
  return Number.isFinite(expires) && expires > now;
}

export async function loadRecentContactsLocal(): Promise<RecentContact[]> {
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

async function persistRecentContacts(rows: RecentContact[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      RECENT_CONTACTS_KEY,
      JSON.stringify(rows.slice(0, RECENT_CONTACTS_LIMIT)),
    );
  } catch {
    // Storage failures must not block the UI.
  }
}

/**
 * Prefer server-backed contact references when authenticated.
 * Falls back to the local AsyncStorage cache when offline / request fails.
 */
export async function loadRecentContacts(): Promise<RecentContact[]> {
  const local = await loadRecentContactsLocal();
  if (!getBearerToken()) {
    return local;
  }

  const result = await fetchRecentContacts(1, RECENT_CONTACTS_LIMIT);
  if (!result.ok) {
    return local;
  }

  const localByProvider = new Map(local.map(row => [row.providerId, row]));
  const serverRows = result.data.data.map(row => {
    const mapped = mapApiRow(row);
    const previous = localByProvider.get(mapped.providerId);
    return {
      ...mapped,
      locationShareToken: previous?.locationShareToken,
      locationShareExpiresAt: previous?.locationShareExpiresAt,
    };
  });

  await persistRecentContacts(serverRows);
  return serverRows;
}

export async function recordRecentContact(input: {
  providerId: number;
  name: string;
  contactReferenceId?: number;
  reviewed?: boolean;
  locationShareToken?: string;
  locationShareExpiresAt?: string;
}): Promise<RecentContact[]> {
  const now = new Date().toISOString();
  const existing = await loadRecentContactsLocal();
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
      locationShareToken:
        input.locationShareToken ?? previous?.locationShareToken,
      locationShareExpiresAt:
        input.locationShareExpiresAt ?? previous?.locationShareExpiresAt,
      photoUrl: previous?.photoUrl,
    },
    ...existing.filter(row => row.providerId !== input.providerId),
  ].slice(0, RECENT_CONTACTS_LIMIT);

  await persistRecentContacts(next);
  return next;
}

export async function attachLocationShareToRecentContact(input: {
  providerId: number;
  token: string;
  expiresAt: string | null;
}): Promise<void> {
  const existing = await loadRecentContactsLocal();
  const next = existing.map(row =>
    row.providerId === input.providerId
      ? {
          ...row,
          locationShareToken: input.token,
          locationShareExpiresAt: input.expiresAt ?? undefined,
        }
      : row,
  );
  await persistRecentContacts(next);
}

export async function clearLocationShareFromRecentContact(
  providerId: number,
): Promise<void> {
  const existing = await loadRecentContactsLocal();
  const next = existing.map(row =>
    row.providerId === providerId
      ? {
          ...row,
          locationShareToken: undefined,
          locationShareExpiresAt: undefined,
        }
      : row,
  );
  await persistRecentContacts(next);
}

export async function markRecentContactReviewed(
  providerId: number,
): Promise<void> {
  const existing = await loadRecentContactsLocal();
  const next = existing.map(row =>
    row.providerId === providerId ? {...row, reviewed: true} : row,
  );
  await persistRecentContacts(next);
}

export async function clearRecentContacts(): Promise<void> {
  try {
    await AsyncStorage.removeItem(RECENT_CONTACTS_KEY);
  } catch {
    // ignore
  }
}
