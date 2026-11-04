import { MAX_ITEMS, TEAMS, TEAM_LABEL, nowInAppZone } from '../../../shared/matchRules.js';
import { FieldError, SelectField, TextField } from './fields.jsx';
import { PARTICIPANT_SLOTS, formatDurationInput, parseDuration } from './draft.js';
import { buildComplete, controlProps, fieldId } from './validate.js';
import { formatDateTime, formatDuration, formatKda, formatNumber } from '../format.js';

const indexesOf = (team) =>
  PARTICIPANT_SLOTS.map((slot, i) => (slot.team === team ? i : -1)).filter((i) => i >= 0);

const nameOf = (rows, id, field = 'name') => rows.find((r) => String(r.id) === String(id))?.[field];

// ---------- Step 1: Partida ----------

export function StepMatch({ draft, lookups, errors, setMatchField }) {
  return (
    <div className="wizard-grid">
      <SelectField
        path="modeId"
        label="Modo de jogo"
        placeholder="Escolha o modo"
        errors={errors}
        value={draft.modeId}
        onChange={(v) => setMatchField('modeId', v)}
        options={lookups.modes.map((m) => ({ value: String(m.id), label: m.name }))}
      />
      <TextField
        path="playedAt"
        label="Data e hora"
        type="datetime-local"
        max={nowInAppZone().slice(0, 16)}
        errors={errors}
        value={draft.playedAt}
        onChange={(v) => setMatchField('playedAt', v)}
      />
      <TextField
        path="durationSec"
        label="Duração (mm:ss)"
        hint="Digite apenas números."
        placeholder="32:15"
        inputMode="numeric"
        autoComplete="off"
        errors={errors}
        value={draft.duration}
        onChange={(v) => setMatchField('duration', formatDurationInput(v))}
      />
      <fieldset
        id={fieldId('winner')}
        className="fieldset wizard-wide"
        aria-describedby={errors.winner ? `${fieldId('winner')}-error` : undefined}
      >
        <legend className="field-label">Equipe vencedora</legend>
        <div className="pill-row">
          {TEAMS.map((team) => (
            <label
              key={team}
              className={`pill team-${team.toLowerCase()}${draft.winner === team ? ' is-checked' : ''}`}
            >
              <input
                type="radio"
                name="winner"
                value={team}
                checked={draft.winner === team}
                onChange={() => setMatchField('winner', team)}
                aria-invalid={errors.winner ? true : undefined}
              />
              <span className="team-text strong">{TEAM_LABEL[team]}</span>
            </label>
          ))}
        </div>
        <FieldError path="winner" errors={errors} />
      </fieldset>
    </div>
  );
}

// ---------- Step 2: Equipes ----------

