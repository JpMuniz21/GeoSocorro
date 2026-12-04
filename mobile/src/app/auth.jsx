import { useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Marca from '../components/Marca';
import { useRequest } from '../context/RequestContext';
import { geoSocorroApi } from '../services/geoSocorroApi';

// Login só da equipe de socorro: o cidadão pede ajuda sem conta (sessão anônima
// criada no envio do chamado). As contas das equipes são criadas pela Central.

// Conta de demonstração do seed do backend. Só preenche o login em desenvolvimento
// (expo start); na versão publicada (expo export) os campos começam vazios.
const DEMO = __DEV__ ? { email: 'socorrista3@geosocorro.local', senha: 'socorro123' } : null;

export default function AuthScreen() {
  const { setSession } = useRequest();
  const [email, setEmail] = useState(DEMO?.email ?? '');
  const [senha, setSenha] = useState(DEMO?.senha ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    setLoading(true);
    try {
      const session = await geoSocorroApi.login({ email, senha });
      if (session.usuario.perfil !== 'socorrista') {
        throw new Error('Este acesso é só para equipes de socorro. A Central usa o painel web.');
      }
      setSession(session);
      router.replace('/socorrista');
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
        <Text style={styles.title}>Acesso da equipe</Text>
        <Text style={styles.subtitle}>Entre com a conta da sua unidade para receber e atender chamados.</Text>
        <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="E-mail" placeholderTextColor="#8793A5" style={styles.input} />
        <TextInput value={senha} onChangeText={setSenha} secureTextEntry placeholder="Senha" placeholderTextColor="#8793A5" style={styles.input} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable onPress={submit} disabled={loading} style={[styles.button, loading && styles.disabled]}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Entrar como equipe</Text>}</Pressable>
        <Pressable onPress={() => router.replace('/')}><Text style={styles.link}>Preciso de ajuda</Text></Pressable>
        {DEMO ? <Text style={styles.demo}>Conta de demonstração preenchida: {DEMO.email}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' }, content: { flex: 1, padding: 28, justifyContent: 'center' }, symbol: { width: 56, height: 56, borderRadius: 18, backgroundColor: '#FFF0F2', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }, title: { color: '#15233A', fontSize: 29, fontWeight: '800' }, subtitle: { color: '#68758A', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 28 }, input: { backgroundColor: '#fff', minHeight: 54, borderWidth: 1, borderColor: '#DCE3EC', borderRadius: 14, paddingHorizontal: 15, marginBottom: 12, color: '#15233A' }, button: { marginTop: 8, minHeight: 54, backgroundColor: '#D63A3A', borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, disabled: { opacity: 0.65 }, buttonText: { color: '#fff', fontWeight: '800', fontSize: 15 }, link: { color: '#D63A3A', fontWeight: '800', textAlign: 'center', marginTop: 20 }, error: { color: '#C81E2D', marginBottom: 8, lineHeight: 18 }, demo: { color: '#78859A', fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 23 },
});
