import { Fragment, useEffect, useMemo } from 'react';
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { formatarKm, temCoordenadas, unidadeSugerida } from '../utils/despacho';

const CENTRO_PADRAO = [-3.7319, -38.5267]; // Fortaleza/CE
const ATIVAS = ['aberta', 'notificada', 'aceita', 'em_deslocamento'];

const corUnidade = { disponivel: '#0284c7', em_deslocamento: '#6366f1', indisponivel: '#94a3b8' };
const rotuloStatus = {
  aberta: 'Pendente',
  notificada: 'Unidade notificada',
  aceita: 'Aceita pela equipe',
  em_deslocamento: 'Em deslocamento',
};

// Ajusta o zoom para caber todos os pontos, só quando o conjunto de pontos muda
// (o painel atualiza a cada 5 s e o mapa não deve "pular" a cada atualização).
function EnquadrarPontos({ pontos }) {
  const map = useMap();
  const chave = pontos.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (pontos.length === 1) map.setView(pontos[0], 14);
    else if (pontos.length > 1) map.fitBounds(pontos, { padding: [40, 40], maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, map]);
  return null;
}

export default function MapaOperacional({ ocorrencias, unidades }) {
  const ativas = useMemo(
    () => ocorrencias.filter((o) => ATIVAS.includes(o.status) && temCoordenadas(o)),
    [ocorrencias]
  );
  const unidadesNoMapa = unidades.filter(temCoordenadas);
  const unidadePorId = new Map(unidadesNoMapa.map((u) => [u.id, u]));
  const pontos = [...ativas, ...unidadesNoMapa].map((p) => [p.latitude, p.longitude]);
  const semCoordenadas = ocorrencias.filter((o) => ATIVAS.includes(o.status) && !temCoordenadas(o)).length;

  return (
    <section style={estilos.card}>
      <div style={estilos.cabecalho}>
        <div>
          <h3 style={estilos.titulo}>Mapa Operacional</h3>
          <span style={estilos.subtitulo}>Ocorrências ativas, bases das unidades e rota de despacho</span>
        </div>
        <div style={estilos.legenda}>
          <Legenda cor="#D63A3A" texto="Ocorrência" />
          <Legenda cor={corUnidade.disponivel} texto="Unidade disponível" />
          <Legenda cor={corUnidade.em_deslocamento} texto="Em atendimento" />
          <Legenda cor={corUnidade.indisponivel} texto="Indisponível" />
          <Legenda tracejado texto="Sugestão (mais próxima)" />
          <Legenda linha texto="Unidade despachada" />
        </div>
      </div>

      <MapContainer center={CENTRO_PADRAO} zoom={12} scrollWheelZoom={false} style={estilos.mapa}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <EnquadrarPontos pontos={pontos} />

        {ativas.map((o) => {
          const despachada = o.unidadeAtualId ? unidadePorId.get(o.unidadeAtualId) : null;
          const sugerida = o.status === 'aberta' ? unidadeSugerida(o, unidades) : null;
          const sugeridaNoMapa = sugerida ? unidadePorId.get(sugerida.id) : null;
          return (
            <Fragment key={`rota-${o.id}`}>
              {despachada ? (
                <Polyline positions={[[despachada.latitude, despachada.longitude], [o.latitude, o.longitude]]} pathOptions={{ color: '#6366f1', weight: 4, opacity: 0.8 }} />
              ) : null}
              {sugeridaNoMapa ? (
                <Polyline positions={[[sugeridaNoMapa.latitude, sugeridaNoMapa.longitude], [o.latitude, o.longitude]]} pathOptions={{ color: '#D63A3A', weight: 3, dashArray: '8 8', opacity: 0.8 }} />
              ) : null}
            </Fragment>
          );
        })}

        {unidadesNoMapa.map((u) => (
          <CircleMarker
            key={`unidade-${u.id}`}
            center={[u.latitude, u.longitude]}
            radius={8}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: corUnidade[u.status] || corUnidade.disponivel, fillOpacity: 1 }}
          >
            <Tooltip direction="bottom" offset={[0, 8]} opacity={0.85} permanent>{u.nome}</Tooltip>
            <Popup>
              <strong>{u.nome}</strong> · {u.tipo}
              <br />
              {u.base}
              <br />
              Status: {u.status?.replace('_', ' ')}
            </Popup>
          </CircleMarker>
        ))}

        {ativas.map((o) => {
          const sugerida = o.status === 'aberta' ? unidadeSugerida(o, unidades) : null;
          const despachada = o.unidadeAtualId ? unidades.find((u) => u.id === o.unidadeAtualId) : null;
          return (
            <CircleMarker
              key={`ocorrencia-${o.id}`}
              center={[o.latitude, o.longitude]}
              radius={10}
              pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#D63A3A', fillOpacity: 1 }}
            >
              <Popup>
                <strong>Chamado #{o.id}</strong> — {o.tipo}
                <br />
                {o.rua}, {o.numero} — {o.bairro}
                <br />
                Status: {rotuloStatus[o.status] || o.status}
                {sugerida ? (
                  <>
                    <br />
                    Mais próxima: <strong>{sugerida.nome}</strong> ({formatarKm(sugerida.distanciaKm)})
                  </>
                ) : null}
                {despachada ? (
                  <>
                    <br />
                    Atendida por: <strong>{despachada.nome}</strong>
                  </>
                ) : null}
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>

      {semCoordenadas > 0 ? (
        <p style={estilos.aviso}>
          {semCoordenadas === 1 ? '1 ocorrência ativa não aparece' : `${semCoordenadas} ocorrências ativas não aparecem`} no mapa por não ter coordenadas (registrada sem GPS).
        </p>
      ) : null}
    </section>
  );
}

function Legenda({ cor, texto, tracejado, linha }) {
  let marca;
  if (tracejado) marca = <span style={{ width: 18, borderTop: '2px dashed #D63A3A', display: 'inline-block' }} />;
  else if (linha) marca = <span style={{ width: 18, borderTop: '3px solid #6366f1', display: 'inline-block' }} />;
  else marca = <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: cor, display: 'inline-block' }} />;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#475569', fontWeight: 600 }}>
      {marca}
      {texto}
    </span>
  );
}

const estilos = {
  card: { backgroundColor: '#ffffff', borderRadius: 16, border: '1px solid #dbeafe', overflow: 'hidden', marginBottom: 20, boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.05)' },
  cabecalho: { padding: '16px 20px', backgroundColor: '#f0f7ff', borderBottom: '1px solid #dbeafe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  titulo: { margin: 0, fontSize: 16, fontWeight: 700, color: '#0c4a6e' },
  subtitulo: { fontSize: 12, color: '#64748b' },
  legenda: { display: 'flex', flexWrap: 'wrap', gap: '6px 14px' },
  mapa: { height: 380, width: '100%' },
  aviso: { margin: 0, padding: '10px 20px', fontSize: 12, color: '#92400e', backgroundColor: '#fffbeb', borderTop: '1px solid #fde68a' },
};