function TeamRoster({ team, draft, lookups, errors, setParticipant }) {
  const players = lookups.players.map((p) => ({ value: String(p.id), label: p.nickname }));
  const champions = lookups.champions.map((c) => ({ value: String(c.id), label: c.name }));
  const teamName = `Time ${TEAM_LABEL[team]}`;
  return (
    <fieldset className={`team-panel roster team-${team.toLowerCase()}`}>
      <legend className="visually-hidden">{teamName}</legend>
      <div className="team-panel-head" aria-hidden="true">
        <span className="team-name">{teamName}</span>
      </div>
      <FieldError path={`teams.${team}.players`} errors={errors} />
      <FieldError path={`teams.${team}.kills`} errors={errors} />
      <div className="roster-scroll">
        <div className="roster-grid roster-head" aria-hidden="true">
          <span>ROTA</span>
          <span>JOGADOR</span>
          <span>CAMPEÃO</span>
          <span>K</span>
          <span>D</span>
          <span>A</span>
        </div>
        {indexesOf(team).map((i) => {
          const p = draft.participants[i];
          const at = `participants.${i}`;
          const where = `${p.role} ${teamName}`;
          const select = (key, options, label) => (
            <select
              className="select select-sm"
              aria-label={`${label} ${where}`}
              value={p[key]}
              onChange={(e) => setParticipant(i, key, e.target.value)}
              {...controlProps(`${at}.${key}`, errors)}
            >
              <option value="">—</option>
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          );
          const number = (key, label) => (
            <input
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              className="input input-sm"
              aria-label={`${label} ${where}`}
              value={p[key]}
              onChange={(e) => setParticipant(i, key, e.target.value)}
              {...controlProps(`${at}.${key}`, errors)}
            />
          );
          return (
            <div key={i} className="roster-row">
              <div className="roster-grid">
                <span className="role-tag mono">{p.role}</span>
                {select('playerId', players, 'Jogador')}
                {select('championId', champions, 'Campeão')}
                {number('kills', 'Abates')}
                {number('deaths', 'Mortes')}
                {number('assists', 'Assistências')}
              </div>
              {/* team and role have no control (fixed rows); API errors on them show here too. */}
              {['team', 'role', 'playerId', 'championId', 'kills', 'deaths', 'assists'].map(
                (key) => (
                  <FieldError key={key} path={`${at}.${key}`} errors={errors} />
                ),
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

export function StepTeams({ errors, ...props }) {
  return (
    <>
      {errors.participants && (
        <p id={`${fieldId('participants')}-error`} className="field-error banner" role="alert">
          {errors.participants}
        </p>
      )}
      <div className="teams">
        {TEAMS.map((team) => (
          <TeamRoster key={team} team={team} errors={errors} {...props} />
        ))}
      </div>
    </>
  );
}

// ---------- Step 3: Builds ----------

export function StepBuilds({
  draft,
  lookups,
  errors,
  allErrors,
  selected,
  onSelect,
  setParticipant,
  toggleItem,
  setSpell,
}) {
  const p = draft.participants[selected];
  const at = `participants.${selected}`;
  const who = (q) =>
    `${nameOf(lookups.players, q.playerId, 'nickname') ?? `${q.role} ${TEAM_LABEL[q.team]}`} · ${
      nameOf(lookups.champions, q.championId) ?? 'sem campeão'
    }`;
  const spells = lookups.spells.map((s) => ({ value: String(s.id), label: s.name }));
  const spellError = errors[`${at}.spellIds`];

  return (
    <div className="builds">
      <ul className="build-list" aria-label="Participações">
        {draft.participants.map((q, i) => {
          const complete = buildComplete(allErrors, i);
          const flagged = Object.keys(errors).some((path) => path.startsWith(`participants.${i}.`));
          return (
            <li key={i}>
              <button
                type="button"
                className={`build-item${i === selected ? ' is-selected' : ''}`}
                aria-current={i === selected ? 'true' : undefined}
                onClick={() => onSelect(i)}
              >
                <span>
                  <span className={`team-text team-${q.team.toLowerCase()} strong`}>
                    {nameOf(lookups.players, q.playerId, 'nickname') ?? q.role}
                  </span>{' '}
                  · {nameOf(lookups.champions, q.championId) ?? '—'}
                </span>
                <span
                  className={`build-status${flagged ? ' is-error' : complete ? ' is-done' : ''}`}
                >
                  {flagged ? 'com erro' : complete ? '✓ completa' : 'pendente'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <section className="build-panel card" aria-labelledby="build-title">
        <h3 id="build-title" className="build-title">
          {who(p)}
          <span className="team-tag team-text-inline">
            {' '}
            · {p.role} · Time {TEAM_LABEL[p.team]}
          </span>
        </h3>

        <div className="wizard-grid compact">
          <TextField
            path={`${at}.gold`}
            label="Ouro"
            type="number"
            min="0"
            inputMode="numeric"
            errors={errors}
            value={p.gold}
            onChange={(v) => setParticipant(selected, 'gold', v)}
          />
          <TextField
            path={`${at}.damage`}
            label="Dano causado"
            type="number"
            min="0"
            inputMode="numeric"
            errors={errors}
            value={p.damage}
            onChange={(v) => setParticipant(selected, 'damage', v)}
          />
          <TextField
            path={`${at}.finalLevel`}
            label="Nível final (1–18)"
            type="number"
            min="1"
            max="18"
            inputMode="numeric"
            errors={errors}
            value={p.finalLevel}
            onChange={(v) => setParticipant(selected, 'finalLevel', v)}
          />
        </div>

        <fieldset
          id={fieldId(`${at}.itemIds`)}
          className="fieldset"
          aria-describedby={
            errors[`${at}.itemIds`] ? `${fieldId(`${at}.itemIds`)}-error` : undefined
          }
        >
          <legend className="field-label">
            Itens (até {MAX_ITEMS}) — {p.itemIds.length}{' '}
            {p.itemIds.length === 1 ? 'selecionado' : 'selecionados'}
          </legend>
          <div className="pill-row">
            {lookups.items.map((item) => {
              const on = p.itemIds.includes(item.id);
              return (
                <label key={item.id} className={`pill${on ? ' is-checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggleItem(selected, item.id)}
                    aria-invalid={errors[`${at}.itemIds`] ? true : undefined}
                  />
                  {item.name}
                </label>
              );
            })}
          </div>
          <FieldError path={`${at}.itemIds`} errors={errors} />
        </fieldset>

        <div className="wizard-grid compact">
          {[0, 1].map((slot) => (
            <div key={slot} className="field">
              <label
                htmlFor={slot === 0 ? fieldId(`${at}.spellIds`) : `${fieldId(`${at}.spellIds`)}-2`}
                className="field-label"
              >
                Feitiço {slot + 1}
              </label>
              <select
                id={slot === 0 ? fieldId(`${at}.spellIds`) : `${fieldId(`${at}.spellIds`)}-2`}
                className="select"
                value={p.spellIds[slot]}
                onChange={(e) => setSpell(selected, slot, e.target.value)}
                aria-invalid={spellError ? true : undefined}
                aria-describedby={spellError ? `${fieldId(`${at}.spellIds`)}-error` : undefined}
              >
                <option value="">Escolha</option>
                {spells.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <SelectField
            path={`${at}.runePageId`}
            label="Página de runas"
            placeholder="Escolha"
            errors={errors}
            value={p.runePageId}
            onChange={(v) => setParticipant(selected, 'runePageId', v)}
            options={lookups.runePages.map((r) => ({
              value: String(r.id),
              label: `${r.name} (${r.primaryPath} / ${r.secondaryPath})`,
            }))}
          />
        </div>
        <FieldError path={`${at}.spellIds`} errors={errors} />

        <div className="build-nav">
          <button
            type="button"
            className="btn"
            disabled={selected === 0}
            onClick={() => onSelect(selected - 1)}
          >
            ← Participação anterior
          </button>
          <button
            type="button"
            className="btn"
            disabled={selected === draft.participants.length - 1}
            onClick={() => onSelect(selected + 1)}
          >
            Próxima participação →
          </button>
        </div>
      </section>
    </div>
  );
}

// ---------- Step 4: Revisão ----------

export function StepReview({ draft, lookups, banner }) {
  const mode = nameOf(lookups.modes, draft.modeId);
  const seconds = parseDuration(draft.duration);
  return (
    <div className="review">
      {banner && (
        <p className="field-error banner" role="alert">
          {banner}
        </p>
      )}
      <dl className="review-grid">
        <div className="stat-box">
          <dt className="stat-label">Modo</dt>
          <dd className="strong">{mode}</dd>
        </div>
        <div className="stat-box">
          <dt className="stat-label">Data · duração</dt>
          <dd className="strong">
            {draft.playedAt && formatDateTime(draft.playedAt)} ·{' '}
            {seconds !== null && formatDuration(seconds)}
          </dd>
        </div>
        <div className="stat-box">
          <dt className="stat-label">Vencedor</dt>
          <dd className={`strong team-text team-${draft.winner.toLowerCase()}`}>
            {TEAM_LABEL[draft.winner]}
          </dd>
        </div>
        <div className="stat-box">
          <dt className="stat-label">Participações</dt>
          <dd className="strong">10 · builds completas</dd>
        </div>
      </dl>

      <div className="teams">
        {TEAMS.map((team) => (
          <section
            key={team}
            className={`team-panel team-${team.toLowerCase()}`}
            aria-label={`Time ${TEAM_LABEL[team]}`}
          >
            <div className="team-panel-head">
              <h3 className="team-name">Time {TEAM_LABEL[team]}</h3>
              <span className="team-result">{draft.winner === team ? 'VITÓRIA' : 'DERROTA'}</span>
            </div>
            <ul className="review-list">
              {indexesOf(team).map((i) => {
                const p = draft.participants[i];
                return (
                  <li key={i} className="review-row">
                    <span className="role-tag mono">{p.role}</span>
                    <span className="participant-who">
                      <span className="strong">
                        {nameOf(lookups.players, p.playerId, 'nickname')}
                      </span>
                      <span className="muted small">
                        {nameOf(lookups.champions, p.championId)} · nível {p.finalLevel} ·{' '}
                        {p.itemIds.length} itens
                      </span>
                    </span>
                    <span className="mono">{formatKda(p.kills, p.deaths, p.assists)}</span>
                    <span className="mono muted small">{formatNumber(Number(p.gold))}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <p className="save-note">
        Ao salvar, a partida, as 10 participações, itens, feitiços e runas são gravados juntos. Se
        algo falhar, nada é salvo.
      </p>
    </div>
  );
}
