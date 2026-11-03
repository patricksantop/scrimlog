import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Bar, Kda, ResultBadge, StatTile } from './ui.jsx';
import { PageContainer } from './layout.jsx';
import { formatDate, formatDecimal, formatNumber, formatPercent, formatTier } from '../format.js';

export function RankCard({ rank }) {
  return (
    <div className="rank-card">
      <span className="stat-label">{rank.mode}</span>
      <span className="rank-tier">{formatTier(rank.highestTier, rank.division)}</span>
      <span className="mono small muted-2">
        {formatNumber(rank.mmr)} MMR · {formatNumber(rank.lp)} PDL
      </span>
    </div>
  );
}

export function PlayerHeader({ player, ranks }) {
  return (
    <PageContainer as="section" className="player-header">
      <div className="avatar" aria-hidden="true">
        {player.nickname.charAt(0).toUpperCase()}
      </div>
      <div className="player-identity">
        <p className="eyebrow muted-eyebrow">JOGADOR · NÍVEL {formatNumber(player.level)}</p>
        <h1 className="player-name">{player.nickname}</h1>
      </div>
      <div className="rank-list">
        {ranks.length > 0 ? (
          ranks.map((r) => <RankCard key={r.mode} rank={r} />)
        ) : (
          <p className="muted small">Sem perfil competitivo registrado.</p>
        )}
      </div>
    </PageContainer>
  );
}

// Sticky anchor tabs; the tab of the section in view is marked current.
export function SectionTabs({ tabs }) {
  const [current, setCurrent] = useState(tabs[0].id);
  useEffect(() => {
    const sections = tabs.map((t) => document.getElementById(t.id)).filter(Boolean);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) setCurrent(visible[0].target.id);
      },
      { rootMargin: '-160px 0px -55% 0px' },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [tabs]);

  return (
    <nav className="subbar subbar-tabs" aria-label="Seções do perfil">
      <PageContainer className="tabs">
        {tabs.map((tab) => (
          <a
            key={tab.id}
            href={`#${tab.id}`}
            className="tab"
            aria-current={current === tab.id ? 'true' : undefined}
            onClick={() => setCurrent(tab.id)}
          >
            {tab.label}
          </a>
        ))}
      </PageContainer>
    </nav>
  );
}

export function SummaryTiles({ summary }) {
  const losses = summary.matches - summary.wins;
  return (
    <>
      <StatTile label="Partidas" value={formatNumber(summary.matches)} />
      <StatTile
        label="Taxa de vitória"
        value={formatPercent(summary.winRate)}
        sub={`${summary.wins}V · ${losses}D`}
      />
      <StatTile
        label="KDA médio"
        value={formatDecimal(summary.kda, 2)}
        sub={`${formatDecimal(summary.avgKills, 1)} / ${formatDecimal(summary.avgDeaths, 1)} / ${formatDecimal(summary.avgAssists, 1)}`}
        accent
      />
      <StatTile
        label="Rota mais jogada"
        value={summary.mainRole?.role ?? '—'}
        sub={
          summary.mainRole
            ? `${summary.mainRole.count} de ${summary.matches} partidas`
            : 'Nenhuma partida ainda'
        }
      />
    </>
  );
}

export function MasteryList({ mastery }) {
  if (mastery.length === 0) {
    return <p className="state-message">Nenhuma maestria registrada.</p>;
  }
  const max = mastery[0].points || 1;
  return (
    <ol className="card mastery-list">
      {mastery.map((m) => (
        <li key={m.champion.id} className="mastery-row">
          <span className="strong">{m.champion.name}</span>
          <span className="mono small accent-text" aria-label={`Maestria nível ${m.level}`}>
            M{m.level}
          </span>
          <span className="mastery-track">
            <Bar percent={(m.points / max) * 100} />
          </span>
          <span className="mono small muted-2 align-end">
            {formatNumber(m.points)}
            <span className="visually-hidden">
              {' '}
              pontos, última partida em {formatDate(m.lastPlayed)}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

// Latest 20 matches; each row opens the match (history -> match in the mockup flow).
export function HistoryList({ history }) {
  if (history.length === 0) {
    return <p className="state-message">Nenhuma partida registrada para este jogador.</p>;
  }
  return (
    <ol className="history-list">
      {history.map((h) => (
        <li key={h.matchId}>
          <Link
            to={`/partidas/${h.matchId}`}
            className={`card history-row ${h.result === 'win' ? 'is-win' : 'is-loss'}`}
          >
            <span className="history-stripe" aria-hidden="true" />
            <span className="history-main">
              <span className="history-who">
                <span className="strong">
                  {h.champion.name} · {h.role}
                </span>
                <span className="muted small">
                  {h.mode} · {formatDate(h.date)}
                </span>
              </span>
              <Kda kills={h.kills} deaths={h.deaths} assists={h.assists} className="history-kda" />
              <span className={`team-tag team-${h.team.toLowerCase()}`}>{h.team}</span>
            </span>
            <ResultBadge result={h.result}>{' →'}</ResultBadge>
          </Link>
        </li>
      ))}
    </ol>
  );
}
