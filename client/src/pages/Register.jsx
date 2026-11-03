import { useEffect, useReducer, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PageContainer } from '../components/layout.jsx';
import { QueryView, Skeleton } from '../components/states.jsx';
import { useLookups } from '../api/resources.js';
import { apiPost } from '../api/client.js';
import { usePageTitle } from '../hooks.js';
import {
  clearSavedState,
  isDraftEmpty,
  loadState,
  reducer,
  saveState,
  toPayload,
} from '../register/draft.js';
import {
  STEP_LABELS,
  buildComplete,
  errorsForStep,
  fieldId,
  fieldKey,
  byScreenOrder,
  isFieldPath,
  oneErrorPerRow,
  participantIndex,
  stepOf,
  validateDraft,
} from '../register/validate.js';
import { StepBuilds, StepMatch, StepReview, StepTeams } from '../register/steps.jsx';

const STEP_COUNT = STEP_LABELS.length;

// Focus a field by its error path: the control itself, or the first control in a fieldset.
function focusField(path) {
  const el = document.getElementById(fieldId(path));
  if (!el) return false;
  const target = el.matches('input, select, textarea, button')
    ? el
    : (el.querySelector('input, select, button') ?? el);
  target.focus();
  return true;
}

function WizardSkeleton() {
  return (
    <PageContainer className="wizard-body">
      <div className="wizard-grid">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={74} radius="var(--radius-sm)" />
        ))}
      </div>
    </PageContainer>
  );
}

