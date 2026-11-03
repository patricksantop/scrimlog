import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { PageContainer } from '../components/layout.jsx';
import { EmptyState, ErrorState, Loading, QueryView, Skeleton } from '../components/states.jsx';
import { ActiveFilters, FilterBar, Pagination, ResultsTable } from '../components/search.jsx';
import { useLookups, useMatchSearch } from '../api/resources.js';
import { readFilters, resolveQuery, toApiFilters } from '../searchParams.js';
import { formatNumber } from '../format.js';
import { usePageTitle } from '../hooks.js';

function FilterSkeleton() {
  return (
    <div className="filter-grid">
      {['Jogador', 'Campeão', 'Rota', 'Modo', 'Resultado', 'A partir de', 'Até'].map((label) => (
        <div key={label} className="field">
          <span className="field-label">{label}</span>
          <Skeleton height={46} radius="var(--radius-sm)" />
        </div>
      ))}
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <>
      <Skeleton width={260} height={18} />
      <div className="table-box">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="table-skeleton-row">
            <Skeleton height={18} />
          </div>
        ))}
      </div>
    </>
  );
}

// Busca (mockup 2). Filters live in the URL, so results are shareable and the back button
// restores them (SPEC 8.1).
export default function Search() {
  usePageTitle('Buscar partidas');
  const [params, setParams] = useSearchParams();
  const lookups = useLookups();
  const q = params.get('q');
  const resolved = q && lookups.data ? resolveQuery(q, lookups.data) : null;
  const waitingForQuery = Boolean(q) && (lookups.isPending || Boolean(resolved));

  // Every change replaces the current history entry, so back from a match returns to the
  // latest filters. The update is built from the live URL, not from the `prev` that React
  // Router passes: that is the last render's params, and two quick changes (e.g. two filters
  // picked in a row) would otherwise overwrite each other.
  const updateParams = useCallback(
    (change) =>
      setParams(
        () => {
          const next = new URLSearchParams(window.location.search);
          change(next);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  // ?q= from the Home search box becomes the matching filter, in place.
  const resolvedKey = resolved?.key;
  const resolvedValue = resolved?.value;
  useEffect(() => {
    if (!resolvedKey) return;
    updateParams((next) => {
      next.delete('q');
      next.set(resolvedKey, resolvedValue);
    });
  }, [resolvedKey, resolvedValue, updateParams]);

  const filters = readFilters(params);
  const search = useMatchSearch(toApiFilters(filters), { enabled: !waitingForQuery });

  const setFilter = (key, value) =>
    updateParams((next) => {
      next.delete('q');
      if (value) next.set(key, value);
      else next.delete(key);
    });
  const clearFilters = () => setParams({}, { replace: true });
  const hasFilters = Object.keys(filters).length > 0 || Boolean(q);

  const rows = search.data?.pages.flatMap((p) => p.rows) ?? [];
  const total = search.data?.pages[0]?.total ?? 0;

  return (
    <>
      <PageContainer as="header" className="page-header">
        <h1 className="page-title">Buscar partidas</h1>
        <p className="page-lead">Combine filtros para encontrar participações específicas.</p>
      </PageContainer>

      <section className="subbar filter-bar" aria-label="Filtros">
        <PageContainer className="subbar-inner filter-bar-inner">
          <QueryView query={lookups} skeleton={<FilterSkeleton />}>
            {(data) => (
              <>
                <FilterBar filters={filters} lookups={data} onChange={setFilter} />
                <ActiveFilters
                  filters={filters}
                  lookups={data}
                  onRemove={(key) => setFilter(key, '')}
                  onClear={clearFilters}
                />
              </>
            )}
          </QueryView>
        </PageContainer>
      </section>

      <PageContainer>
        <section className="section results" aria-label="Resultados" aria-busy={search.isFetching}>
          {q && lookups.data && !resolved && (
            <p className="notice" role="status">
              Nenhum jogador, campeão ou modo corresponde a “{q}”. Mostrando todas as partidas.
            </p>
          )}
          {search.isPending ? (
            <Loading>
              <ResultsSkeleton />
            </Loading>
          ) : search.isError ? (
            <ErrorState
              error={search.error}
              onRetry={
                search.error.status >= 500 || !search.error.status ? search.refetch : undefined
              }
              action={
                hasFilters && (
                  <button type="button" className="btn" onClick={clearFilters}>
                    Limpar filtros
                  </button>
                )
              }
            />
          ) : total === 0 ? (
            <EmptyState
              message="Nenhuma partida encontrada."
              action={
                hasFilters && (
                  <button type="button" className="btn btn-primary" onClick={clearFilters}>
                    Limpar filtros
                  </button>
                )
              }
            />
          ) : (
            <>
              <p className="results-count" aria-live="polite">
                <strong>
                  {formatNumber(total)} {total === 1 ? 'participação' : 'participações'}
                </strong>{' '}
                {total === 1 ? 'encontrada' : 'encontradas'} · ordenadas por data
              </p>
              <ResultsTable rows={rows} />
              <Pagination
                shown={rows.length}
                total={total}
                hasMore={search.hasNextPage}
                loading={search.isFetchingNextPage}
                onMore={() => search.fetchNextPage()}
              />
              <p className="muted small">
                Cada linha é uma participação. Clique no resultado para abrir a partida, ou no
                jogador para ver o perfil.
              </p>
            </>
          )}
        </section>
      </PageContainer>
    </>
  );
}
