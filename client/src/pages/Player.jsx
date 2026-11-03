import { PageContainer, Reveal } from '../components/layout.jsx';
import { Skeleton } from '../components/states.jsx';
import { usePageTitle } from '../hooks.js';

const TABS = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'campeoes', label: 'Campeões' },
  { id: 'historico', label: 'Histórico' },
];

// Perfil do jogador (mockup 4). Phase 4 shell: identity, sticky section tabs, sections.
export default function Player() {
  usePageTitle('Jogador');
  return (
    <>
      <PageContainer as="section" className="player-header">
        <Skeleton width={112} height={112} radius="28px" />
        <div className="player-identity">
          <Skeleton width={160} height={14} />
          <Skeleton width={240} height={64} />
        </div>
      </PageContainer>

      <nav className="subbar subbar-tabs" aria-label="Seções do perfil">
        <PageContainer className="tabs">
          {TABS.map((tab) => (
            <a key={tab.id} href={`#${tab.id}`} className="tab">
              {tab.label}
            </a>
          ))}
        </PageContainer>
      </nav>

      <PageContainer className="player-sections">
        <Reveal id="resumo" className="anchor-section stat-grid" aria-label="Resumo">
          {['Partidas', 'Taxa de vitória', 'KDA médio', 'Rota mais jogada'].map((label) => (
            <div key={label} className="card">
              <span className="stat-label">{label}</span>
              <Skeleton width="50%" height={36} />
            </div>
          ))}
        </Reveal>

        <Reveal id="campeoes" className="anchor-section section" aria-labelledby="mastery-title">
          <h2 id="mastery-title" className="section-title">
            Maestria de campeões
          </h2>
          <div className="card">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={14} />
            ))}
          </div>
        </Reveal>

        <Reveal id="historico" className="anchor-section section" aria-labelledby="history-title">
          <h2 id="history-title" className="section-title">
            Histórico de partidas
          </h2>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={64} radius="14px" />
          ))}
        </Reveal>
      </PageContainer>
    </>
  );
}
