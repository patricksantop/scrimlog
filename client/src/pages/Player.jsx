import { Link, useParams } from 'react-router';
import { PageContainer, Reveal } from '../components/layout.jsx';
import { QueryView, Skeleton } from '../components/states.jsx';
import {
  HistoryList,
  MasteryList,
  PlayerHeader,
  SectionTabs,
  SummaryTiles,
} from '../components/player.jsx';
import { usePlayer } from '../api/resources.js';
import { usePageTitle } from '../hooks.js';

const TABS = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'campeoes', label: 'Campeões' },
  { id: 'historico', label: 'Histórico' },
];

function ProfileSkeleton() {
  return (
    <>
      <PageContainer className="player-header">
        <Skeleton width={112} height={112} radius="28px" />
        <div className="player-identity">
          <Skeleton width={160} height={14} />
          <Skeleton width={240} height={64} />
        </div>
      </PageContainer>
      <PageContainer className="player-sections">
        <div className="stat-grid">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={110} radius="var(--radius-md)" />
          ))}
        </div>
      </PageContainer>
    </>
  );
}

// Perfil do jogador (mockup 4).
export default function Player() {
  const { id } = useParams();
  const profile = usePlayer(id);
  usePageTitle(profile.data ? profile.data.player.nickname : 'Jogador');

  return (
    <QueryView
      query={profile}
      skeleton={<ProfileSkeleton />}
      errorAction={
        <Link to="/jogadores" className="btn">
          Ver jogadores
        </Link>
      }
    >
      {(data) => (
        <>
          <PlayerHeader player={data.player} ranks={data.ranks} />
          <SectionTabs tabs={TABS} />
          <PageContainer className="player-sections">
            <Reveal id="resumo" className="anchor-section stat-grid" aria-label="Resumo">
              <SummaryTiles summary={data.summary} />
            </Reveal>

            <Reveal
              id="campeoes"
              className="anchor-section section"
              aria-labelledby="mastery-title"
            >
              <h2 id="mastery-title" className="section-title">
                Maestria de campeões
              </h2>
              <MasteryList mastery={data.mastery} />
            </Reveal>

            <Reveal
              id="historico"
              className="anchor-section section"
              aria-labelledby="history-title"
            >
              <div className="section-head">
                <h2 id="history-title" className="section-title">
                  Histórico de partidas
                </h2>
                <Link to={`/busca?jogador=${data.player.id}`} className="text-link">
                  Ver todas na busca →
                </Link>
              </div>
              <HistoryList history={data.history} />
            </Reveal>
          </PageContainer>
        </>
      )}
    </QueryView>
  );
}
