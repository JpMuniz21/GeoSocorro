import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function FlowHeader({ step }) {
  return (
    <View style={styles.container}>
      <Pressable accessibilityLabel="Voltar" onPress={() => router.back()} style={styles.backButton}>
        <Ionicons name="chevron-back" size={20} color="#132238" />
      </Pressable>
      <View style={styles.steps}>
        {[1, 2, 3].map((item) => (
          <View key={item} style={[styles.step, item <= step && styles.stepActive]} />
        ))}
      </View>
      <Text style={styles.stepText}>{step}/3</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', marginBottom: 24, gap: 14 },
  backButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: '#F7F8FA' },
  steps: { flex: 1, flexDirection: 'row', gap: 5 },
  step: { height: 4, flex: 1, borderRadius: 4, backgroundColor: '#E3E7ED' },
  stepActive: { backgroundColor: '#EE2636' },
  stepText: { fontSize: 12, fontWeight: '700', color: '#748093' },
});
