import { useState } from 'react';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import FlowHeader from '../components/FlowHeader';
import { useRequest } from '../context/RequestContext';
import { geoSocorroApi } from '../services/geoSocorroApi';

const GPS_TIMEOUT_MS = 15000;

// Campos que o backend exige; os que vierem vazios do mapa/CEP o usuário completa na tela.
const ADDRESS_FIELDS = [
  { key: 'cep', label: 'CEP', filled: (v) => v.replace(/\D/g, '').length === 8, keyboardType: 'numeric', maxLength: 9 },
  { key: 'rua', label: 'Rua', filled: (v) => v.trim().length >= 2 },
  { key: 'bairro', label: 'Bairro', filled: (v) => v.trim().length >= 2 },
  { key: 'cidade', label: 'Cidade', filled: (v) => v.trim().length >= 2 },
  { key: 'estado', label: 'UF (ex.: CE)', filled: (v) => v.trim().length === 2, maxLength: 2, autoCapitalize: 'characters' },
];

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('GPS_TIMEOUT')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Pede permissão, confere se o GPS está ligado e devolve a posição atual do aparelho.
async function getDevicePosition() {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) {
    const error = new Error(
      permission.canAskAgain
        ? 'Precisamos da permissão de localização para encontrar você. Toque novamente e permita, ou informe o CEP.'
        : 'A permissão de localização está bloqueada. Ative nas configurações do aparelho ou informe o CEP.'
    );
    error.blocked = !permission.canAskAgain;
    throw error;
  }

  if (!(await Location.hasServicesEnabledAsync())) {
    throw new Error('O GPS está desligado. Ative a localização do aparelho ou informe o CEP.');
  }

  try {
    return await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), GPS_TIMEOUT_MS);
  } catch {
    // Sem sinal de GPS a tempo: usa a última posição conhecida (até 5 min) como alternativa.
    const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 });
    if (last) return last;
    throw new Error('Não conseguimos obter sua posição agora. Vá para um local aberto e tente de novo, ou informe o CEP.');
  }
}

