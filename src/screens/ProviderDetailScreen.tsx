import React from 'react';
import {Button} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {PlaceholderScreen} from './PlaceholderScreen';
import type {DiscoverStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'ProviderDetail'>;

export function ProviderDetailScreen({navigation}: Props) {
  return (
    <PlaceholderScreen title="ProviderDetail">
      <Button title="Continue to CallGate" onPress={() => navigation.navigate('CallGate')} />
    </PlaceholderScreen>
  );
}
