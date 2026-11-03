import { Link } from 'react-router';
import { Bar, Kda } from './ui.jsx';
import {
  ROLES,
  ROLE_SHORT,
  TEAMS,
  TEAM_LABEL,
  formatDateTime,
  formatDuration,
  formatNumber,
  formatThousands,
} from '../format.js';

export function MatchHeader({ match, backTo }) {
  const { AZUL: blue, VERMELHO: red } = match.totals;
  return (
    <section className="match-header">
      <Link to={backTo} className="back-link">
        ← Voltar à busca
      </Link>
      <div className="match-header-row">
        <div className="match-header-title">
          <p className="eyebrow muted-eyebrow">
            {match.mode.name.toUpperCase()} · {match.mode.map.toUpperCase()} ·{' '}
            {formatDateTime(match.date)}
          </p>
          <h1 className="match-title">
            <span className={`team-text team-${match.winner.toLowerCase()}`}>Vitória</span> do time{' '}
            {TEAM_LABEL[match.winner]}
          </h1>
        </div>
        <dl className="stat-row">
          <div className="stat-box">
            <dt className="stat-label">Duração</dt>
            <dd className="stat-box-value mono">{formatDuration(match.durationSec)}</dd>
          </div>
          <div className="stat-box">
            <dt className="stat-label">Abates</dt>
            <dd className="stat-box-value mono">
              <span className="team-text team-azul">{blue.kills}</span> –{' '}
              <span className="team-text team-vermelho">{red.kills}</span>
            </dd>
          </div>
          <div className="stat-box">
            <dt className="stat-label">Ouro</dt>
            <dd className="stat-box-value mono">
              <span className="team-text team-azul">{formatThousands(blue.gold)}</span> –{' '}
              <span className="team-text team-vermelho">{formatThousands(red.gold)}</span>
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

// One row per role; build, spells and runes in a native <details> drawer (SPEC 8.2).
function ParticipantRow({ p }) {
  const rune = p.runePage;
  return (
    <details className="participant">
      <summary className="participant-summary">
        <span className="role-tag mono">{p.role}</span>
        <span className="participant-who">
          <span className="strong">{p.player.nickname}</span>
          <span className="muted small">
            {p.champion.name} · nível {p.finalLevel}
          </span>
        </span>
        <Kda kills={p.kills} deaths={p.deaths} assists={p.assists} />
        <span className="mono muted small participant-gold">{formatNumber(p.gold)}</span>
        <svg className="chevron" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </summary>
      <div className="participant-drawer">
        <div className="drawer-block">
          <span className="drawer-label">ITENS</span>
          <span>{p.items.length > 0 ? p.items.join(', ') : 'Nenhum item'}</span>
        </div>
        <div className="drawer-block">
          <span className="drawer-label">FEITIÇOS</span>
          <span>{p.spells.join(' · ') || '—'}</span>
        </div>
        <div className="drawer-block">
          <span className="drawer-label">RUNAS</span>
          {rune ? (
            <span>
              {rune.name} — {rune.primaryPath} (primária): {rune.runes.join(', ')} ·{' '}
              {rune.secondaryPath} (secundária)
            </span>
          ) : (
            <span>—</span>
          )}
        </div>
        <div className="drawer-block">
          <span className="drawer-label">OURO · DANO</span>
          <span className="mono">
            {formatNumber(p.gold)} · {formatNumber(p.damage)}
          </span>
        </div>
        <Link to={`/jogadores/${p.player.id}`} className="text-link drawer-link">
          Ver perfil de {p.player.nickname} →
        </Link>
      </div>
    </details>
  );
}

export function TeamPanel({ team, players, won }) {
  const byRole = new Map(players.map((p) => [p.role, p]));
  return (
    <section
      className={`team-panel team-${team.toLowerCase()}`}
      aria-label={`Time ${TEAM_LABEL[team]}`}
    >
      <div className="team-panel-head">
        <h2 className="team-name">Time {TEAM_LABEL[team]}</h2>
        <span className="team-result">{won ? 'VITÓRIA' : 'DERROTA'}</span>
      </div>
      {ROLES.map((role) =>
        byRole.has(role) ? (
          <ParticipantRow key={role} p={byRole.get(role)} />
        ) : (
          // Original BD I matches have 2 players: empty roles show "—" (SPEC 8.4).
          <div key={role} className="participant-summary is-empty">
            <span className="role-tag mono">{role}</span>
            <span className="muted">—</span>
          </div>
        ),
      )}
    </section>
  );
}

// Blue bars grow leftwards from the center, red bars rightwards; widths relative to the
// highest damage in the match.
export function LaneDamageChart({ teams }) {
  const damage = (team, role) => teams[team].find((p) => p.role === role)?.damage;
  const max = Math.max(1, ...TEAMS.flatMap((t) => teams[t].map((p) => p.damage)));
  const width = (d) => (d ? (d / max) * 82 : 0);
  return (
    <div className="card lane-chart">
      <table className="visually-hidden">
        <caption>Dano causado por rota</caption>
        <thead>
          <tr>
            <th scope="col">Rota</th>
            <th scope="col">Time Azul</th>
            <th scope="col">Time Vermelho</th>
          </tr>
        </thead>
        <tbody>
          {ROLES.map((role) => (
            <tr key={role}>
              <th scope="row">{role}</th>
              <td>{damage('AZUL', role) ?? '—'}</td>
              <td>{damage('VERMELHO', role) ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div aria-hidden="true" className="lane-rows">
        {ROLES.map((role) => {
          const b = damage('AZUL', role);
          const r = damage('VERMELHO', role);
          return (
            <div key={role} className="lane-row">
              <div className="lane-side is-blue">
                <span className="mono small muted">{b ? formatThousands(b) : '—'}</span>
                <Bar percent={width(b)} color="var(--team-blue)" fromEnd className="lane-bar" />
              </div>
              <span className="lane-role mono">{ROLE_SHORT[role]}</span>
              <div className="lane-side">
                <Bar percent={width(r)} color="var(--team-red)" className="lane-bar" />
                <span className="mono small muted">{r ? formatThousands(r) : '—'}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="legend" aria-hidden="true">
        <span>
          <span className="legend-dot team-azul" />
          Azul
        </span>
        <span>
          <span className="legend-dot team-vermelho" />
          Vermelho
        </span>
      </div>
    </div>
  );
}
