import { useEffect, useState } from 'react';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRequest } from '../context/RequestContext';
import { nomeDaEmergencia } from '../constants/emergencias';
import Marca from '../components/Marca';
import { geoSocorroApi } from '../services/geoSocorroApi';

const steps = [
  { title: 'Chamado recebido', text: 'Sua solicitação foi registrada.' },
  { title: 'Em análise pela Central', text: 'A Central está validando as informações.' },
  { title: 'Unidade notificada', text: 'Uma unidade foi acionada para o atendimento.' },
  { title: 'Equipe a caminho', text: 'A equipe está em deslocamento para o local.' },
  { title: 'Atendimento finalizado', text: 'O atendimento foi concluído.' },
];

const stageByStatus = {
  aberta: 1,
  notificada: 2,
  aceita: 2,
  em_deslocamento: 3,
  finalizada: 4,
};

const statusLabels = {
  aberta: 'Em análise pela Central',
  notificada: 'Unidade notificada',
  aceita: 'Equipe aceitou o chamado',
  em_deslocamento: 'Equipe a caminho',
  finalizada: 'Atendimento finalizado',
  cancelada: 'Chamado cancelado',
};

export default function TrackingScreen() {
  const { protocol, session } = useRequest();
  const protocolId = protocol?.id;
  const [occurrence, setOccurrence] = useState(protocol);
  const [history, setHistory] = useState([]);
  const [updateError, setUpdateError] = useState('');

  useEffect(() => {
    if (!protocol?.id || !session?.token || typeof protocol.id !== 'number') return undefined;

    let active = true;
    const refresh = async () => {
      try {
        const [updated, events] = await Promise.all([
          geoSocorroApi.getOccurrence(protocol.id, session.token),
          geoSocorroApi.getHistory(protocol.id, session.token),
        ]);
        if (active) {
          setOccurrence(updated);
          setHistory(events);
          setUpdateError('');
        }
      } catch {
        if (active) setUpdateError('Não foi possível atualizar o status agora.');
      }
    };

    refresh();
    const interval = setInterval(refresh, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [protocol?.id, session?.token]);

  const currentStatus = occurrence?.status || protocol?.status || 'aberta';
  const stage = stageByStatus[currentStatus] ?? 0;
  const eventTime = (action) => history.find((event) => event.acao === action)?.em;
  const formatTime = (time) => time ? new Date(time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';
  const timeline = steps.map((item, index) => ({
    ...item,
    active: index <= stage,
    time: formatTime(eventTime(['solicitacao_criada', 'analise_iniciada', 'notificada', 'status_em_deslocamento', 'status_finalizada'][index])),
  }));

  // Não apaga o chamado: "Meus chamados", na tela inicial, volta para este acompanhamento.
  function voltarAoInicio() {
    router.replace('/');
  }

  // Sem chamado em andamento (ex.: página recarregada ou aberta direto pela URL), volta ao início.
  if (!protocolId) return <Redirect href="/" />;

  // Dados do próprio chamado (não do formulário, que é limpo ao pedir uma nova ajuda).
  const local = occurrence || protocol;
  const cidadeUf = [local.cidade, local.estado].filter(Boolean).join('/');
  const complemento = [local.bairro, cidadeUf].filter(Boolean).join(' · ');

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.successIcon}><Ionicons name="checkmark" size={40} color="#FFFFFF" /></View>
        <Text style={styles.title}>Chamado enviado!</Text>
        <Text style={styles.subtitle}>{statusLabels[currentStatus] || 'A Central recebeu sua solicitação.'}</Text>

        <View style={styles.protocolCard}>
          <View style={styles.protocolSymbol}><Marca variante="icone" altura={24} /></View>
          <View style={styles.protocolInfo}><Text style={styles.protocolLabel}>OCORRÊNCIA</Text><Text style={styles.protocol}>#{protocolId}</Text><Text style={styles.protocolType}>{nomeDaEmergencia(local.tipo)}</Text></View>
          <Text style={styles.statusBadge}>{statusLabels[currentStatus] || currentStatus}</Text>
        </View>

        <Text style={styles.sectionTitle}>Acompanhamento</Text>
        {updateError ? <Text style={styles.updateError}>{updateError}</Text> : <Text style={styles.updateInfo}>Atualiza automaticamente a cada 5 segundos</Text>}
        <View style={styles.timeline}>
          {timeline.map((item, index) => (
            <View key={item.title} style={styles.timelineItem}>
              <View style={styles.rail}><View style={[styles.dot, item.active && styles.dotActive]} />{index < timeline.length - 1 ? <View style={[styles.line, item.active && styles.lineActive]} /> : null}</View>
              <View style={styles.timelineCopy}><View style={styles.timelineHeader}><Text style={[styles.timelineTitle, item.active && styles.timelineTitleActive]}>{item.title}</Text><Text style={styles.timelineTime}>{item.time}</Text></View>{item.text ? <Text style={styles.timelineText}>{item.text}</Text> : null}</View>
            </View>
          ))}
        </View>

        <View style={styles.addressCard}><Text style={styles.addressLabel}>LOCAL INFORMADO</Text><Text style={styles.address}>{local.rua || 'Endereço da ocorrência'}{local.numero ? `, ${local.numero}` : ''}</Text>{complemento ? <Text style={styles.addressSub}>{complemento}</Text> : null}</View>
      </ScrollView>
      <View style={styles.footer}><Pressable onPress={voltarAoInicio} style={styles.button}><Text style={styles.buttonText}>Voltar ao início</Text></Pressable></View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' }, content: { padding: 24, paddingTop: 42, paddingBottom: 105 }, successIcon: { alignSelf: 'center', width: 72, height: 72, borderRadius: 36, backgroundColor: '#D63A3A', alignItems: 'center', justifyContent: 'center', marginBottom: 18, shadowColor: '#D63A3A', shadowOpacity: 0.25, shadowRadius: 14, elevation: 5 },   title: { textAlign: 'center', color: '#132238', fontSize: 27, fontWeight: '800', letterSpacing: -0.6 }, subtitle: { textAlign: 'center', color: '#68758A', fontSize: 14, lineHeight: 21, marginTop: 8, paddingHorizontal: 16 },
  protocolCard: { marginTop: 27, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6EAF0', padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12, shadowColor: '#1B2A3D', shadowOpacity: 0.05, shadowRadius: 12, elevation: 2 }, protocolSymbol: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#FFF0F2', justifyContent: 'center', alignItems: 'center' }, protocolInfo: { flex: 1 }, protocolLabel: { color: '#8895A7', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 }, protocol: { color: '#18263A', fontSize: 17, fontWeight: '800', marginTop: 2 }, protocolType: { color: '#69778C', fontSize: 11, marginTop: 2 }, statusBadge: { flexShrink: 0, color: '#B91C2A', backgroundColor: '#FFF0F2', overflow: 'hidden', borderRadius: 8, fontSize: 10, paddingHorizontal: 8, paddingVertical: 4, fontWeight: '800', textAlign: 'center' },
  sectionTitle: { color: '#1B2A3D', fontSize: 15, fontWeight: '800', marginTop: 27, marginBottom: 6 }, updateInfo: { color: '#748196', fontSize: 11, marginBottom: 15 }, updateError: { color: '#C81E2D', fontSize: 11, marginBottom: 15 }, timeline: { gap: 0 }, timelineItem: { flexDirection: 'row', minHeight: 63 }, rail: { width: 27, alignItems: 'center' }, dot: { width: 12, height: 12, borderRadius: 7, borderWidth: 2, borderColor: '#D8DEE8', backgroundColor: '#FFFFFF', zIndex: 1 }, dotActive: { backgroundColor: '#D63A3A', borderColor: '#D63A3A' }, line: { position: 'absolute', top: 12, bottom: -1, width: 2, backgroundColor: '#E1E6ED' }, lineActive: { backgroundColor: '#F9A1A9' }, timelineCopy: { flex: 1, paddingBottom: 15 }, timelineHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 }, timelineTitle: { color: '#7D899B', fontSize: 14, fontWeight: '700', flex: 1 }, timelineTime: { color: '#7D899B', fontSize: 12, fontWeight: '700' }, timelineTitleActive: { color: '#1A2A3E' }, timelineText: { color: '#7D899B', fontSize: 12, marginTop: 4, lineHeight: 17 },
  addressCard: { marginTop: 9, backgroundColor: '#F7F9FC', borderRadius: 14, padding: 15 }, addressLabel: { color: '#8290A2', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 }, address: { color: '#25354A', fontSize: 14, fontWeight: '800', marginTop: 7 }, addressSub: { color: '#6F7D91', fontSize: 12, marginTop: 4 }, footer: { padding: 16, borderTopWidth: 1, borderColor: '#EEF1F5' }, button: { minHeight: 53, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#D63A3A', borderRadius: 14 }, buttonText: { color: '#D63A3A', fontWeight: '800', fontSize: 14 },
});
