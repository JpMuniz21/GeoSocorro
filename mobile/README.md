# GeoSocorro Mobile

Aplicativo React Native/Expo para o usuário solicitar ajuda e acompanhar uma ocorrência em ambiente acadêmico simulado.

## Fluxo

1. Informar a localização: GPS do aparelho ("Usar minha localização atual") ou CEP.
2. Selecionar o tipo de emergência.
3. Descrever o ocorrido e enviar a solicitação.
4. Acompanhar o status da ocorrência.

## Integração prevista

O app já possui uma camada em `src/services/geoSocorroApi.js`, preparada para consumir:

- `GET /cep/:cep`
- `GET /geocodificar/reversa?lat=&lng=` (GPS → endereço)
- `POST /ocorrencias`

A localização atual usa `expo-location` (permissão em primeiro plano). As coordenadas seguem junto com a ocorrência (`latitude`/`longitude`).

## Executar

```bash
cd mobile
npm install
npx expo install expo-location   # se ainda não instalou
npx expo start
```

Para um aparelho físico, configure `EXPO_PUBLIC_API_URL` com o IP da máquina que executa o backend.