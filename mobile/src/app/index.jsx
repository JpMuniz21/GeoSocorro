import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Marca from '../components/Marca';
import { useRequest } from '../context/RequestContext';

export default function HomeScreen() {
  // Pedir ajuda não exige conta: o chamado enviado fica guardado neste aparelho
  // (sessão anônima) e "Meus chamados" volta direto para o acompanhamento.
  const { protocol, resetRequest } = useRequest();
  const temChamado = typeof protocol?.id === 'number';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.hero}>
        <View style={styles.glowOne} />
        <View style={styles.glowTwo} />
        <Marca variante="logoEscuro" altura={44} style={styles.logo} />
        <Text style={styles.title}>Ajuda Rápida</Text>
        <Text style={styles.subtitle}>Solicite atendimento e acompanhe sua ocorrência em um só lugar.</Text>
      </View>

      <View style={styles.panel}>
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Ambiente de simulação</Text>
          <Text style={styles.noticeText}>Este aplicativo é acadêmico. Em uma emergência real, ligue 192.</Text>
        </View>

        <Pressable style={styles.primaryButton} onPress={() => { resetRequest(); router.push('/location'); }}>
          <Ionicons name="medical" size={18} color="#FFFFFF" />
          <Text style={styles.primaryText}>Solicitar ajuda</Text>
        </Pressable>

        <Pressable style={[styles.secondaryButton, !temChamado && styles.semChamado]} disabled={!temChamado} onPress={() => router.push('/tracking')}>
          <Ionicons name="time-outline" size={24} color="#D63A3A" />
          <View>
            <Text style={styles.secondaryTitle}>Meus chamados</Text>
            <Text style={styles.secondaryText}>{temChamado ? `Acompanhe o chamado #${protocol.id}` : 'Nenhum chamado enviado deste aparelho'}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#9AA6B7" style={styles.chevron} />
        </Pressable>

        <Pressable style={styles.equipeLink} onPress={() => router.push('/auth')}>
          <Ionicons name="shield-checkmark-outline" size={16} color="#475569" />
          <Text style={styles.equipeText}>Sou da equipe de socorro</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  hero: { flex: 1, backgroundColor: '#15233A', paddingHorizontal: 30, justifyContent: 'flex-end', paddingBottom: 40, overflow: 'hidden' },
  glowOne: { position: 'absolute', width: 280, height: 280, borderRadius: 140, backgroundColor: '#D63A3A', opacity: 0.28, top: -130, right: -65 },
  glowTwo: { position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: '#FFFFFF', opacity: 0.06, bottom: -90, left: -35 },
  logo: { marginBottom: 26, marginLeft: -4 },
  title: { color: '#FFFFFF', fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  subtitle: { color: '#D8E0EC', fontSize: 16, lineHeight: 24, marginTop: 10, maxWidth: 290 },
  panel: { padding: 24, paddingTop: 28, paddingBottom: 32, gap: 15 },
  notice: { backgroundColor: '#FFF1F2', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#FFE0E3' },
  noticeTitle: { color: '#B91C2A', fontWeight: '800', fontSize: 13, marginBottom: 3 },
  noticeText: { color: '#7F2832', fontSize: 12, lineHeight: 17 },
  primaryButton: { minHeight: 58, borderRadius: 16, backgroundColor: '#D63A3A', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9, shadowColor: '#D63A3A', shadowOpacity: 0.24, shadowRadius: 12, elevation: 4 },
  primaryText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  secondaryButton: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: '#FFFFFF', padding: 16, borderRadius: 16, borderColor: '#E5EAF0', borderWidth: 1 },
  secondaryTitle: { color: '#18263A', fontSize: 15, fontWeight: '800' },
  secondaryText: { color: '#758195', fontSize: 12, marginTop: 2 },
  semChamado: { opacity: 0.55 },
  chevron: { marginLeft: 'auto' },
  equipeLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4 },
  equipeText: { color: '#475569', fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
});
