import {useEffect, useState} from 'react';
import {
  fetchTaxonomyCategories,
  type TaxonomyCategory,
} from '../lib/api';

export type UseTaxonomyResult = {
  categories: TaxonomyCategory[];
  isLoading: boolean;
  error: string | null;
};

/**
 * Fetch service categories once per mount and keep them for the session.
 */
export function useTaxonomy(): UseTaxonomyResult {
  const [categories, setCategories] = useState<TaxonomyCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await fetchTaxonomyCategories(50);
      if (cancelled) {
        return;
      }
      if (!result.ok) {
        setError(result.error.message);
        setCategories([]);
        setIsLoading(false);
        return;
      }
      setCategories(
        (result.data.data ?? []).map(row => ({
          id: row.id,
          slug: row.slug,
          name: row.name,
          parent_id: row.parent_id ?? null,
        })),
      );
      setError(null);
      setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return {categories, isLoading, error};
}
