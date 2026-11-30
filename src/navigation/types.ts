import type {DiscoveryProvider} from '../lib/api';

export type AuthReturnTo =
  | {type: 'account'}
  | {type: 'provider'; provider: DiscoveryProvider}
  | {type: 'discover'}
  | {type: 'provider_onboarding'};

export type DiscoverStackParamList = {
  DiscoverHome: undefined;
  Results: {
    q?: string;
    service_category_id?: number;
    categoryLabel?: string;
    lat?: number;
    lng?: number;
    areaLabel?: string;
  };
  ProviderDetail: {
    provider: DiscoveryProvider;
    service_category_id?: number;
  };
  CallGate: {
    providerId: number;
    providerName: string;
    approximate_distance_km?: number | null;
    availability_label?: string;
    contact_reference_id?: number;
    /** From category search; omit/undefined for Recent / any-service intent. */
    service_category_id?: number;
  };
};

export type AuthStackParamList = {
  LoginPhone:
    | {initialPhone?: string; returnTo?: AuthReturnTo}
    | undefined;
  LoginOtp: {phone: string; returnTo?: AuthReturnTo};
};

export type ProviderHomeStackParamList = {
  ProviderHomeMain: undefined;
  Premium: undefined;
  Promotion: undefined;
};

export type ProviderProfileStackParamList = {
  ProviderProfileMain: undefined;
  EditProviderProfile: undefined;
};

export type RootTabParamList = {
  Discover: undefined;
  RecentContacts: undefined;
  Account: undefined;
  ProviderHome: undefined;
  ProviderProfile: undefined;
  ProviderAvailability: undefined;
  ProviderReviews: undefined;
};

export type RootStackParamList = {
  Main: undefined;
  Auth:
    | undefined
    | {
        screen?: keyof AuthStackParamList;
        params?: AuthStackParamList[keyof AuthStackParamList];
      };
};
