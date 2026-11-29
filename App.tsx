import { useCallback, useEffect } from 'react';
import { AppStateStatus } from 'react-native';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator, {
  navigateToVerificationResult,
} from './src/navigation/AppNavigator';
import ErrorBoundary from './src/components/ErrorBoundary';
import OfflineBanner from './src/components/OfflineBanner';
import { VerificationResult } from './src/types/document';
import { useAppState } from './src/utils/useAppState';

/**
 * App.tsx — root entry point.
 * Tracks AppState transitions and listens for notification taps to deep-link
 * directly to the corresponding verification result.
 */
export default function App() {
  const handleAppStateChange = useCallback(
    (nextState: AppStateStatus, prevState: AppStateStatus) => {
      if (prevState.match(/inactive|background/) && nextState === 'active') {
        // Returned to foreground; state & current screen remain preserved.
      }
    },
    [],
  );

  useAppState(handleAppStateChange);

  useEffect(() => {
    // Handle notification tap when app was launched from killed state
    Notifications.getLastNotificationResponseAsync().then((response) => {
      const result = response?.notification.request.content.data
        ?.result as VerificationResult | undefined;
      if (result) {
        navigateToVerificationResult(result);
      }
    });

    // Handle notification tap while app is running in background/foreground
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const result = response.notification.request.content.data
          ?.result as VerificationResult | undefined;
        if (result) {
          navigateToVerificationResult(result);
        }
      },
    );

    return () => {
      subscription.remove();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <OfflineBanner />
        <AppNavigator />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
