import { useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useNavCondensed, useRevealRef } from '../motion.js';

const TOAST_MS = 5000;

// A one-off message passed through navigation state, e.g. "Partida registrada." after saving
// (SPEC 8.3). It is removed from the history entry after 5 s, so it does not come back on
// reload or on "back".
export function Toast() {
  const location = useLocation();
  const navigate = useNavigate();
  const message = location.state?.toast;

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => dismiss(), TOAST_MS);
    return () => clearTimeout(timer);
  });

  function dismiss() {
    const state = { ...location.state };
    delete state.toast;
    navigate(location.pathname + location.search, { replace: true, state });
  }

  if (!message) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{message}</span>
      <button type="button" className="toast-close" aria-label="Fechar aviso" onClick={dismiss}>
        ×
      </button>
    </div>
  );
}

// Sticky top bar. It condenses over the first 140px of scroll: via a CSS scroll-driven
// animation where supported, otherwise via .is-condensed from an IntersectionObserver.
export function NavBar() {
  const { sentinelRef, condensed } = useNavCondensed();
  const { pathname } = useLocation();
  const registering = pathname.startsWith('/registrar');

  return (
    <>
      <div ref={sentinelRef} className="nav-sentinel" aria-hidden="true" />
      <header className={`nav${condensed ? ' is-condensed' : ''}`}>
        <Link to="/" className="nav-logo" aria-label="Scrimlog, página inicial">
          SCRIM<span>LOG</span>
        </Link>
        <nav aria-label="Principal" className="nav-links">
          <NavLink to="/busca" className="nav-link">
            Buscar
          </NavLink>
          <NavLink to="/jogadores" className="nav-link">
            Jogadores
          </NavLink>
          {registering ? (
            <Link to="/" className="btn">
              Cancelar
            </Link>
          ) : (
            // On phones only the "+" shows; the label stays for screen readers.
            <Link to="/registrar" className="btn btn-primary nav-cta">
              <span aria-hidden="true">+</span>
              <span className="nav-cta-text">Registrar partida</span>
            </Link>
          )}
        </nav>
      </header>
    </>
  );
}

export function Footer() {
  return <footer className="footer">Scrimlog · Trabalho de Banco de Dados II</footer>;
}

// Centered content column, max 1200px (SPEC 8.2).
export function PageContainer({ as: Tag = 'div', className = '', children, ...rest }) {
  return (
    <Tag className={`page ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

// A block that fades in and rises 28px as it enters the viewport (SPEC 9.2).
export function Reveal({ as: Tag = 'section', className = '', children, ...rest }) {
  const ref = useRevealRef();
  return (
    <Tag ref={ref} className={`reveal ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
