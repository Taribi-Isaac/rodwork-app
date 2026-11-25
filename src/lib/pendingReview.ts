import AsyncStorage from '@react-native-async-storage/async-storage';

export const PENDING_REVIEW_KEY = 'rodwork.pendingReview';

export type PendingReview = {
  providerId: number;
  providerName: string;
  contactReferenceId: number;
};

export async function savePendingReview(
  pending: PendingReview,
): Promise<void> {
  try {
    await AsyncStorage.setItem(PENDING_REVIEW_KEY, JSON.stringify(pending));
  } catch {
    // Best-effort — call flow must not fail on storage.
  }
}

export async function loadPendingReview(): Promise<PendingReview | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_REVIEW_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<PendingReview>;
    if (
      typeof parsed.providerId !== 'number' ||
      typeof parsed.providerName !== 'string' ||
      typeof parsed.contactReferenceId !== 'number'
    ) {
      return null;
    }
    return {
      providerId: parsed.providerId,
      providerName: parsed.providerName,
      contactReferenceId: parsed.contactReferenceId,
    };
  } catch {
    return null;
  }
}

export async function clearPendingReview(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PENDING_REVIEW_KEY);
  } catch {
    // ignore
  }
}
