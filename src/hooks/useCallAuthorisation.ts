import {useCallback, useState} from 'react';
import {
  ApiAuthError,
  ApiNetworkError,
  ApiRateLimitError,
  ApiValidationError,
  authorizeCall,
  handoffCall,
  initiateContact,
  makeIdempotencyKey,
} from '../lib/api';
import {getSearchLocation} from '../lib/location';

export type CallAuthorisationAllow = {
  ok: true;
  tel_uri: string;
  handoff_token: string;
  contact_reference_id: number;
};

export type CallAuthorisationNeedLocation = {
  ok: false;
  need_location: true;
};

export type CallAuthorisationDeny = {
  ok: false;
  deny: true;
  reason: string | null;
  label: string;
};

export type CallAuthorisationError = {
  ok: false;
  error: true;
  message: string;
  code?: string;
  retryAfter?: number;
};

export type CallAuthorisationResult =
  | CallAuthorisationAllow
  | CallAuthorisationNeedLocation
  | CallAuthorisationDeny
  | CallAuthorisationError;

export type UseCallAuthorisationResult = {
  confirmCall: (
    providerId: number,
    providerName: string,
    distance?: number | null,
    availability?: string | null,
    serviceCategoryId?: number | null,
    contactReferenceId?: number | null,
  ) => Promise<CallAuthorisationResult>;
  isProcessing: boolean;
  error: string | null;
  denyReason: string | null;
};

/**
 * Shared call authorise → handoff sequence (M28.2).
 * Pure logic: no Linking, toasts, or modals — callers own UX.
 */
export function useCallAuthorisation(): UseCallAuthorisationResult {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [denyReason, setDenyReason] = useState<string | null>(null);

  const confirmCall = useCallback(
    async (
      providerId: number,
      providerName: string,
      _distance?: number | null,
      _availability?: string | null,
      serviceCategoryId?: number | null,
      contactReferenceId?: number | null,
    ): Promise<CallAuthorisationResult> => {
      setIsProcessing(true);
      setError(null);
      setDenyReason(null);

      try {
        const location = await getSearchLocation();
        if (!location) {
          return {ok: false, need_location: true};
        }

        let contactId = contactReferenceId ?? null;
        if (contactId == null) {
          const created = await initiateContact(providerId);
          contactId = created.contact_reference_id;
        }

        const auth = await authorizeCall(
          providerId,
          location.lat,
          location.lng,
          contactId,
          makeIdempotencyKey(),
          serviceCategoryId ?? null,
        );

        if (auth.decision === 'deny') {
          const reason = auth.reason_code ?? null;
          const label =
            reason === 'service_category_mismatch'
              ? `Sorry, ${providerName} doesn't offer this service. Please try another provider.`
              : auth.provider_unavailable_label || 'Provider unavailable';
          setDenyReason(reason);
          return {ok: false, deny: true, reason, label};
        }

        const handoff = await handoffCall(auth.authorisation_token);
        return {
          ok: true,
          tel_uri: handoff.tel_uri,
          handoff_token: handoff.handoff_token,
          contact_reference_id: contactId,
        };
      } catch (err) {
        if (err instanceof ApiValidationError && err.code === 'location_required') {
          return {ok: false, need_location: true};
        }
        if (err instanceof ApiRateLimitError) {
          const message = `You're calling too quickly. Please wait ${err.retryAfter} seconds before trying again.`;
          setError(message);
          return {
            ok: false,
            error: true,
            message,
            code: 'rate_limited',
            retryAfter: err.retryAfter,
          };
        }
        if (err instanceof ApiAuthError) {
          const message =
            err.code === 'token_expired'
              ? 'Call session expired. Please try again.'
              : err.message;
          setError(message);
          return {
            ok: false,
            error: true,
            message,
            code: err.code ?? 'auth_error',
          };
        }
        if (err instanceof ApiNetworkError) {
          setError(err.message);
          return {ok: false, error: true, message: err.message, code: 'network'};
        }
        const message = "Couldn't connect. Check your internet and try again.";
        setError(message);
        return {ok: false, error: true, message, code: 'unknown'};
      } finally {
        setIsProcessing(false);
      }
    },
    [],
  );

  return {confirmCall, isProcessing, error, denyReason};
}
