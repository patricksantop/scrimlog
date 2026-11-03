import { Link, useLocation } from 'react-router';
import { Chip, Kda, ResultBadge, Select } from './ui.jsx';
import { ROLES, formatDate, formatNumber } from '../format.js';

const RESULTS = [
  { value: 'vitoria', label: 'Vitória' },
  { value: 'derrota', label: 'Derrota' },
];

// Labels for the active-filter chips.
function describe(key, value, lookups) {
  const byId = (rows, field = 'name') => rows.find((r) => String(r.id) === value)?.[field] ?? value;
  switch (key) {
    case 'jogador':
      return `Jogador: ${byId(lookups.players, 'nickname')}`;
    case 'campeao':
      return `Campeão: ${byId(lookups.champions)}`;
    case 'rota':
      return `Rota: ${value}`;
    case 'modo':
      return `Modo: ${byId(lookups.modes)}`;
    case 'resultado':
      return `Resultado: ${RESULTS.find((r) => r.value === value)?.label ?? value}`;
    case 'de':
      return `A partir de: ${formatDate(value)}`;
    case 'ate':
      return `Até: ${formatDate(value)}`;
    default:
      return value;
  }
}

// Sticky filter bar (SPEC 8.2); every change goes straight to the URL.
export function FilterBar({ filters, lookups, onChange }) {
  const field = (key) => ({
    value: filters[key],
    active: Boolean(filters[key]),
    onChange: (v) => onChange(key, v),
  });
  return (
    <div className="filter-grid">
      <Select
        id="f-jogador"
        label="Jogador"
        placeholder="Todos"
        options={lookups.players.map((p) => ({ value: String(p.id), label: p.nickname }))}
        {...field('jogador')}
      />
      <Select
        id="f-campeao"
        label="Campeão"
        placeholder="Todos"
        options={lookups.champions.map((c) => ({ value: String(c.id), label: c.name }))}
        {...field('campeao')}
      />
      <Select
        id="f-rota"
        label="Rota"
        placeholder="Todas"
        options={ROLES.map((r) => ({ value: r, label: r }))}
        {...field('rota')}
      />
      <Select
        id="f-modo"
        label="Modo"
        placeholder="Todos"
        options={lookups.modes.map((m) => ({ value: String(m.id), label: m.name }))}
        {...field('modo')}
      />
      <Select
        id="f-resultado"
        label="Resultado"
        placeholder="Qualquer"
        options={RESULTS}
        {...field('resultado')}
      />
      <div className="field">
        <label htmlFor="f-de" className="field-label">
          A partir de
        </label>
        <input
          id="f-de"
          type="date"
          className={`input${filters.de ? ' is-active' : ''}`}
          value={filters.de ?? ''}
          max={filters.ate}
          onChange={(e) => onChange('de', e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="f-ate" className="field-label">
          Até
        </label>
        <input
          id="f-ate"
          type="date"
          className={`input${filters.ate ? ' is-active' : ''}`}
          value={filters.ate ?? ''}
          min={filters.de}
          onChange={(e) => onChange('ate', e.target.value)}
        />
      </div>
    </div>
  );
}

export function ActiveFilters({ filters, lookups, onRemove, onClear }) {
  const keys = Object.keys(filters);
  if (keys.length === 0) return null;
  return (
    <div className="active-filters">
      <span className="field-label">Ativos:</span>
      {keys.map((key) => {
        const label = describe(key, filters[key], lookups);
        return (
          <Chip key={key} onRemove={() => onRemove(key)} removeLabel={`Remover filtro ${label}`}>
            {label}
          </Chip>
        );
      })}
      <button type="button" className="link-button" onClick={onClear}>
        Limpar filtros
      </button>
    </div>
  );
}

// One row per participation (SPEC 6.1). Scrolls inside its own box under 860px.
export function ResultsTable({ rows }) {
  const location = useLocation();
  const from = location.pathname + location.search;
  return (
    <div className="table-box">
      <table className="results-table">
        <caption className="visually-hidden">Participações encontradas</caption>
        <thead>
          <tr>
            <th scope="col">Jogador</th>
            <th scope="col">Campeão</th>
            <th scope="col">Rota</th>
            <th scope="col">Equipe</th>
            <th scope="col">K / D / A</th>
            <th scope="col">Ouro</th>
            <th scope="col">Modo</th>
            <th scope="col">Data</th>
            <th scope="col">Resultado</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.participationId}>
              <td>
                <Link to={`/jogadores/${r.player.id}`} className="cell-link strong">
                  {r.player.nickname}
                </Link>
              </td>
              <td>{r.champion.name}</td>
              <td className="mono muted small">{r.role}</td>
              <td>
                <span className={`team-tag team-${r.team.toLowerCase()}`}>{r.team}</span>
              </td>
              <td>
                <Kda kills={r.kills} deaths={r.deaths} assists={r.assists} />
              </td>
              <td className="mono muted">{formatNumber(r.gold)}</td>
              <td className="muted">{r.mode}</td>
              <td className="mono muted">{formatDate(r.date)}</td>
              <td>
                <ResultBadge
                  as={Link}
                  to={`/partidas/${r.matchId}`}
                  state={{ from }}
                  result={r.result}
                  aria-label={`${r.result === 'win' ? 'Vitória' : 'Derrota'}: abrir partida ${r.matchId}`}
                >
                  {' →'}
                </ResultBadge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ shown, total, hasMore, loading, onMore }) {
  return (
    <div className="pagination">
      <span className="muted small">
        Mostrando {formatNumber(shown)} de {formatNumber(total)}
      </span>
      {hasMore && (
        <button type="button" className="btn" onClick={onMore} disabled={loading}>
          {loading ? 'Carregando…' : 'Carregar mais'}
        </button>
      )}
    </div>
  );
}
