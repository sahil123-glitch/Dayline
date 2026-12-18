import { useId } from 'react';

/** A labelled input, textarea or select with hint and error text. */
export function Field({ label, hint, error, as: Control = 'input', children, ...props }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Control
        id={id}
        className="control"
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...props}
      >
        {children}
      </Control>
      {note && (
        <p id={`${id}-note`} className={error ? 'field-note is-error' : 'field-note'}>
          {note}
        </p>
      )}
    </div>
  );
}

export function FormError({ children }) {
  return children ? (
    <p className="form-error" role="alert">
      {children}
    </p>
  ) : null;
}
