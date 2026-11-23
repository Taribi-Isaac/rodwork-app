import type {DiscoveryProvider} from '../lib/api';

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
  };
  CallGate: {
    providerName: string;
    providerId: number;
  };
};

export type RootTabParamList = {
  Discover: undefined;
  RecentContacts: undefined;
  Account: undefined;
};
