import { useCallback, useEffect, useState } from 'react';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Marca from '../components/Marca';
import { useRequest } from '../context/RequestContext';
import { geoSocorroApi } from '../services/geoSocorroApi';
import { iconeDaEmergencia, nomeDaEmergencia } from '../constants/emergencias';
import { distanciaKm, formatarKm, linkDeRota } from '../utils/distancia';

const VERMELHO = '#D63A3A';
const ATIVOS = ['notificada', 'aceita', 'em_deslocamento'];
const MOTIVOS_RECUSA = ['Equipe em outro atendimento', 'Viatura indisponível', 'Fora da área de cobertura'];

const etapas = {
  notificada: { rotulo: 'Novo chamado', cor: VERMELHO, fundo: '#FFF0F2' },
  aceita: { rotulo: 'Aceito · aguardando saída', cor: '#4F46E5', fundo: '#EEF0FF' },
  em_deslocamento: { rotulo: 'A caminho', cor: '#0369A1', fundo: '#E0F2FE' },
  finalizada: { rotulo: 'Finalizado', cor: '#047857', fundo: '#ECFDF5' },
  cancelada: { rotulo: 'Cancelado', cor: '#64748B', fundo: '#F1F5F9' },
};

const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');

export default function SocorristaScreen() {
  const { session, setSession } = useRequest();
  const token = session?.token;
  const unidadeId = session?.usuario?.unidadeId;
  const [chamados, setChamados] = useState([]);
  const [unidade, setUnidade] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(null); // id do chamado com ação em andamento
  const [recusando, setRecusando] = useState(null); // id do chamado escolhendo motivo
  const [erro, setErro] = useState('');

  // Busca chamados e unidade; `ativo` evita atualizar a tela depois de sair dela.
  const carregar = useCallback(
    async (ativo = () => true) => {
      if (!token) return;
      try {
        const [lista, unidades] = await Promise.all([geoSocorroApi.listOccurrences(token), geoSocorroApi.getUnits(token)]);
        if (!ativo()) return;
        setChamados(lista);
        setUnidade(unidades.find((u) => u.id === unidadeId) || null);
        setErro('');
      } catch (err) {
        if (ativo()) setErro(err.message || 'Não foi possível atualizar os chamados.');
      } finally {
        if (ativo()) setCarregando(false);
      }
    },
    [token, unidadeId]
  );

  // Atualiza a cada 5 s para receber novos chamados da Central.
  useEffect(() => {
    let montado = true;
    const atualizar = async () => {
      await carregar(() => montado);
    };
    atualizar();
    const intervalo = setInterval(atualizar, 5000);
    return () => {
      montado = false;
      clearInterval(intervalo);
    };
  }, [carregar]);

  async function executar(id, acao) {
    setEnviando(id);
    setErro('');
    try {
      await acao();
      setRecusando(null);
      await carregar();
    } catch (err) {
      setErro(err.message || 'Não foi possível concluir a ação.');
      await carregar();
    } finally {
      setEnviando(null);
    }
  }

  const aceitar = (id) => executar(id, () => geoSocorroApi.respondOccurrence(id, { aceite: true }, token));
  const recusar = (id, motivo) => executar(id, () => geoSocorroApi.respondOccurrence(id, { aceite: false, motivo }, token));
  const mudarStatus = (id, status) => executar(id, () => geoSocorroApi.updateStatus(id, status, token));

  function sair() {
    setSession(null);
    router.replace('/');
  }

  if (!token || session?.usuario?.perfil !== 'socorrista') return <Redirect href="/" />;

  const ativos = chamados.filter((c) => ATIVOS.includes(c.status));
  const encerrados = chamados.filter((c) => !ATIVOS.includes(c.status)).slice(0, 5);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.glow} />
        <View style={styles.headerTop}>
          <Marca variante="logoEscuro" altura={30} />
          <Pressable onPress={sair} style={styles.sairButton} accessibilityLabel="Sair">
            <Ionicons name="log-out-outline" size={18} color="#D8E0EC" />
            <Text style={styles.sairText}>Sair</Text>
          </Pressable>
        </View>
        <Text style={styles.headerLabel}>EQUIPE DE SOCORRO</Text>
        <Text style={styles.headerTitle}>{unidade?.nome || `Unidade ${unidadeId ?? ''}`}</Text>
        <Text style={styles.headerSub}>
          {session.usuario.nome}
          {unidade?.base ? ` · ${unidade.base}` : ''}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Chamados da unidade</Text>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>ao vivo</Text>
          </View>
        </View>

        {erro ? <Text style={styles.erro}>{erro}</Text> : null}

        {carregando ? (
          <ActivityIndicator color={VERMELHO} style={{ marginTop: 32 }} />
        ) : ativos.length === 0 ? (
          <View style={styles.vazio}>
            <View style={styles.vazioIcone}>
              <Ionicons name="checkmark-done" size={28} color="#047857" />
            </View>
            <Text style={styles.vazioTitulo}>Nenhum chamado no momento</Text>
            <Text style={styles.vazioTexto}>Quando a Central despachar sua unidade, o chamado aparece aqui automaticamente.</Text>
          </View>
        ) : (
          ativos.map((c) => (
            <ChamadoCard
              key={c.id}
              chamado={c}
              unidade={unidade}
              ocupado={enviando === c.id}
              escolhendoMotivo={recusando === c.id}
              onAceitar={() => aceitar(c.id)}
              onPedirRecusa={() => setRecusando(recusando === c.id ? null : c.id)}
              onRecusar={(motivo) => recusar(c.id, motivo)}
              onSair={() => mudarStatus(c.id, 'em_deslocamento')}
              onFinalizar={() => mudarStatus(c.id, 'finalizada')}
            />
          ))
        )}

        {encerrados.length ? (
          <>
            <Text style={[styles.sectionTitle, { marginTop: 26, marginBottom: 10 }]}>Atendimentos recentes</Text>
            {encerrados.map((c) => {
              const etapa = etapas[c.status] || etapas.cancelada;
              return (
                <View key={c.id} style={styles.encerrado}>
                  <Ionicons name={iconeDaEmergencia(c.tipo)} size={18} color="#64748B" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.encerradoTitulo}>#{c.id} · {nomeDaEmergencia(c.tipo)}</Text>
                    <Text style={styles.encerradoTexto}>{c.bairro} · {hora(c.criadaEm)}</Text>
                  </View>
                  <Text style={[styles.badge, { color: etapa.cor, backgroundColor: etapa.fundo }]}>{etapa.rotulo}</Text>
                </View>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ChamadoCard({ chamado: c, unidade, ocupado, escolhendoMotivo, onAceitar, onPedirRecusa, onRecusar, onSair, onFinalizar }) {
  const etapa = etapas[c.status];
  const km = formatarKm(distanciaKm(unidade, c));
  const endereco = [c.rua && `${c.rua}${c.numero ? `, ${c.numero}` : ''}`, c.bairro].filter(Boolean).join(' — ');
  const cidade = [c.cidade, c.estado].filter(Boolean).join('/');

  return (
    <View style={[styles.card, c.status === 'notificada' && styles.cardNovo]}>
      <View style={styles.cardTopo}>
        <View style={styles.tipoIcone}>
          <Ionicons name={iconeDaEmergencia(c.tipo)} size={22} color={VERMELHO} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardLabel}>CHAMADO #{c.id} · {hora(c.criadaEm)}</Text>
          <Text style={styles.cardTitulo}>{nomeDaEmergencia(c.tipo)}</Text>
        </View>
        <Text style={[styles.badge, { color: etapa.cor, backgroundColor: etapa.fundo }]}>{etapa.rotulo}</Text>
      </View>

      <View style={styles.local}>
        <Ionicons name="location" size={18} color={VERMELHO} style={{ marginTop: 1 }} />
        <View style={{ flex: 1 }}>
          <Text style={styles.localTexto}>{endereco || 'Endereço não informado'}</Text>
          <Text style={styles.localSub}>
            {cidade}
            {km ? ` · a ${km} da base` : ''}
          </Text>
        </View>
      </View>

      {c.descricao ? <Text style={styles.descricao}>“{c.descricao}”</Text> : null}

      <Pressable style={styles.rotaButton} onPress={() => Linking.openURL(linkDeRota(c))}>
        <Ionicons name="navigate" size={16} color="#0369A1" />
        <Text style={styles.rotaText}>Abrir rota no mapa</Text>
      </Pressable>

      {ocupado ? (
        <ActivityIndicator color={VERMELHO} style={{ marginTop: 14 }} />
      ) : c.status === 'notificada' ? (
        <>
          <View style={styles.acoes}>
            <Pressable style={styles.recusarButton} onPress={onPedirRecusa}>
              <Text style={styles.recusarText}>Recusar</Text>
            </Pressable>
            <Pressable style={styles.primario} onPress={onAceitar}>
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              <Text style={styles.primarioText}>Aceitar chamado</Text>
            </Pressable>
          </View>
          {escolhendoMotivo ? (
            <View style={styles.motivos}>
              <Text style={styles.motivosTitulo}>Motivo da recusa (o chamado vai para a próxima unidade mais próxima):</Text>
              {MOTIVOS_RECUSA.map((motivo) => (
                <Pressable key={motivo} style={styles.motivo} onPress={() => onRecusar(motivo)}>
                  <Text style={styles.motivoText}>{motivo}</Text>
                  <Ionicons name="chevron-forward" size={16} color="#9AA6B7" />
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : c.status === 'aceita' ? (
        <Pressable style={[styles.primario, styles.full]} onPress={onSair}>
          <Ionicons name="car" size={18} color="#FFFFFF" />
          <Text style={styles.primarioText}>Sair para o atendimento</Text>
        </Pressable>
      ) : (
        <Pressable style={[styles.primario, styles.full, styles.finalizar]} onPress={onFinalizar}>
          <Ionicons name="flag" size={18} color="#FFFFFF" />
          <Text style={styles.primarioText}>Finalizar atendimento</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: '#15233A', paddingHorizontal: 24, paddingTop: 18, paddingBottom: 24, overflow: 'hidden' },
  glow: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: VERMELHO, opacity: 0.25, top: -120, right: -60 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  sairButton: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.08)' },
  sairText: { color: '#D8E0EC', fontSize: 13, fontWeight: '700' },
  headerLabel: { color: '#FF8A8A', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  headerTitle: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', marginTop: 4, letterSpacing: -0.5 },
  headerSub: { color: '#B9C4D4', fontSize: 13, marginTop: 4 },
  content: { padding: 20, paddingBottom: 40 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { color: '#132238', fontSize: 16, fontWeight: '800' },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#ECFDF5', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#10B981' },
  liveText: { color: '#047857', fontSize: 11, fontWeight: '800' },
  erro: { color: '#C81E2D', fontSize: 13, marginBottom: 10 },
  vazio: { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5EAF0', padding: 28 },
  vazioIcone: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  vazioTitulo: { color: '#18263A', fontSize: 15, fontWeight: '800' },
  vazioTexto: { color: '#738096', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 6 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E5EAF0', padding: 16, marginBottom: 14, shadowColor: '#15233A', shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 },
  cardNovo: { borderColor: '#F3A7A7', borderWidth: 1.5 },
  cardTopo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tipoIcone: { width: 44, height: 44, borderRadius: 13, backgroundColor: '#FFF0F2', alignItems: 'center', justifyContent: 'center' },
  cardLabel: { color: '#8895A7', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  cardTitulo: { color: '#18263A', fontSize: 16, fontWeight: '800', marginTop: 2 },
  badge: { overflow: 'hidden', borderRadius: 8, fontSize: 10.5, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 4 },
  local: { flexDirection: 'row', gap: 8, marginTop: 14, backgroundColor: '#F7F9FC', borderRadius: 12, padding: 12 },
  localTexto: { color: '#25354A', fontSize: 14, fontWeight: '700' },
  localSub: { color: '#6F7D91', fontSize: 12, marginTop: 3 },
  descricao: { color: '#4A5A70', fontSize: 13, lineHeight: 19, fontStyle: 'italic', marginTop: 10 },
  rotaButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: '#BAE6FD', backgroundColor: '#F0F9FF' },
  rotaText: { color: '#0369A1', fontSize: 13, fontWeight: '800' },
  acoes: { flexDirection: 'row', gap: 10, marginTop: 12 },
  primario: { flex: 1, flexDirection: 'row', gap: 7, minHeight: 50, borderRadius: 14, backgroundColor: VERMELHO, alignItems: 'center', justifyContent: 'center' },
  full: { marginTop: 12, flex: 0 },
  finalizar: { backgroundColor: '#047857' },
  primarioText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  recusarButton: { minHeight: 50, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1, borderColor: '#E5EAF0', alignItems: 'center', justifyContent: 'center' },
  recusarText: { color: '#475569', fontSize: 14, fontWeight: '800' },
  motivos: { marginTop: 12, borderTopWidth: 1, borderColor: '#EEF1F5', paddingTop: 10 },
  motivosTitulo: { color: '#6F7D91', fontSize: 12, marginBottom: 6 },
  motivo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#F7F9FC', marginTop: 6 },
  motivoText: { color: '#25354A', fontSize: 13, fontWeight: '700' },
  encerrado: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#EEF1F5', padding: 12, marginBottom: 8 },
  encerradoTitulo: { color: '#25354A', fontSize: 13, fontWeight: '700' },
  encerradoTexto: { color: '#8895A7', fontSize: 12, marginTop: 2 },
});