function Wizard({ lookups }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const [attempted, setAttempted] = useState({}); // step -> the user tried to leave it
  const [serverErrors, setServerErrors] = useState({}); // API 400 details by field
  const [banner, setBanner] = useState(null); // API errors that belong to no field
  const pendingFocus = useRef(null);
  const { step, draft, selected } = state;

  // Mirror the draft so a reload keeps it (SPEC 8.2).
  useEffect(() => saveState(state), [state]);

  // Move focus after a render: to the step title on a step change, or to a field with an error.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    if (target === 'title') document.getElementById('wizard-step-title')?.focus();
    else focusField(target);
  });

  const errors = validateDraft(draft, lookups);
  const pending = {};
  for (const [path, message] of Object.entries(errors)) {
    if (attempted[stepOf(path)]) pending[path] = message;
  }
  Object.assign(pending, serverErrors);
  const visible = oneErrorPerRow(pending);

  const stepErrors = (n) => errorsForStep(errors, n);
  const firstInvalidStep = [1, 2, 3].find((n) => stepErrors(n).length > 0) ?? STEP_COUNT;
  const visibleOnStep = Object.keys(visible).filter((path) => stepOf(path) === step);

  // Any edit clears the API's error for that field (and team-level ones on the rosters).
  function edited(paths, action) {
    dispatch(action);
    setBanner(null);
    setServerErrors((prev) => {
      const next = { ...prev };
      for (const path of paths) delete next[fieldKey(path)];
      if (paths.some((path) => stepOf(path) === 2)) {
        for (const key of Object.keys(next)) {
          if (key === 'participants' || key.startsWith('teams.')) delete next[key];
        }
      }
      return next;
    });
  }
  const setMatchField = (key, value) =>
    edited([key === 'duration' ? 'durationSec' : key], { type: 'setMatchField', key, value });
  const setParticipant = (index, key, value) =>
    edited([`participants.${index}.${key}`], { type: 'setParticipant', index, key, value });
  const toggleItem = (index, itemId) =>
    edited([`participants.${index}.itemIds`], { type: 'toggleItem', index, itemId });
  const setSpell = (index, slot, value) =>
    edited([`participants.${index}.spellIds`], { type: 'setSpell', index, slot, value });

  function goTo(n) {
    dispatch({ type: 'goTo', step: n });
    pendingFocus.current = 'title';
    window.scrollTo({ top: 0 });
  }

  // Show a field's error: open its step (and participant, on Builds) and focus it.
  function reveal(path) {
    const s = stepOf(path);
    if (s !== step) dispatch({ type: 'goTo', step: s });
    const index = participantIndex(path);
    if (s === 3 && index !== null) dispatch({ type: 'select', index });
    pendingFocus.current = path;
  }

  const save = useMutation({
    mutationFn: (payload) => apiPost('/matches', payload),
    onSuccess: ({ matchId }) => {
      clearSavedState();
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['highlights'] });
      queryClient.invalidateQueries({ queryKey: ['players'] });
      queryClient.invalidateQueries({ queryKey: ['player'] });
      navigate(`/partidas/${matchId}`, { state: { toast: 'Partida registrada.' } });
    },
    onError: (error) => {
      // A 400 maps its details onto the fields (SPEC 6.5, 7.1).
      const details = error.status === 400 ? (error.details ?? []) : [];
      if (details.length === 0) {
        setBanner(error.message);
        return;
      }
      const onFields = details.filter((d) => isFieldPath(d.path));
      const elsewhere = details.filter((d) => !isFieldPath(d.path));
      const mapped = {};
      for (const d of onFields) mapped[fieldKey(d.path)] ??= d.message;
      setServerErrors(mapped);
      setBanner(
        elsewhere.length > 0
          ? `${error.message} ${elsewhere.map((d) => d.message).join(' ')}`
          : null,
      );
      setAttempted({ 1: true, 2: true, 3: true });
      if (onFields.length > 0) reveal(onFields[0].path);
    },
  });

  // "Próximo" is blocked while the step has errors: they are shown and the first is focused.
  function next() {
    if (step < STEP_COUNT) {
      const blocking = stepErrors(step);
      if (blocking.length > 0) {
        setAttempted((a) => ({ ...a, [step]: true }));
        // Focus the first error that will be shown, top to bottom.
        const shown = Object.keys(oneErrorPerRow(errors)).filter((p) => stepOf(p) === step);
        reveal(shown.sort(byScreenOrder)[0]);
        return;
      }
      goTo(step + 1);
      return;
    }
    const blocking = Object.keys(errors);
    if (blocking.length > 0) {
      setAttempted({ 1: true, 2: true, 3: true });
      reveal(blocking[0]);
      return;
    }
    setBanner(null);
    save.mutate(toPayload(draft));
  }

  function discard() {
    clearSavedState();
    dispatch({ type: 'reset' });
    setAttempted({});
    setServerErrors({});
    setBanner(null);
    pendingFocus.current = 'title';
  }

  const completeBuilds = draft.participants.filter((_, i) => buildComplete(errors, i)).length;
  let hint = `Etapa ${step} de ${STEP_COUNT}`;
  if (visibleOnStep.length > 0) {
    hint = `Corrija ${visibleOnStep.length} ${visibleOnStep.length === 1 ? 'erro' : 'erros'} para continuar`;
  } else if (step === 3) {
    hint = `${completeBuilds} de 10 builds completas`;
  } else if (step === STEP_COUNT) {
    hint = 'Tudo pronto';
  }

  const stepProps = { draft, lookups, errors: visible, setMatchField, setParticipant };

  return (
    <>
      <PageContainer as="header" className="page-header wizard-header">
        <h1 className="page-title">Registrar partida</h1>
        {!isDraftEmpty(draft) && (
          <button type="button" className="link-button" onClick={discard}>
            Descartar rascunho
          </button>
        )}
      </PageContainer>

      <nav className="subbar" aria-label="Etapas">
        <PageContainer as="ol" className="stepper">
          {STEP_LABELS.map((label, i) => {
            const n = i + 1;
            const current = n === step;
            const done = n < STEP_COUNT && stepErrors(n).length === 0 && !current;
            return (
              <li key={label}>
                <button
                  type="button"
                  className={`step${current ? ' is-current' : ''}${done ? ' is-done' : ''}`}
                  aria-current={current ? 'step' : undefined}
                  disabled={n > firstInvalidStep}
                  onClick={() => goTo(n)}
                >
                  <span className="step-dot mono" aria-hidden="true">
                    {done ? '✓' : n}
                  </span>
                  <span className="step-label">{label}</span>
                  {done && <span className="visually-hidden"> (concluída)</span>}
                </button>
              </li>
            );
          })}
        </PageContainer>
      </nav>

      <PageContainer
        as="section"
        key={step}
        className="wizard-body step-enter"
        aria-labelledby="wizard-step-title"
      >
        <h2 id="wizard-step-title" className="wizard-step-title" tabIndex={-1}>
          {step}. {STEP_LABELS[step - 1]}
        </h2>
        {step === 1 && <StepMatch {...stepProps} />}
        {step === 2 && <StepTeams {...stepProps} />}
        {step === 3 && (
          <StepBuilds
            {...stepProps}
            allErrors={errors}
            selected={selected}
            onSelect={(index) => dispatch({ type: 'select', index })}
            toggleItem={toggleItem}
            setSpell={setSpell}
          />
        )}
        {step === 4 && <StepReview draft={draft} lookups={lookups} banner={banner} />}
        {step !== 4 && banner && (
          <p className="field-error banner" role="alert">
            {banner}
          </p>
        )}
      </PageContainer>

      <div className="action-bar">
        <PageContainer className="action-bar-inner">
          <button
            type="button"
            className="btn"
            disabled={step === 1}
            onClick={() => goTo(step - 1)}
          >
            ← Voltar
          </button>
          <span className="action-hint" role="status" aria-live="polite">
            {hint}
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={next}
            disabled={save.isPending}
          >
            {step === STEP_COUNT
              ? save.isPending
                ? 'Salvando…'
                : 'Salvar partida'
              : `Próximo: ${STEP_LABELS[step]}`}
          </button>
        </PageContainer>
      </div>
    </>
  );
}

// Registrar partida (mockup 5): 4-step wizard that saves one full match (SPEC 2, 7.2).
export default function Register() {
  usePageTitle('Registrar partida');
  const lookups = useLookups();
  return (
    <QueryView query={lookups} skeleton={<WizardSkeleton />}>
      {(data) => <Wizard lookups={data} />}
    </QueryView>
  );
}
