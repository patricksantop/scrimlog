import { useSlow } from '../hooks.js';

// Loading, slow, empty and error states every screen shares (SPEC 8.3).

export function Skeleton({ width = '100%', height = 16, radius, className = '' }) {
  return (
    <span
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

// Wraps skeleton content: announces loading to screen readers and, after 3 s, explains the
// cold start (Render free tier sleeps when idle).
export function Loading({ children, label = 'Carregando…' }) {
  const slow = useSlow(true);
  return (
    <div role="status" aria-live="polite" style={{ display: 'contents' }}>
      <span className="visually-hidden">{label}</span>
      {slow && (
        <p className="slow-notice">O servidor está acordando, isso pode levar alguns segundos…</p>
      )}
      {children}
    </div>
  );
}

// A sentence plus a next action, e.g. "Nenhuma partida encontrada." + "Limpar filtros".
export function EmptyState({ message, action }) {
  return (
    <div className="state">
      <p className="state-message">{message}</p>
      {action}
    </div>
  );
}

// The API's message plus "Tentar novamente".
export function ErrorState({ error, onRetry, action }) {
  return (
    <div className="state state-error" role="alert">
      <p className="state-message">{error?.message ?? 'Algo deu errado. Tente novamente.'}</p>
      <div className="state-actions">
        {onRetry && (
          <button type="button" className="btn" onClick={() => onRetry()}>
            Tentar novamente
          </button>
        )}
        {action}
      </div>
    </div>
  );
}

// Retrying only helps when the server or the network failed, not on a 400 or 404.
const isRetryable = (error) => !error?.status || error.status >= 500 || error.status === 429;

// Renders a query's loading (skeleton + slow notice), error, or data via children(data).
export function QueryView({ query, skeleton, errorAction, children }) {
  if (query.isPending) return <Loading>{skeleton}</Loading>;
  if (query.isError) {
    return (
      <ErrorState
        error={query.error}
        onRetry={isRetryable(query.error) ? query.refetch : undefined}
        action={errorAction}
      />
    );
  }
  return children(query.data);
}
