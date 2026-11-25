import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, type AppStateStatus} from 'react-native';
import {ReviewModal} from './ReviewModal';
import {
  clearPendingReview,
  loadPendingReview,
  type PendingReview,
} from '../lib/pendingReview';
import {markRecentContactReviewed} from '../lib/recentContacts';

/**
 * Shows ReviewModal after the customer returns from the dialer.
 */
export function PendingReviewHost() {
  const [pending, setPending] = useState<PendingReview | null>(null);
  const [visible, setVisible] = useState(false);
  const sawBackground = useRef(false);

  const refresh = useCallback(async () => {
    const next = await loadPendingReview();
    setPending(next);
  }, []);

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  useEffect(() => {
    const onChange = (state: AppStateStatus) => {
      if (state !== 'active') {
        sawBackground.current = true;
        return;
      }
      loadPendingReview()
        .then(next => {
          setPending(next);
          if (next && sawBackground.current) {
            setVisible(true);
            sawBackground.current = false;
          }
        })
        .catch(() => {});
    };
    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, []);

  if (!pending) {
    return null;
  }

  return (
    <ReviewModal
      visible={visible}
      providerId={pending.providerId}
      providerName={pending.providerName}
      contactReferenceId={pending.contactReferenceId}
      onClose={() => {
        setVisible(false);
        clearPendingReview().catch(() => {});
        setPending(null);
      }}
      onSubmitted={() => {
        markRecentContactReviewed(pending.providerId).catch(() => {});
        clearPendingReview().catch(() => {});
      }}
    />
  );
}
