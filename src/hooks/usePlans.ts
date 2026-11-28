import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  fetchPlans,
  type Plan,
  type PlansResponse,
} from '../lib/api';

export type UsePlansResult = {
  plans: Plan[];
  byType: PlansResponse['by_type'];
  premiumPlan: Plan | null;
  promotionPlan: Plan | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

export function formatPlanPriceNgn(plan: Plan): string {
  const ngn =
    typeof plan.price_ngn === 'number' ? plan.price_ngn : plan.price / 100;
  return `NGN ${ngn.toLocaleString('en-NG', {
    maximumFractionDigits: 0,
  })}`;
}

export function formatPlanDuration(plan: Plan): string {
  const days = plan.duration_days;
  return `${days} day${days === 1 ? '' : 's'}`;
}

/** e.g. "30-Day Boost" from admin-configured duration_days. */
export function formatBoostTitle(plan: Plan | null | undefined): string {
  const days = plan?.duration_days;
  if (typeof days !== 'number' || days < 1) {
    return 'Profile Boost';
  }
  return `${days}-Day Boost`;
}

export function usePlans(): UsePlansResult {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [byType, setByType] = useState<PlansResponse['by_type']>({
    premium: [],
    promotion: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchPlans();
      if (!result.ok) {
        setError(result.error.message);
        setPlans([]);
        setByType({premium: [], promotion: []});
        return;
      }
      setPlans(result.data.data ?? []);
      setByType(
        result.data.by_type ?? {
          premium: [],
          promotion: [],
        },
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload().catch(() => {});
  }, [reload]);

  const premiumPlan = useMemo(
    () => byType.premium?.[0] ?? plans.find(p => p.type === 'premium') ?? null,
    [byType.premium, plans],
  );
  const promotionPlan = useMemo(
    () =>
      byType.promotion?.[0] ??
      plans.find(p => p.type === 'promotion') ??
      null,
    [byType.promotion, plans],
  );

  return {
    plans,
    byType,
    premiumPlan,
    promotionPlan,
    loading,
    error,
    reload,
  };
}
