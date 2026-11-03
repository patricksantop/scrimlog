import { Link, useLocation, useParams } from 'react-router';
import { PageContainer, Reveal } from '../components/layout.jsx';
import { QueryView, Skeleton } from '../components/states.jsx';
import { LaneDamageChart, MatchHeader, TeamPanel } from '../components/match.jsx';
import { useMatch } from '../api/resources.js';
import { ROLES, TEAMS, TEAM_LABEL, formatDate } from '../format.js';
import { usePageTitle } from '../hooks.js';

function MatchSkeleton() {
  return (
    <>
      <section className="match-header">
        <Skeleton width="45%" height={14} />
        <Skeleton width="60%" height={56} />
        <div className="stat-row">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width={120} height={64} radius="12px" />
          ))}
        </div>
      </section>
      <div className="teams">
        {TEAMS.map((team) => (
          <div key={team} className={`team-panel team-${team.toLowerCase()}`}>
            <div className="team-panel-head">
              <span className="team-name">Time {TEAM_LABEL[team]}</span>
            </div>
            {ROLES.map((role) => (
              <div key={role} className="participant-summary is-empty">
                <span className="role-tag mono">{role}</span>
                <Skeleton height={18} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

// Detalhe da partida (mockup 3).
export default function Match() {
  const { id } = useParams();
  const location = useLocation();
  const match = useMatch(id);
  usePageTitle(match.data ? `Partida de ${formatDate(match.data.date)}` : 'Partida');
  // Back to the exact search the user came from, filters included.
  const backTo = location.state?.from?.startsWith('/busca') ? location.state.from : '/busca';

  return (
    <PageContainer className="match-page">
      <QueryView
        query={match}
        skeleton={<MatchSkeleton />}
        errorAction={
          <Link to={backTo} className="btn">
            Voltar à busca
          </Link>
        }
      >
        {(m) => (
          <>
            <MatchHeader match={m} backTo={backTo} />
            <Reveal className="teams" aria-label="Equipes">
              {TEAMS.map((team) => (
                <TeamPanel key={team} team={team} players={m.teams[team]} won={m.winner === team} />
              ))}
            </Reveal>
            <Reveal className="section" aria-labelledby="lane-title">
              <h2 id="lane-title" className="section-title">
                Dano causado por rota
              </h2>
              <LaneDamageChart teams={m.teams} />
            </Reveal>
          </>
        )}
      </QueryView>
    </PageContainer>
  );
}
