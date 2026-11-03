import { PageContainer, Reveal } from '../components/layout.jsx';
import { Skeleton } from '../components/states.jsx';
import { usePageTitle } from '../hooks.js';

// Player list (no mockup; reuses the Home card style). Phase 4 shell.
export default function Players() {
  usePageTitle('Jogadores');
  return (
    <PageContainer>
      <header className="page-header">
        <h1 className="page-title">Jogadores</h1>
        <p className="page-lead">
          Encontre um jogador e abra o perfil com ranks, maestria e histórico.
        </p>
      </header>

      <form className="players-search" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label htmlFor="players-q" className="field-label">
            Buscar por nickname
          </label>
          <input id="players-q" type="search" className="input" placeholder="ex.: Faker" />
        </div>
      </form>

      <Reveal className="section" aria-label="Lista de jogadores">
        <div className="card-grid">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="card">
              <Skeleton width="50%" height={20} />
              <Skeleton width="80%" height={14} />
            </div>
          ))}
        </div>
      </Reveal>
    </PageContainer>
  );
}
