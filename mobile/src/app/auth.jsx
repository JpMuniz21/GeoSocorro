import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Marca from '../components/Marca';
import { useRequest } from '../context/RequestContext';
import { geoSocorroApi } from '../services/geoSocorroApi';

// Contas de demonstração do seed do backend. Só preenchem o login em desenvolvimento
// (expo start); na versão publicada (expo export) os campos começam vazios.
const DEMO = {
  equipe: { email: 'socorrista3@geosocorro.local', senha: 'socorro123' },
  usuario: { email: 'usuario@geosocorro.local', senha: 'usuario123' },
};

export default function AuthScreen() {
  const { setSession } = useRequest();
  // /auth?perfil=socorrista abre o acesso da equipe.
  const equipe = useLocalSearchParams().perfil === 'socorrista';
  const demo = __DEV__ ? DEMO[equipe ? 'equipe' : 'usuario'] : null;
  const [mode, setMode] = useState('login');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState(demo?.email ?? '');
  const [senha, setSenha] = useState(demo?.senha ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') await geoSocorroApi.register({ nome, email, senha });
      const session = await geoSocorroApi.login({ email, senha });
      const { perfil } = session.usuario;
      if (perfil !== 'usuario' && perfil !== 'socorrista') {
        throw new Error('Este app é para quem pede ajuda e para as equipes de socorro. A Central usa o painel web.');
      }
      setSession(session);
      // Socorrista vai para os chamados da unidade; cidadão segue o fluxo de pedir ajuda.
      router.replace(perfil === 'socorrista' ? '/socorrista' : '/location');
    } catch (err) {
      setError(err.message || 'Não foi possível acessar sua conta.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <View style={styles.symbol}><Marca variante="icone" altura={32} /></View>
        <Text style={styles.title}>{equipe ? 'Acesso da equipe' : mode === 'login' ? 'Acesse sua conta' : 'Crie sua conta'}</Text>
        <Text style={styles.subtitle}>{equipe ? 'Entre com a conta da sua unidade para receber e atender chamados.' : 'Use sua conta para registrar e acompanhar chamados.'}</Text>
        {mode === 'register' ? <TextInput value={nome} onChangeText={setNome} placeholder="Nome completo" placeholderTextColor="#8793A5" style={styles.input} /> : null}
        <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="E-mail" placeholderTextColor="#8793A5" style={styles.input} />
        <TextInput value={senha} onChangeText={setSenha} secureTextEntry placeholder="Senha" placeholderTextColor="#8793A5" style={styles.input} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable onPress={submit} disabled={loading} style={[styles.button, loading && styles.disabled]}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{equipe ? 'Entrar como equipe' : mode === 'login' ? 'Entrar e solicitar ajuda' : 'Cadastrar e continuar'}</Text>}</Pressable>
        {/* Equipe não se cadastra pelo app: as contas são criadas pela Central. */}
        {equipe ? null : <Pressable onPress={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login'); }}><Text style={styles.link}>{mode === 'login' ? 'Ainda não tenho conta' : 'Já tenho uma conta'}</Text></Pressable>}
        {demo && mode === 'login' ? <Text style={styles.demo}>Conta de demonstração preenchida: {demo.email}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' }, content: { flex: 1, padding: 28, justifyContent: 'center' }, symbol: { width: 56, height: 56, borderRadius: 18, backgroundColor: '#FFF0F2', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }, title: { color: '#15233A', fontSize: 29, fontWeight: '800' }, subtitle: { color: '#68758A', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 28 }, input: { backgroundColor: '#fff', minHeight: 54, borderWidth: 1, borderColor: '#DCE3EC', borderRadius: 14, paddingHorizontal: 15, marginBottom: 12, color: '#15233A' }, button: { marginTop: 8, minHeight: 54, backgroundColor: '#D63A3A', borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, disabled: { opacity: 0.65 }, buttonText: { color: '#fff', fontWeight: '800', fontSize: 15 }, link: { color: '#D63A3A', fontWeight: '800', textAlign: 'center', marginTop: 20 }, error: { color: '#C81E2D', marginBottom: 8, lineHeight: 18 }, demo: { color: '#78859A', fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 23 },
});
