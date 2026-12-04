import { useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRequest } from '../context/RequestContext';
import { geoSocorroApi } from '../services/geoSocorroApi';

export default function AuthScreen() {
  const { setSession } = useRequest();
  const [mode, setMode] = useState('login');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('usuario@geosocorro.local');
  const [senha, setSenha] = useState('usuario123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') await geoSocorroApi.register({ nome, email, senha });
      const session = await geoSocorroApi.login({ email, senha });
      if (session.usuario.perfil !== 'usuario') throw new Error('Use uma conta de usuário para solicitar ajuda.');
      setSession(session);
      router.replace('/location');
    } catch (err) {
      setError(err.message || 'Não foi possível acessar sua conta.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <View style={styles.symbol}><Ionicons name="medical" size={30} color="#EE2636" /></View>
        <Text style={styles.title}>{mode === 'login' ? 'Acesse sua conta' : 'Crie sua conta'}</Text>
        <Text style={styles.subtitle}>Use sua conta para registrar e acompanhar chamados.</Text>
        {mode === 'register' ? <TextInput value={nome} onChangeText={setNome} placeholder="Nome completo" placeholderTextColor="#8793A5" style={styles.input} /> : null}
        <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="E-mail" placeholderTextColor="#8793A5" style={styles.input} />
        <TextInput value={senha} onChangeText={setSenha} secureTextEntry placeholder="Senha" placeholderTextColor="#8793A5" style={styles.input} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable onPress={submit} disabled={loading} style={[styles.button, loading && styles.disabled]}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{mode === 'login' ? 'Entrar e solicitar ajuda' : 'Cadastrar e continuar'}</Text>}</Pressable>
        <Pressable onPress={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login'); }}><Text style={styles.link}>{mode === 'login' ? 'Ainda não tenho conta' : 'Já tenho uma conta'}</Text></Pressable>
        {mode === 'login' ? <Text style={styles.demo}>Conta de demonstração preenchida: usuario@geosocorro.local</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' }, content: { flex: 1, padding: 28, justifyContent: 'center' }, symbol: { width: 56, height: 56, borderRadius: 18, backgroundColor: '#FFF0F2', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }, title: { color: '#15233A', fontSize: 29, fontWeight: '800' }, subtitle: { color: '#68758A', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 28 }, input: { backgroundColor: '#fff', minHeight: 54, borderWidth: 1, borderColor: '#DCE3EC', borderRadius: 14, paddingHorizontal: 15, marginBottom: 12, color: '#15233A' }, button: { marginTop: 8, minHeight: 54, backgroundColor: '#EE2636', borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, disabled: { opacity: 0.65 }, buttonText: { color: '#fff', fontWeight: '800', fontSize: 15 }, link: { color: '#D91D2C', fontWeight: '800', textAlign: 'center', marginTop: 20 }, error: { color: '#C81E2D', marginBottom: 8, lineHeight: 18 }, demo: { color: '#78859A', fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 23 },
});
