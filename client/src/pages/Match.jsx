import { Link } from 'react-router';
import { PageContainer, Reveal } from '../components/layout.jsx';
import { Skeleton } from '../components/states.jsx';
import { usePageTitle } from '../hooks.js';

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];
const TEAMS = [
  { key: 'AZUL', name: 'Time Azul' },
  { key: 'VERMELHO', name: 'Time Vermelho' },
];

// Detalhe da partida (mockup 3). Phase 4 shell: header, both teams, damage by lane.
export default function Match() {
  usePageTitle('Partida');
  return (
    <PageContainer className="match-page">
      <section className="match-header">
        <Link to="/busca" className="back-link">
          ← Voltar à busca
        </Link>
        <Skeleton width="45%" height={14} />
        <Skeleton width="60%" height={56} />
        <div className="stat-row">
          {['Duração', 'Abates', 'Ouro'].map((label) => (
            <div key={label} className="stat-box">
              <span className="stat-label">{label}</span>
              <Skeleton width={90} height={24} />
            </div>
          ))}
        </div>
      </section>

      <Reveal className="teams" aria-label="Equipes">
        {TEAMS.map((team) => (
          <div key={team.key} className={`team-panel team-${team.key.toLowerCase()}`}>
            <div className="team-panel-head">
              <h2 className="team-name">{team.name}</h2>
            </div>
            {ROLES.map((role) => (
              <div key={role} className="participant-skeleton">
                <span className="role-tag mono">{role}</span>
                <Skeleton height={18} />
              </div>
            ))}
          </div>
        ))}
      </Reveal>

      <Reveal className="section" aria-labelledby="lane-title">
        <h2 id="lane-title" className="section-title">
          Dano causado por rota
        </h2>
        <div className="card">
          {ROLES.map((role) => (
            <Skeleton key={role} height={14} />
          ))}
        </div>
      </Reveal>
    </PageContainer>
  );
}
