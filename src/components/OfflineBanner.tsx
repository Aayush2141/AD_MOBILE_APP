import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetworkStatus } from '../utils/useNetworkStatus';
import { colors, fontSizes, fontWeights, spacing } from '../constants/theme';

/**
 * OfflineBanner — slim banner rendered at the top of the app whenever
 * the device loses internet connectivity.
 */
export default function OfflineBanner() {
  const { isOffline } = useNetworkStatus();
  const insets = useSafeAreaInsets();

  if (!isOffline) return null;

  return (
    <View style={[styles.banner, { paddingTop: Math.max(insets.top, spacing.xs) }]}>
      <Text style={styles.text}>
        Offline — verifications will be saved and can be retried when back online
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.error,
    paddingBottom: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: colors.white,
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semiBold,
    textAlign: 'center',
  },
});
