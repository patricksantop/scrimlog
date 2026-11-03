import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageContainer, Reveal } from '../components/layout.jsx';
import { EmptyState, QueryView, Skeleton } from '../components/states.jsx';
import { usePlayers } from '../api/resources.js';
import { formatDate, formatNumber, formatPercent } from '../format.js';
import { usePageTitle } from '../hooks.js';

function ListSkeleton() {
  return (
    <div className="card-grid players-grid">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="card">
          <Skeleton width="50%" height={20} />
          <Skeleton width="80%" height={14} />
        </div>
      ))}
    </div>
  );
}

// Player list (no mockup; reuses the Home card style). The search text lives in ?q=.
export default function Players() {
  usePageTitle('Jogadores');
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);
  const players = usePlayers(q || undefined);

  function onSubmit(event) {
    event.preventDefault();
    const value = text.trim();
    setParams(value ? { q: value } : {}, { replace: true });
  }

  return (
    <PageContainer>
      <header className="page-header">
        <h1 className="page-title">Jogadores</h1>
        <p className="page-lead">
          Encontre um jogador e abra o perfil com ranks, maestria e histórico.
        </p>
      </header>

      <form className="players-search" role="search" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="players-q" className="field-label">
            Buscar por nickname
          </label>
          <div className="hero-search-row">
            <input
              id="players-q"
              type="search"
              className="input"
              placeholder="ex.: Faker"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              Buscar
            </button>
          </div>
        </div>
      </form>

      <Reveal className="section" aria-label="Lista de jogadores">
        <QueryView query={players} skeleton={<ListSkeleton />}>
          {(list) =>
            list.length === 0 ? (
              <EmptyState
                message={`Nenhum jogador encontrado para “${q}”.`}
                action={
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setText('');
                      setParams({}, { replace: true });
                    }}
                  >
                    Ver todos os jogadores
                  </button>
                }
              />
            ) : (
              <ul className="card-grid players-grid">
                {list.map((p) => (
                  <li key={p.id}>
                    <Link to={`/jogadores/${p.id}`} className="card player-card">
                      <span className="player-card-head">
                        <span className="avatar avatar-sm" aria-hidden="true">
                          {p.nickname.charAt(0).toUpperCase()}
                        </span>
                        <span className="player-card-name">{p.nickname}</span>
                      </span>
                      <span className="player-card-stats">
                        <span>
                          <span className="mono">{formatNumber(p.matches)}</span> partidas
                        </span>
                        <span>
                          <span className="mono">{formatPercent(p.winRate)}</span> de vitórias
                        </span>
                        <span>
                          Nível <span className="mono">{formatNumber(p.level)}</span>
                        </span>
                      </span>
                      <span className="muted small">
                        {p.lastPlayed
                          ? `Última partida em ${formatDate(p.lastPlayed)}`
                          : 'Sem partidas'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryView>
      </Reveal>
    </PageContainer>
  );
}
