import { PageContainer, Reveal } from '../components/layout.jsx';
import { Skeleton } from '../components/states.jsx';
import { usePageTitle } from '../hooks.js';

const FILTERS = ['Jogador', 'Campeão', 'Rota', 'Modo', 'Resultado', 'A partir de'];

// Busca (mockup 2). Phase 4 shell: the sticky filter bar and the results area.
export default function Search() {
  usePageTitle('Buscar partidas');
  return (
    <>
      <PageContainer as="header" className="page-header">
        <h1 className="page-title">Buscar partidas</h1>
        <p className="page-lead">Combine filtros para encontrar participações específicas.</p>
      </PageContainer>

      <section className="subbar" aria-label="Filtros">
        <PageContainer className="subbar-inner">
          <div className="filter-grid">
            {FILTERS.map((label) => (
              <div key={label} className="field">
                <span className="field-label">{label}</span>
                <Skeleton height={46} radius="var(--radius-sm)" />
              </div>
            ))}
          </div>
        </PageContainer>
      </section>

      <PageContainer>
        <Reveal className="section results" aria-label="Resultados">
          <Skeleton width={260} height={18} />
          <div className="table-box">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="table-skeleton-row">
                <Skeleton height={18} />
              </div>
            ))}
          </div>
        </Reveal>
      </PageContainer>
    </>
  );
}
