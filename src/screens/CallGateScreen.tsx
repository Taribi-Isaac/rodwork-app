import React from 'react';
import {Button} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {PlaceholderScreen} from './PlaceholderScreen';
import type {DiscoverStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'CallGate'>;

export function CallGateScreen({navigation}: Props) {
  return (
    <PlaceholderScreen title="CallGate">
      <Button title="Continue to Handoff" onPress={() => navigation.navigate('Handoff')} />
    </PlaceholderScreen>
  );
}
