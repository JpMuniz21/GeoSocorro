import { Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { RequestProvider } from '../context/RequestContext';

export default function RootLayout() {
  return (
    <RequestProvider>
      <StatusBar style="dark" />
      {/* No navegador o app fica numa coluna centralizada com largura de celular. */}
      <View style={styles.page}>
        <View style={styles.app}>
          <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
        </View>
      </View>
    </RequestProvider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Platform.OS === 'web' ? '#E9EDF2' : '#FFFFFF' },
  app: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 480 : undefined,
    alignSelf: 'center',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    ...(Platform.OS === 'web' ? { boxShadow: '0 0 24px rgba(21, 35, 58, 0.08)' } : null),
  },
});
