import { Link } from 'react-router';
import { TEAM_LABEL, formatDate, formatDuration, formatKda } from '../format.js';

function Side({ team, side, align }) {
  const star = side.star;
  return (
    <div className={`match-card-side${align === 'end' ? ' is-end' : ''}`}>
      <span className={`team-tag team-${team.toLowerCase()}`}>{team}</span>
      <span className="match-card-player">{star ? star.nickname : '—'}</span>
      {star && (
        <span className="match-card-champ">
          {star.champion} ·{' '}
          <span className="mono">{formatKda(star.kills, star.deaths, star.assists)}</span>
        </span>
      )}
    </div>
  );
}

// Home "Partidas recentes" card: each team's highest-KDA player (SPEC 8.4), gold share bar.
export default function MatchCard({ match }) {
  const blueGold = match.sides.AZUL.gold;
  const redGold = match.sides.VERMELHO.gold;
  const blueShare = blueGold + redGold > 0 ? (blueGold / (blueGold + redGold)) * 100 : 50;
  const winner = match.winner;

  return (
    <Link to={`/partidas/${match.matchId}`} className="card match-card">
      <div className="match-card-meta">
        <span className="match-card-mode">{match.mode}</span>
        <span className="mono">
          {formatDate(match.date)} · {formatDuration(match.durationSec)}
        </span>
      </div>
      <div className="match-card-teams">
        <Side team="AZUL" side={match.sides.AZUL} />
        <span className="match-card-vs" aria-hidden="true">
          VS
        </span>
        <Side team="VERMELHO" side={match.sides.VERMELHO} align="end" />
      </div>
      <div className="gold-share" role="img" aria-label={`Ouro: Azul ${Math.round(blueShare)}%`}>
        <span className="gold-share-blue" style={{ width: `${blueShare}%` }} />
        <span className="gold-share-red" />
      </div>
      <span className={`match-card-winner team-${winner.toLowerCase()}`}>
        Vitória {TEAM_LABEL[winner]}
      </span>
    </Link>
  );
}
