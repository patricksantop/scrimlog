import { useRevealRef } from '../motion.js';
import { TEAM_LABEL, formatKda } from '../format.js';

// Small shared components (SPEC 8.2).

// Team identity is never color-only: always the AZUL / VERMELHO label (SPEC 9.3).
export function TeamTag({ team, long = false }) {
  return (
    <span className={`team-tag team-${team.toLowerCase()}`}>
      {long ? `Time ${TEAM_LABEL[team]}` : team}
    </span>
  );
}

export function ResultBadge({ result, as: Tag = 'span', children, ...rest }) {
  return (
    <Tag className={`result-badge ${result === 'win' ? 'is-win' : 'is-loss'}`} {...rest}>
      {result === 'win' ? 'Vitória' : 'Derrota'}
      {children}
    </Tag>
  );
}

export function StatTile({ label, value, sub, accent = false, as: Tag = 'div', ...rest }) {
  return (
    <Tag className="card stat-tile" {...rest}>
      <span className="stat-label">{label}</span>
      <span className={`stat-value mono${accent ? ' is-accent' : ''}`}>{value}</span>
      {sub && <span className="stat-sub">{sub}</span>}
    </Tag>
  );
}

export function Kda({ kills, deaths, assists, className = '' }) {
  return (
    <span
      className={`mono kda ${className}`}
      aria-label={`${kills} abates, ${deaths} mortes, ${assists} assistências`}
    >
      {formatKda(kills, deaths, assists)}
    </span>
  );
}

// Horizontal bar that grows from 0 when it enters the viewport (SPEC 9.2).
export function Bar({ percent, color = 'var(--accent)', fromEnd = false, className = '' }) {
  const ref = useRevealRef();
  return (
    <span
      ref={ref}
      className={`bar${fromEnd ? ' bar-end' : ''} ${className}`}
      style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: color }}
      aria-hidden="true"
    />
  );
}

export function Chip({ children, onRemove, removeLabel }) {
  return (
    <button type="button" className="chip is-active" onClick={onRemove} aria-label={removeLabel}>
      {children} <span aria-hidden="true">×</span>
    </button>
  );
}

export function Select({ id, label, value, onChange, options, placeholder, active }) {
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <select
        id={id}
        className={`select${active ? ' is-active' : ''}`}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
