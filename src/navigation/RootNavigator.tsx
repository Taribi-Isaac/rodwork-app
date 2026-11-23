import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {DiscoverHomeScreen} from '../screens/DiscoverHomeScreen';
import {ProviderDetailScreen} from '../screens/ProviderDetailScreen';
import {CallGateScreen} from '../screens/CallGateScreen';
import {HandoffScreen} from '../screens/HandoffScreen';
import {RecentContactsScreen} from '../screens/RecentContactsScreen';
import {AccountScreen} from '../screens/AccountScreen';
import type {DiscoverStackParamList, RootTabParamList} from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();
const DiscoverStack = createNativeStackNavigator<DiscoverStackParamList>();

function DiscoverStackNavigator() {
  return (
    <DiscoverStack.Navigator>
      <DiscoverStack.Screen
        name="DiscoverHome"
        component={DiscoverHomeScreen}
        options={{title: 'Discover'}}
      />
      <DiscoverStack.Screen
        name="ProviderDetail"
        component={ProviderDetailScreen}
        options={{title: 'Provider'}}
      />
      <DiscoverStack.Screen
        name="CallGate"
        component={CallGateScreen}
        options={{title: 'Call gate'}}
      />
      <DiscoverStack.Screen
        name="Handoff"
        component={HandoffScreen}
        options={{title: 'Handoff'}}
      />
    </DiscoverStack.Navigator>
  );
}

export function RootNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator screenOptions={{headerShown: false}}>
        <Tab.Screen
          name="Discover"
          component={DiscoverStackNavigator}
          options={{title: 'Discover', headerShown: false}}
        />
        <Tab.Screen
          name="RecentContacts"
          component={RecentContactsScreen}
          options={{title: 'Recent Contacts', headerShown: true}}
        />
        <Tab.Screen
          name="Account"
          component={AccountScreen}
          options={{title: 'Account', headerShown: true}}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
