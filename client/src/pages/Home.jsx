import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PageContainer, Reveal } from '../components/layout.jsx';
import { Skeleton } from '../components/states.jsx';
import { usePageTitle } from '../hooks.js';

// Início (mockup 1). Phase 4 shell: recent matches and highlights are placeholders.
export default function Home() {
  usePageTitle(null);
  const navigate = useNavigate();
  const [q, setQ] = useState('');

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
      </Reveal>

      <Reveal className="section" aria-labelledby="highlights-title">
        <h2 id="highlights-title" className="section-title">
          Destaques da base
        </h2>
        <div className="stat-grid">
          {['Maior KDA', 'Maior taxa de vitória', 'Mais partidas jogadas'].map((label) => (
            <div key={label} className="card">
              <span className="stat-label">{label}</span>
              <Skeleton width="40%" height={40} />
              <Skeleton width="55%" height={15} />
            </div>
          ))}
        </div>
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