export default function LocationScreen() {
  const { request, updateRequest } = useRequest();
  const [cep, setCep] = useState(request.cep);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState('');
  const [addressReady, setAddressReady] = useState(Boolean(request.rua));
  // Campos que vieram vazios ao obter o endereço e precisam ser preenchidos à mão.
  const [missing, setMissing] = useState([]);

  function applyAddress(address) {
    updateRequest({ ...address, numero: address.numero || request.numero });
    setMissing(ADDRESS_FIELDS.filter((field) => !field.filled(address[field.key] || '')).map((field) => field.key));
    setAddressReady(true);
  }

  async function searchCep() {
    setError('');
    setBlocked(false);
    setLoading(true);
    try {
      const address = await geoSocorroApi.lookupCep(cep);
      applyAddress(address);
      setCep(address.cep);
    } catch (err) {
      setAddressReady(false);
      setError(err.message || 'Não foi possível consultar o CEP.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCurrentLocation() {
    setError('');
    setBlocked(false);
    setLocating(true);
    try {
      const { coords } = await getDevicePosition();
      // Guarda as coordenadas já aqui: mesmo que o endereço falhe, o GPS foi obtido.
      updateRequest({ latitude: coords.latitude, longitude: coords.longitude });
      const address = await geoSocorroApi.reverseGeocode(coords.latitude, coords.longitude);
      applyAddress(address);
      setCep(address.cep);
    } catch (err) {
      setAddressReady(false);
      setBlocked(Boolean(err.blocked));
      setError(err.message || 'Não foi possível obter sua localização.');
    } finally {
      setLocating(false);
    }
  }

  const addressComplete = ADDRESS_FIELDS.every((field) => field.filled(String(request[field.key] || ''))) && request.numero.trim().length > 0;
  const hasCoords = typeof request.latitude === 'number' && typeof request.longitude === 'number';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FlowHeader step={1} />
        <Text style={styles.title}>Onde você está?</Text>
        <Text style={styles.subtitle}>Precisamos do local para enviar sua solicitação à Central.</Text>

        <View style={styles.mapCard}>
          <View style={styles.mapGrid} />
          <View style={styles.pinOuter}><View style={styles.pinInner} /></View>
          <Text style={styles.mapLabel}>
            {hasCoords ? `GPS: ${request.latitude.toFixed(5)}, ${request.longitude.toFixed(5)}` : 'Localização da ocorrência'}
          </Text>
        </View>

        <Pressable style={[styles.locationButton, locating && styles.locationButtonBusy]} onPress={handleCurrentLocation} disabled={locating}>
          {locating ? <ActivityIndicator color="#D63A3A" /> : <Ionicons name="locate" size={19} color="#D63A3A" />}
          <Text style={styles.locationText}>{locating ? 'Obtendo sua localização...' : 'Usar minha localização atual'}</Text>
        </Pressable>
        {blocked ? (
          <Pressable onPress={() => Linking.openSettings()}>
            <Text style={styles.settingsLink}>Abrir configurações do aparelho</Text>
          </Pressable>
        ) : null}

        <View style={styles.divider}><View style={styles.line} /><Text style={styles.dividerText}>ou informe seu CEP</Text><View style={styles.line} /></View>

        <Text style={styles.label}>CEP</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={cep}
            onChangeText={(value) => { setCep(geoSocorroApi.formatCep(value)); setAddressReady(false); }}
            placeholder="00000-000"
            placeholderTextColor="#9AA6B7"
            keyboardType="numeric"
            maxLength={9}
            style={styles.input}
          />
          <Pressable style={styles.searchButton} onPress={searchCep} disabled={loading}>
            {loading ? <ActivityIndicator color="#D63A3A" /> : <Text style={styles.searchText}>Buscar</Text>}
          </Pressable>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {addressReady ? (
          <View style={styles.addressCard}>
            <Text style={styles.addressLabel}>{hasCoords ? 'ENDEREÇO DA SUA LOCALIZAÇÃO' : 'ENDEREÇO ENCONTRADO'}</Text>
            <Text style={styles.addressText}>{request.rua || 'Localização atual'}</Text>
            <Text style={styles.addressSubtext}>{request.bairro} · {request.cidade}/{request.estado}</Text>

            {missing.length > 0 ? <Text style={styles.hint}>Não identificamos tudo automaticamente. Complete para continuar:</Text> : null}
            {ADDRESS_FIELDS.filter((field) => missing.includes(field.key)).map((field) => (
              <TextInput
                key={field.key}
                value={String(request[field.key] || '')}
                onChangeText={(value) => updateRequest({ [field.key]: field.key === 'cep' ? geoSocorroApi.formatCep(value) : value })}
                placeholder={field.label}
                placeholderTextColor="#9AA6B7"
                keyboardType={field.keyboardType}
                maxLength={field.maxLength}
                autoCapitalize={field.autoCapitalize}
                style={styles.numberInput}
              />
            ))}

            <TextInput
              value={request.numero}
              onChangeText={(numero) => updateRequest({ numero })}
              placeholder="Número (ou S/N)"
              placeholderTextColor="#9AA6B7"
              maxLength={10}
              style={styles.numberInput}
            />
          </View>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        <Pressable style={[styles.continue, !(addressReady && addressComplete) && styles.disabled]} disabled={!(addressReady && addressComplete)} onPress={() => router.push('/emergency')}>
          <Text style={styles.continueText}>Continuar</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  locationButtonBusy: { opacity: 0.7 }, settingsLink: { color: '#D63A3A', fontSize: 13, fontWeight: '800', textDecorationLine: 'underline', textAlign: 'center', marginTop: 10 },
  hint: { color: '#8A5A00', fontSize: 12, lineHeight: 17, marginTop: 12 },
  screen: { flex: 1, backgroundColor: '#FFFFFF' }, content: { padding: 24, paddingBottom: 118 },
  title: { color: '#132238', fontSize: 27, fontWeight: '800', letterSpacing: -0.6 },
  subtitle: { color: '#68758A', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 20 },
  mapCard: { height: 178, backgroundColor: '#EDF2F4', borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E5EAF0' },
  mapGrid: { ...StyleSheet.absoluteFillObject, opacity: 0.7, backgroundColor: '#E9F0EE', transform: [{ rotate: '-8deg' }] },
  pinOuter: { width: 54, height: 54, borderRadius: 27, backgroundColor: 'rgba(238,38,54,0.18)', alignItems: 'center', justifyContent: 'center' },
  pinInner: { width: 22, height: 22, borderRadius: 12, backgroundColor: '#D63A3A', borderColor: '#FFFFFF', borderWidth: 3 },
  mapLabel: { position: 'absolute', bottom: 13, color: '#65748A', fontSize: 12, fontWeight: '700' },
  locationButton: { marginTop: 14, minHeight: 52, borderRadius: 13, backgroundColor: '#FFF0F2', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  locationText: { color: '#D63A3A', fontWeight: '800', fontSize: 14 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 9, marginVertical: 21 }, line: { height: 1, backgroundColor: '#E6EAF0', flex: 1 }, dividerText: { color: '#78859A', fontSize: 12 },
  label: { color: '#334155', fontSize: 13, fontWeight: '800', marginBottom: 8 }, inputRow: { borderWidth: 1, borderColor: '#DCE3EC', borderRadius: 13, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  input: { flex: 1, paddingHorizontal: 15, minHeight: 52, color: '#15233A', fontSize: 16, fontWeight: '600' }, searchButton: { paddingHorizontal: 15, minHeight: 52, alignItems: 'center', justifyContent: 'center' }, searchText: { color: '#D63A3A', fontSize: 13, fontWeight: '800' },
  error: { color: '#C81E2D', marginTop: 9, fontSize: 12 }, addressCard: { marginTop: 15, backgroundColor: '#F7F9FC', padding: 15, borderRadius: 14, borderWidth: 1, borderColor: '#E6EAF0' },
  addressLabel: { color: '#688097', fontWeight: '800', fontSize: 10, letterSpacing: 0.8 }, addressText: { color: '#16263A', fontWeight: '800', marginTop: 8, fontSize: 15 }, addressSubtext: { color: '#65748A', marginTop: 3, fontSize: 13 },
  numberInput: { marginTop: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE3EC', borderRadius: 10, paddingHorizontal: 12, minHeight: 44, color: '#16263A' },
  footer: { padding: 16, borderTopWidth: 1, borderColor: '#EEF1F5', backgroundColor: '#FFFFFF' }, continue: { minHeight: 54, borderRadius: 14, backgroundColor: '#D63A3A', justifyContent: 'center', alignItems: 'center' }, disabled: { backgroundColor: '#EDB0B0' }, continueText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
});
