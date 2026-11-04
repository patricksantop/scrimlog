import { controlProps, fieldId } from './validate.js';

// The message under a field, in --error, announced when it appears.
export function FieldError({ path, errors }) {
  const message = errors[path];
  if (!message) return null;
  return (
    <p id={`${fieldId(path)}-error`} className="field-error">
      {message}
    </p>
  );
}

export function TextField({ path, label, hint, errors, value, onChange, ...input }) {
  const control = controlProps(path, errors);
  const hintId = hint ? `${fieldId(path)}-hint` : null;
  // A hint is read together with the error (when there is one).
  const describedBy = [hintId, control['aria-describedby']].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={fieldId(path)} className="field-label">
        {label}
      </label>
      <input
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...control}
        aria-describedby={describedBy}
        {...input}
      />
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
      <FieldError path={path} errors={errors} />
    </div>
  );
}

export function SelectField({ path, label, errors, value, onChange, options, placeholder }) {
  return (
    <div className="field">
      <label htmlFor={fieldId(path)} className="field-label">
        {label}
      </label>
      <select
        className="select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...controlProps(path, errors)}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <FieldError path={path} errors={errors} />
    </div>
  );
}
