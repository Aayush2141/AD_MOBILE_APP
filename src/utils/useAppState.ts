import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';

/**
 * useAppState — tracks the current React Native AppState ('active',
 * 'background', 'inactive', etc.) and fires an optional callback when
 * transitioning between foreground and background.
 */
export function useAppState(
  onChange?: (nextState: AppStateStatus, prevState: AppStateStatus) => void,
): AppStateStatus {
  const initialState: AppStateStatus =
    (AppState.currentState as AppStateStatus | null | undefined) ?? 'active';
  const [appState, setAppState] = useState<AppStateStatus>(initialState);
  const appStateRef = useRef<AppStateStatus>(initialState);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;
      setAppState(nextState);
      onChange?.(nextState, prevState);
    });

    return () => {
      subscription.remove();
    };
  }, [onChange]);

  return appState;
}
