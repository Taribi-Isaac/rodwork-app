import React from 'react';
import {Text} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useAuth} from '../contexts/AuthContext';
import {DiscoverHomeScreen} from '../screens/DiscoverHomeScreen';
import {ResultsScreen} from '../screens/ResultsScreen';
import {ProviderDetailScreen} from '../screens/ProviderDetailScreen';
import {CallGateScreen} from '../screens/CallGateScreen';
import {RecentContactsScreen} from '../screens/RecentContactsScreen';
import {AccountScreen} from '../screens/AccountScreen';
import {LoginPhoneScreen} from '../screens/auth/LoginPhoneScreen';
import {LoginOtpScreen} from '../screens/auth/LoginOtpScreen';
import {PendingReviewHost} from '../components/PendingReviewHost';
import {ProviderHomeScreen} from '../screens/provider/ProviderHomeScreen';
import {PremiumScreen} from '../screens/provider/PremiumScreen';
import {PromotionScreen} from '../screens/provider/PromotionScreen';
import {ProviderProfileScreen} from '../screens/provider/ProviderProfileScreen';
import {EditProviderProfileScreen} from '../screens/provider/EditProviderProfileScreen';
import {ProviderAvailabilityScreen} from '../screens/provider/ProviderAvailabilityScreen';
import {ProviderReviewsScreen} from '../screens/provider/ProviderReviewsScreen';
import {useTheme} from '../theme/ThemeProvider';
import {navigationRef} from './navigationRef';
import type {
  AuthStackParamList,
  DiscoverStackParamList,
  ProviderHomeStackParamList,
  ProviderProfileStackParamList,
  RootStackParamList,
  RootTabParamList,
} from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();
const DiscoverStack = createNativeStackNavigator<DiscoverStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const ProviderHomeStack =
  createNativeStackNavigator<ProviderHomeStackParamList>();
const ProviderProfileStack =
  createNativeStackNavigator<ProviderProfileStackParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();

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

function AuthStackNavigator() {
  const {colors} = useTheme();
  return (
    <AuthStack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: {backgroundColor: colors.surface},
      }}>
      <AuthStack.Screen name="LoginPhone" component={LoginPhoneScreen} />
      <AuthStack.Screen name="LoginOtp" component={LoginOtpScreen} />
    </AuthStack.Navigator>
  );
}

function TabIcon({label}: {label: string}) {
  return <Text style={{fontSize: 18}}>{label}</Text>;
}

function CustomerTabs() {
  const {colors, mode} = useTheme();
  return (
    <Tab.Navigator
      key={`customer-tabs-${mode}`}
      screenOptions={{
        headerShown: false,
        headerStyle: {backgroundColor: colors.surface},
        headerTintColor: colors.textPrimary,
        headerTitleStyle: {color: colors.textPrimary},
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
  );
}

function ProviderHomeStackNavigator() {
  const {colors} = useTheme();
  return (
    <ProviderHomeStack.Navigator
      screenOptions={{
        headerStyle: {backgroundColor: colors.surface},
        headerTintColor: colors.brandDeepBlue,
        headerTitleStyle: {color: colors.textPrimary},
      }}>
      <ProviderHomeStack.Screen
        name="ProviderHomeMain"
        component={ProviderHomeScreen}
        options={{headerShown: false, title: 'Home'}}
      />
      <ProviderHomeStack.Screen
        name="Premium"
        component={PremiumScreen}
        options={{title: 'Go Premium'}}
      />
      <ProviderHomeStack.Screen
        name="Promotion"
        component={PromotionScreen}
        options={{title: 'Boost Profile'}}
      />
    </ProviderHomeStack.Navigator>
  );
}

function ProviderProfileStackNavigator() {
  const {colors} = useTheme();
  return (
    <ProviderProfileStack.Navigator
      screenOptions={{
        headerStyle: {backgroundColor: colors.surface},
        headerTintColor: colors.brandDeepBlue,
        headerTitleStyle: {color: colors.textPrimary},
      }}>
      <ProviderProfileStack.Screen
        name="ProviderProfileMain"
        component={ProviderProfileScreen}
        options={{title: 'Profile'}}
      />
      <ProviderProfileStack.Screen
        name="EditProviderProfile"
        component={EditProviderProfileScreen}
        options={{title: 'Edit Profile'}}
      />
    </ProviderProfileStack.Navigator>
  );
}

function ProviderTabs() {
  const {colors, mode} = useTheme();
  return (
    <Tab.Navigator
      key={`provider-tabs-${mode}`}
      screenOptions={{
        headerShown: false,
        headerStyle: {backgroundColor: colors.surface},
        headerTintColor: colors.textPrimary,
        headerTitleStyle: {color: colors.textPrimary},
        tabBarActiveTintColor: colors.brandDeepBlue,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {backgroundColor: colors.surface, minHeight: 56},
      }}>
      <Tab.Screen
        name="ProviderHome"
        component={ProviderHomeStackNavigator}
        options={{
          title: 'Home',
          tabBarLabel: 'Home',
          tabBarIcon: () => <TabIcon label="🏠" />,
        }}
      />
      <Tab.Screen
        name="ProviderProfile"
        component={ProviderProfileStackNavigator}
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: () => <TabIcon label="🧰" />,
        }}
      />
      <Tab.Screen
        name="ProviderAvailability"
        component={ProviderAvailabilityScreen}
        options={{
          title: 'Availability',
          tabBarLabel: 'Availability',
          headerShown: true,
          tabBarIcon: () => <TabIcon label="📍" />,
        }}
      />
      <Tab.Screen
        name="ProviderReviews"
        component={ProviderReviewsScreen}
        options={{
          title: 'Reviews',
          tabBarLabel: 'Reviews',
          headerShown: true,
          tabBarIcon: () => <TabIcon label="★" />,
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
  );
}

function MainTabs() {
  const {currentRole} = useAuth();
  return currentRole === 'provider' ? <ProviderTabs /> : <CustomerTabs />;
}

export function RootNavigator() {
  return (
    <NavigationContainer ref={navigationRef}>
      <RootStack.Navigator screenOptions={{headerShown: false}}>
        <RootStack.Screen name="Main" component={MainTabs} />
        <RootStack.Screen
          name="Auth"
          component={AuthStackNavigator}
          options={{presentation: 'modal'}}
        />
      </RootStack.Navigator>
      <PendingReviewHost />
    </NavigationContainer>
  );
}
