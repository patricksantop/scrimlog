import { PageContainer } from '../components/layout.jsx';
import { Skeleton } from '../components/states.jsx';
import { usePageTitle } from '../hooks.js';

const STEPS = ['Partida', 'Equipes', 'Builds', 'Revisão'];

// Registrar partida (mockup 5). Phase 4 shell: sticky stepper and sticky bottom action bar.
// The wizard itself (steps, validation, submit) is Phase 6.
export default function Register() {
  usePageTitle('Registrar partida');
  const current = 1;

  return (
    <>
      <PageContainer as="header" className="page-header">
        <h1 className="page-title">Registrar partida</h1>
      </PageContainer>

      <nav className="subbar" aria-label="Etapas">
        <PageContainer as="ol" className="stepper">
          {STEPS.map((label, i) => {
            const n = i + 1;
            return (
              <li key={label}>
                <span
                  className={`step${n === current ? ' is-current' : ''}`}
                  aria-current={n === current ? 'step' : undefined}
                >
                  <span className="step-dot mono">{n}</span>
                  <span>{label}</span>
                </span>
              </li>
            );
          })}
        </PageContainer>
      </nav>

      <PageContainer as="section" className="wizard-body step-enter" aria-label="Partida">
        <div className="wizard-grid">
          {['Modo de jogo', 'Data e hora', 'Duração (mm:ss)'].map((label) => (
            <div key={label} className="field">
              <span className="field-label">{label}</span>
              <Skeleton height={50} radius="var(--radius-sm)" />
            </div>
          ))}
        </div>
      </PageContainer>

      <div className="action-bar">
        <PageContainer className="action-bar-inner">
          <button type="button" className="btn" disabled>
            ← Voltar
          </button>
          <span className="action-hint">Etapa {current} de 4</span>
          <button type="button" className="btn btn-primary" disabled>
            Próximo: {STEPS[current]}
          </button>
        </PageContainer>
      </div>
    </>
  );
}
