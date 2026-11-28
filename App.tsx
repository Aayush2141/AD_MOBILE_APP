import { useCallback } from 'react';
import { AppStateStatus } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import { useAppState } from './src/utils/useAppState';

/**
 * App.tsx — root entry point.
 * Tracks AppState transitions and delegates routing to AppNavigator.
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

  return (
    <SafeAreaProvider>
      <AppNavigator />
    </SafeAreaProvider>
  );
}
