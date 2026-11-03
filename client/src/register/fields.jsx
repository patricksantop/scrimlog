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

export function TextField({ path, label, errors, value, onChange, ...input }) {
  return (
    <div className="field">
      <label htmlFor={fieldId(path)} className="field-label">
        {label}
      </label>
      <input
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...controlProps(path, errors)}
        {...input}
      />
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
