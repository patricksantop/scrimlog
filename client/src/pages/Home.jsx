import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PageContainer, Reveal } from '../components/layout.jsx';
import { EmptyState, QueryView, Skeleton } from '../components/states.jsx';
import { StatTile } from '../components/ui.jsx';
import MatchCard from '../components/MatchCard.jsx';
import { useHighlights, useRecentMatches } from '../api/resources.js';
import { formatDecimal, formatNumber, formatPercent, isoDaysAgo } from '../format.js';
import { searchHref } from '../searchParams.js';
import { usePageTitle } from '../hooks.js';

// Example searches under the search box (mockup 1). Ids are from the original BD I data:
// Faker = player 1, Ahri = champion 1, Clash = mode 6.
const quickSearches = () => [
  {
    label: 'Vitórias de Ahri no MID',
    filters: { campeao: '1', rota: 'MID', resultado: 'vitoria' },
  },
  { label: 'Partidas de Clash', filters: { modo: '6' } },
  { label: 'Faker · últimos 30 dias', filters: { jogador: '1', de: isoDaysAgo(30) } },
];

function RecentSkeleton() {
  return (
    <div className="card-grid">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="card">
          <Skeleton width="60%" height={14} />
          <Skeleton height={56} />
          <Skeleton height={6} />
          <Skeleton width="30%" height={14} />
        </div>
      ))}
    </div>
  );
}

function HighlightsSkeleton() {
  return (
    <div className="stat-grid">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card">
          <Skeleton width="40%" height={13} />
          <Skeleton width="45%" height={40} />
          <Skeleton width="55%" height={15} />
        </div>
      ))}
    </div>
  );
}

function Highlights({ data }) {
  const { topKda, bestChampion, mostMatches } = data;
  return (
    <div className="stat-grid">
      {topKda ? (
        <StatTile
          as={Link}
          to={`/jogadores/${topKda.player.id}`}
          label="Maior KDA"
          value={formatDecimal(topKda.kda, 2)}
          sub={`${topKda.player.nickname} · ${formatNumber(topKda.matches)} partidas`}
          accent
        />
      ) : (
        <StatTile label="Maior KDA" value="—" sub="Mínimo de 5 partidas" />
      )}
      {bestChampion ? (
        <StatTile
          as={Link}
          to={searchHref({ campeao: String(bestChampion.champion.id) })}
          label="Maior taxa de vitória"
          value={formatPercent(bestChampion.winRate)}
          sub={`${bestChampion.champion.name} · ${formatNumber(bestChampion.matches)} partidas`}
          accent
        />
      ) : (
        <StatTile label="Maior taxa de vitória" value="—" sub="Mínimo de 10 partidas" />
      )}
      {mostMatches ? (
        <StatTile
          as={Link}
          to={`/jogadores/${mostMatches.player.id}`}
          label="Mais partidas jogadas"
          value={formatNumber(mostMatches.matches)}
          sub={mostMatches.player.nickname}
          accent
        />
      ) : (
        <StatTile label="Mais partidas jogadas" value="—" />
      )}
    </div>
  );
}

// Início (mockup 1).
export default function Home() {
  usePageTitle(null);
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const recent = useRecentMatches(4);
  const highlights = useHighlights();

  function onSearch(event) {
    event.preventDefault();
    const text = q.trim();
    navigate(text ? `/busca?q=${encodeURIComponent(text)}` : '/busca');
  }

  return (
    <PageContainer>
      <section className="hero">
        <p className="eyebrow">RASTREADOR DE PARTIDAS</p>
        <h1 className="hero-title">
          Toda partida registrada.
          <br />
          Qualquer jogada encontrada.
        </h1>
        <p className="hero-lead">
          Busque por jogador, campeão, rota ou modo de jogo e veja builds, runas e desempenho de
          cada partida.
        </p>
        <form className="hero-search" role="search" onSubmit={onSearch}>
          <label htmlFor="home-q" className="hero-search-label">
            O que você procura?
          </label>
          <div className="hero-search-row">
            <input
              id="home-q"
              type="search"
              className="input input-lg"
              placeholder="Jogador, campeão ou modo — ex.: Faker, Ahri, Clash"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-lg">
              Buscar
            </button>
          </div>
          <div className="quick-searches">
            {quickSearches().map((s) => (
              <Link key={s.label} to={searchHref(s.filters)} className="chip">
                {s.label}
              </Link>
            ))}
          </div>
        </form>
      </section>

      <Reveal className="section" aria-labelledby="recent-title">
        <div className="section-head">
          <h2 id="recent-title" className="section-title">
            Partidas recentes
          </h2>
          <Link to="/busca" className="text-link">
            Ver todas →
          </Link>
        </div>
        <QueryView query={recent} skeleton={<RecentSkeleton />}>
          {(matches) =>
            matches.length > 0 ? (
              <div className="card-grid">
                {matches.map((m) => (
                  <MatchCard key={m.matchId} match={m} />
                ))}
              </div>
            ) : (
              <EmptyState
                message="Nenhuma partida registrada ainda."
                action={
                  <Link to="/registrar" className="btn btn-primary">
                    Registrar a primeira
                  </Link>
                }
              />
            )
          }
        </QueryView>
      </Reveal>

      <Reveal className="section" aria-labelledby="highlights-title">
        <h2 id="highlights-title" className="section-title">
          Destaques da base
        </h2>
        <QueryView query={highlights} skeleton={<HighlightsSkeleton />}>
          {(data) => <Highlights data={data} />}
        </QueryView>
      </Reveal>

      <Reveal className="cta-band">
        <div className="cta-band-text">
          <h2 className="section-title">Acabou de jogar?</h2>
          <p>Registre a partida em 4 passos: modo, equipes, builds e revisão.</p>
        </div>
        <Link to="/registrar" className="btn btn-lg btn-on-accent">
          Registrar partida
        </Link>
      </Reveal>
    </PageContainer>
  );
}
