import { useState, useEffect } from 'react';
import NotificationBanner from './components/NotificationBanner';
import OccurrenceList from './components/OccurrenceList';
import UnitsManagement from './components/UnitsManagement';
import ActionHistoryModal from './components/ActionHistoryModal';
import MapaOperacional from './components/MapaOperacional';
import { socorristasApi } from './services/socorristasApi';
import logoHorizontal from './assets/logo_horizontal.svg';
import icone from './assets/icone.svg';

// Conta de demonstração do seed do backend: só preenche o login em desenvolvimento
// (npm run dev); no build publicado os campos começam vazios.
const DEMO = import.meta.env.DEV ? { email: 'central@geosocorro.local', senha: 'central123' } : null;

// painel operacional principal do frontend 4
export default function App() {
  const [tab, setTab] = useState('ocorrencias');
  const [ocorrencias, setOcorrencias] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [chamadoPendente, setChamadoPendente] = useState(null);
  const [itemHistorico, setItemHistorico] = useState(null);
  const [logsHistorico, setLogsHistorico] = useState([]);
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState(DEMO?.email ?? '');
  const [senha, setSenha] = useState(DEMO?.senha ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // carrega dados iniciais de ocorrencias e unidades
  useEffect(() => {
    if (!session?.token) return undefined;
    carregarInicial(session.token);
    const intervalo = setInterval(() => carregarInicial(session.token), 5000);
    return () => clearInterval(intervalo);
  }, [session]);

  async function carregarInicial(token) {
    try {
      const [occ, und] = await Promise.all([socorristasApi.getOcorrencias(token), socorristasApi.getUnidades(token)]);
      setOcorrencias(occ);
      setChamadoPendente(occ.find((o) => o.status === 'aberta') || null);
      setUnidades(und);
      setError('');
    } catch (err) {
      setError(err.message || 'Não foi possível atualizar o painel.');
    }
  }

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const nextSession = await socorristasApi.login({ email, senha });
      if (!['central', 'administrador'].includes(nextSession.usuario.perfil)) throw new Error('Use uma conta da Central para acessar este painel.');
      setSession(nextSession);
    } catch (err) {
      setError(err.message || 'Não foi possível fazer login.');
    } finally {
      setLoading(false);
    }
  };

  const handleDespachar = async (id, unidadeId) => {
    try {
      await socorristasApi.despachar(id, unidadeId, session.token);
      await carregarInicial(session.token);
    } catch (err) {
      setError(err.message || 'Não foi possível despachar a unidade.');
    }
  };

  const handleIniciarAnalise = async (id) => {
    try {
      await socorristasApi.iniciarAnalise(id, session.token);
      await carregarInicial(session.token);
    } catch (err) {
      setError(err.message || 'Não foi possível iniciar a análise.');
    }
  };

  // transicao em tempo real de status da ocorrencia sem recarregar tela
  const handleAtualizarStatus = async (id, status) => {
    try {
      await socorristasApi.atualizarStatus(id, status, session.token);
      await carregarInicial(session.token);
    } catch (err) {
      setError(err.message || 'Não foi possível atualizar o status.');
    }
  };

  // abre modal de historico com logs sincronizados
  const handleVerHistorico = async (ocorrencia) => {
    setItemHistorico(ocorrencia);
    try {
      const logs = await socorristasApi.getHistorico(ocorrencia.id, session.token);
      setLogsHistorico(logs);
    } catch (err) {
      setError(err.message || 'Não foi possível carregar o histórico.');
    }
  };

  // cadastra viatura diretamente na tabela da aba
  const handleCadastrarUnidade = async (dados) => {
    try {
      await socorristasApi.cadastrarUnidade(dados, session.token);
      await carregarInicial(session.token);
    } catch (err) {
      setError(err.message || 'Não foi possível cadastrar a unidade.');
    }
  };

  const handleAtualizarUnidade = async (id, dados) => {
    try {
      await socorristasApi.atualizarUnidade(id, dados, session.token);
      await carregarInicial(session.token);
    } catch (err) {
      setError(err.message || 'Não foi possível atualizar a unidade.');
    }
  };

  const handleRemoverUnidade = async (id) => {
    try {
      await socorristasApi.removerUnidade(id, session.token);
      await carregarInicial(session.token);
    } catch (err) {
      setError(err.message || 'Não foi possível remover a unidade.');
    }
  };

  // metricas operacionais rapidas para o topo
  const totalAtivas = ocorrencias.filter((o) => !['finalizada', 'cancelada'].includes(o.status)).length;
  const emDeslocamento = ocorrencias.filter((o) => o.status === 'em_deslocamento').length;
  const totalUnidades = unidades.length;

  if (!session) {
    return (
      <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f0f7ff', padding: 20 }}>
        <form onSubmit={handleLogin} style={{ width: '100%', maxWidth: 390, background: '#fff', padding: 28, borderRadius: 16, border: '1px solid #dbeafe', boxShadow: '0 8px 30px rgba(2,132,199,.12)' }}>
          <img src={logoHorizontal} alt="GeoSocorro" style={{ height: 40, display: 'block', marginBottom: 12 }} />
          <h1 style={{ color: '#0c4a6e', margin: '8px 0' }}>Acesso da Central</h1>
          <p style={{ color: '#64748b', fontSize: 14 }}>Entre para monitorar e despachar as ocorrências recebidas.</p>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="E-mail" aria-label="E-mail" autoComplete="username" required style={loginInput} />
          <input value={senha} onChange={(e) => setSenha(e.target.value)} type="password" placeholder="Senha" aria-label="Senha" autoComplete="current-password" required style={loginInput} />
          {error ? <p style={{ color: '#b91c1c', fontSize: 13 }}>{error}</p> : null}
          <button disabled={loading} style={loginButton}>{loading ? 'Entrando...' : 'Entrar na Central'}</button>
          {DEMO ? <p style={{ color: '#64748b', fontSize: 11, textAlign: 'center', marginTop: 16 }}>Conta de demonstração preenchida: {DEMO.email}</p> : null}
        </form>
      </main>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f0f7ff', padding: '24px 16px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '960px', margin: '0 auto' }}>

        {/* cabecalho em tons pastel azul claro sem emojis */}
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '20px',
            flexWrap: 'wrap',
            gap: '16px',
            backgroundColor: '#ffffff',
            padding: '16px 20px',
            borderRadius: '16px',
            border: '1px solid #dbeafe',
            boxShadow: '0 2px 4px rgba(2, 132, 199, 0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <img src={icone} alt="" style={{ height: 44, flexShrink: 0 }} />
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: '#0284c7',
                  display: 'inline-block',
                }}
              />
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Sistema Operacional Ativo
              </span>
            </div>
            <h2 style={{ margin: 0, color: '#0c4a6e', fontSize: '20px', fontWeight: '800', letterSpacing: '-0.3px' }}>
              GeoSocorro • Monitoramento e Socorristas
            </h2>
            <small style={{ color: '#64748b', fontSize: '13px' }}>
              Painel Operacional de Equipes de Campo e Despacho
            </small>
          </div>
          </div>

          {/* alternador de abas em azul pastel */}
          <div
            style={{
              display: 'flex',
              gap: '4px',
              backgroundColor: '#e0f2fe',
              padding: '4px',
              borderRadius: '10px',
              border: '1px solid #bae6fd',
            }}
          >
            <button
              onClick={() => setTab('ocorrencias')}
              style={{
                border: 'none',
                padding: '8px 16px',
                borderRadius: '8px',
                fontWeight: '700',
                fontSize: '13px',
                cursor: 'pointer',
                backgroundColor: tab === 'ocorrencias' ? '#ffffff' : 'transparent',
                color: tab === 'ocorrencias' ? '#0369a1' : '#64748b',
                boxShadow: tab === 'ocorrencias' ? '0 2px 4px rgba(2, 132, 199, 0.1)' : 'none',
              }}
            >
              Ocorrências
            </button>
            <button
              onClick={() => setTab('unidades')}
              style={{
                border: 'none',
                padding: '8px 16px',
                borderRadius: '8px',
                fontWeight: '700',
                fontSize: '13px',
                cursor: 'pointer',
                backgroundColor: tab === 'unidades' ? '#ffffff' : 'transparent',
                color: tab === 'unidades' ? '#0369a1' : '#64748b',
                boxShadow: tab === 'unidades' ? '0 2px 4px rgba(2, 132, 199, 0.1)' : 'none',
              }}
            >
              Unidades e Equipes
            </button>
          </div>
        </header>

        {/* cards de resumo rapido com visual azul pastel */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '12px',
            marginBottom: '20px',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              padding: '14px 18px',
              borderRadius: '12px',
              border: '1px solid #dbeafe',
              boxShadow: '0 1px 3px rgba(2, 132, 199, 0.05)',
            }}
          >
            <span style={{ fontSize: '12px', color: '#0369a1', fontWeight: '600' }}>Chamados Ativos</span>
            <div style={{ fontSize: '22px', fontWeight: '800', color: '#0284c7', marginTop: '2px' }}>
              {totalAtivas}
            </div>
          </div>

          <div
            style={{
              backgroundColor: '#ffffff',
              padding: '14px 18px',
              borderRadius: '12px',
              border: '1px solid #dbeafe',
              boxShadow: '0 1px 3px rgba(2, 132, 199, 0.05)',
            }}
          >
            <span style={{ fontSize: '12px', color: '#4338ca', fontWeight: '600' }}>Em Deslocamento</span>
            <div style={{ fontSize: '22px', fontWeight: '800', color: '#4f46e5', marginTop: '2px' }}>
              {emDeslocamento}
            </div>
          </div>

          <div
            style={{
              backgroundColor: '#ffffff',
              padding: '14px 18px',
              borderRadius: '12px',
              border: '1px solid #dbeafe',
              boxShadow: '0 1px 3px rgba(2, 132, 199, 0.05)',
            }}
          >
            <span style={{ fontSize: '12px', color: '#0c4a6e', fontWeight: '600' }}>Viaturas na Frota</span>
            <div style={{ fontSize: '22px', fontWeight: '800', color: '#0369a1', marginTop: '2px' }}>
              {totalUnidades}
            </div>
          </div>
        </div>

        {/* banner de despacho prioritario */}
        <NotificationBanner
          chamado={chamadoPendente}
          unidades={unidades}
          onIniciarAnalise={handleIniciarAnalise}
          onDespachar={handleDespachar}
        />

        {/* conteudo principal por aba selecionada */}
        {tab === 'ocorrencias' ? (
          <>
          <MapaOperacional ocorrencias={ocorrencias} unidades={unidades} />
          <OccurrenceList
            ocorrencias={ocorrencias}
            unidades={unidades}
            onAtualizarStatus={handleAtualizarStatus}
            onVerHistorico={handleVerHistorico}
            onIniciarAnalise={handleIniciarAnalise}
            onDespachar={handleDespachar}
          />
          </>
        ) : (
          <UnitsManagement
            unidades={unidades}
            onCadastrar={handleCadastrarUnidade}
            onAtualizar={handleAtualizarUnidade}
            onRemover={handleRemoverUnidade}
          />
        )}

        {/* modal de timeline de historico */}
        <ActionHistoryModal
          ocorrencia={itemHistorico}
          logs={logsHistorico}
          onClose={() => setItemHistorico(null)}
        />

        {error ? <p style={{ color: '#b91c1c', marginTop: 14, fontWeight: 600 }}>{error}</p> : null}
      </div>
    </div>
  );
}

const loginInput = { width: '100%', boxSizing: 'border-box', minHeight: 48, borderRadius: 10, border: '1px solid #cbd5e1', padding: '0 12px', marginTop: 12, fontSize: 14 };
const loginButton = { width: '100%', minHeight: 48, border: 'none', borderRadius: 10, background: '#0284c7', color: '#fff', fontWeight: 800, marginTop: 16, cursor: 'pointer' };
