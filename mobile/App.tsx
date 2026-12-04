import React, { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import './src/services/backgroundSync';
import * as Notifications from 'expo-notifications';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

import { MainTabParamList, RootStackParamList } from './src/navigation/types';
import { InspectionProvider, useInspectionStore } from './src/context/InspectionContext';
import { colors } from './src/theme/theme';

import SplashScreen from './src/screens/SplashScreen';
import SignInScreen from './src/screens/SignInScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import MyRFIsScreen from './src/screens/MyRFIsScreen';
import SyncCenterScreen from './src/screens/SyncCenterScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import RFIDetailsScreen from './src/screens/RFIDetailsScreen';
import InspectionFormScreen from './src/screens/InspectionFormScreen';
import InspectionDecisionScreen from './src/screens/InspectionDecisionScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

function MainTabs() {
  const { syncQueue } = useInspectionStore();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.outlineVariant,
          height: 54 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof MaterialIcons.glyphMap = 'home';
          if (route.name === 'Home') iconName = 'home';
          else if (route.name === 'MyRFIs') iconName = 'assignment';
          else if (route.name === 'Sync') iconName = 'sync';
          else if (route.name === 'Profile') iconName = 'person';
          return (
            <View>
              <MaterialIcons name={iconName} size={size} color={color} />
              {route.name === 'Sync' && syncQueue.length > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    top: -1,
                    right: -2,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: '#fea619',
                  }}
                />
              )}
            </View>
          );
        },
      })}
    >
      <Tab.Screen name="Home" component={DashboardScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="MyRFIs" component={MyRFIsScreen} options={{ title: 'My RFIs' }} />
      <Tab.Screen name="Sync" component={SyncCenterScreen} options={{ title: 'Sync' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

export default function App() {
  useEffect(() => {
    const navigateFromNotification = (response: Notifications.NotificationResponse | null) => {
      const rfiCode = response?.notification?.request?.content?.data?.rfiCode;
      if (typeof rfiCode === 'string' && rfiCode && navigationRef.isReady()) {
        navigationRef.navigate('RFIDetails', { rfiId: rfiCode });
      }
    };

    Notifications.getLastNotificationResponseAsync()
      .then(navigateFromNotification)
      .catch(() => {});

    const sub = Notifications.addNotificationResponseReceivedListener(navigateFromNotification);
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <InspectionProvider>
        <NavigationContainer ref={navigationRef}>
          <StatusBar style="dark" />
          <Stack.Navigator initialRouteName="Splash" screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Splash" component={SplashScreen} />
            <Stack.Screen name="SignIn" component={SignInScreen} />
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="RFIDetails" component={RFIDetailsScreen} />
            <Stack.Screen name="InspectionForm" component={InspectionFormScreen} />
            <Stack.Screen name="InspectionDecision" component={InspectionDecisionScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </InspectionProvider>
    </SafeAreaProvider>
  );
}
