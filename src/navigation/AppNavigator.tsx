import React from 'react';
import { Text } from 'react-native';
import {
  createNavigationContainerRef,
  NavigationContainer,
  NavigatorScreenParams,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import HomeScreen from '../screens/HomeScreen';
import BiodataScreen from '../screens/BiodataScreen';
import UploadScreen from '../screens/UploadScreen';
import PreviewScreen from '../screens/PreviewScreen';
import ProcessingScreen from '../screens/ProcessingScreen';
import ResultScreen from '../screens/ResultScreen';
import HistoryScreen from '../screens/HistoryScreen';
import HistoryDetailScreen from '../screens/HistoryDetailScreen';
import VacanciesScreen from '../screens/VacanciesScreen';
import { colors } from '../constants/theme';
import { Biodata } from '../types/biodata';
import { DocumentType, VerificationResult } from '../types/document';
import { HistoryEntry } from '../services/historyStorage';
import { PickedFile } from '../services/filePicker';
import { Vacancy } from '../types/vacancy';

/** Stack param list for the Verify tab */
export type RootStackParamList = {
  Home: undefined;
  Vacancies: undefined;
  Biodata: { vacancy?: Vacancy };
  Upload: { biodata: Biodata; vacancy?: Vacancy };
  Preview: { biodata: Biodata; documentType: DocumentType; file: PickedFile };
  Processing: { biodata: Biodata; documentType: DocumentType; file: PickedFile };
  Result: { result: VerificationResult };
};

/** Stack param list for the History tab */
export type HistoryStackParamList = {
  HistoryList: undefined;
  HistoryDetail: { entry: HistoryEntry };
};

/** Root bottom tab param list */
export type RootTabParamList = {
  Verify: NavigatorScreenParams<RootStackParamList> | undefined;
  History: NavigatorScreenParams<HistoryStackParamList> | undefined;
};

export const navigationRef = createNavigationContainerRef<RootTabParamList>();

/**
 * Deep-links directly to ResultScreen with the provided VerificationResult
 * (e.g. when tapping a local notification).
 */
export function navigateToVerificationResult(result: VerificationResult): void {
  if (!navigationRef.isReady()) return;
  navigationRef.navigate('Verify', {
    screen: 'Result',
    params: { result },
  });
}

const VerifyStack = createNativeStackNavigator<RootStackParamList>();
const HistoryStack = createNativeStackNavigator<HistoryStackParamList>();
const Tab = createBottomTabNavigator<RootTabParamList>();

const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.primary },
  headerTintColor: colors.white,
  headerTitleStyle: { fontWeight: 'bold' as const },
};

function VerifyNavigator() {
  return (
    <VerifyStack.Navigator
      initialRouteName="Home"
      screenOptions={stackScreenOptions}
    >
      <VerifyStack.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: 'DocVerify' }}
      />
      <VerifyStack.Screen
        name="Vacancies"
        component={VacanciesScreen}
        options={{ title: 'DRDO RAC Vacancies' }}
      />
      <VerifyStack.Screen
        name="Biodata"
        component={BiodataScreen}
        options={{ title: 'Applicant Biodata' }}
      />
      <VerifyStack.Screen
        name="Upload"
        component={UploadScreen}
        options={{ title: 'Upload Document' }}
      />
      <VerifyStack.Screen
        name="Preview"
        component={PreviewScreen}
        options={{ title: 'Preview Document' }}
      />
      <VerifyStack.Screen
        name="Processing"
        component={ProcessingScreen}
        options={{ title: 'Verifying Document' }}
      />
      <VerifyStack.Screen
        name="Result"
        component={ResultScreen}
        options={{ title: 'Verification Result' }}
      />
    </VerifyStack.Navigator>
  );
}

function HistoryNavigator() {
  return (
    <HistoryStack.Navigator
      initialRouteName="HistoryList"
      screenOptions={stackScreenOptions}
    >
      <HistoryStack.Screen
        name="HistoryList"
        component={HistoryScreen}
        options={{ title: 'Verification History' }}
      />
      <HistoryStack.Screen
        name="HistoryDetail"
        component={HistoryDetailScreen}
        options={{ title: 'Verification Details' }}
      />
    </HistoryStack.Navigator>
  );
}

/**
 * AppNavigator — bottom tabs ("Verify" and "History"), each hosting
 * its own native stack navigator so back buttons & gestures work naturally.
 */
export default function AppNavigator() {
  return (
    <NavigationContainer ref={navigationRef}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.highlight,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
          },
        }}
      >
        <Tab.Screen
          name="Verify"
          component={VerifyNavigator}
          options={{
            tabBarLabel: 'Verify',
            tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>🛡️</Text>,
          }}
        />
        <Tab.Screen
          name="History"
          component={HistoryNavigator}
          options={{
            tabBarLabel: 'History',
            tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>🕘</Text>,
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
