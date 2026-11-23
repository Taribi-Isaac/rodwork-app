import React from 'react';
import {Text} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {DiscoverHomeScreen} from '../screens/DiscoverHomeScreen';
import {ResultsScreen} from '../screens/ResultsScreen';
import {ProviderDetailScreen} from '../screens/ProviderDetailScreen';
import {CallGateScreen} from '../screens/CallGateScreen';
import {RecentContactsScreen} from '../screens/RecentContactsScreen';
import {AccountScreen} from '../screens/AccountScreen';
import {useTheme} from '../theme/ThemeProvider';
import type {DiscoverStackParamList, RootTabParamList} from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();
const DiscoverStack = createNativeStackNavigator<DiscoverStackParamList>();

function DiscoverStackNavigator() {
  const {colors} = useTheme();
  return (
    <DiscoverStack.Navigator
      screenOptions={{
        headerStyle: {backgroundColor: colors.surface},
        headerTintColor: colors.brandDeepBlue,
        headerTitleStyle: {color: colors.textPrimary},
      }}>
      <DiscoverStack.Screen
        name="DiscoverHome"
        component={DiscoverHomeScreen}
        options={{title: 'Discover', headerShown: false}}
      />
      <DiscoverStack.Screen
        name="Results"
        component={ResultsScreen}
        options={{title: 'Providers near you'}}
      />
      <DiscoverStack.Screen
        name="ProviderDetail"
        component={ProviderDetailScreen}
        options={{title: 'Provider'}}
      />
      <DiscoverStack.Screen
        name="CallGate"
        component={CallGateScreen}
        options={{title: 'Call'}}
      />
    </DiscoverStack.Navigator>
  );
}

function TabIcon({label}: {label: string}) {
  return <Text style={{fontSize: 18}}>{label}</Text>;
}

export function RootNavigator() {
  const {colors} = useTheme();

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.brandDeepBlue,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: {backgroundColor: colors.surface, minHeight: 56},
        }}>
        <Tab.Screen
          name="Discover"
          component={DiscoverStackNavigator}
          options={{
            title: 'Discover',
            tabBarLabel: 'Discover',
            tabBarIcon: () => <TabIcon label="🔍" />,
            // TODO M10: replace emoji placeholders with real icon set
          }}
        />
        <Tab.Screen
          name="RecentContacts"
          component={RecentContactsScreen}
          options={{
            title: 'Recent',
            tabBarLabel: 'Recent',
            headerShown: true,
            tabBarIcon: () => <TabIcon label="👤" />,
          }}
        />
        <Tab.Screen
          name="Account"
          component={AccountScreen}
          options={{
            title: 'Account',
            tabBarLabel: 'Account',
            headerShown: true,
            tabBarIcon: () => <TabIcon label="⚙" />,
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
