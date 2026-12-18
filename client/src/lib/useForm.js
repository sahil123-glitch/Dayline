import { useState } from 'react';
import { flushSync } from 'react-dom';

/** Form state plus submit handling: pending flag, field errors and a form-level error. */
export function useForm(initialValues, onSubmit) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [pending, setPending] = useState(false);

  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (event) => {
      setValues((current) => ({ ...current, [name]: event.target.value }));
      setErrors((current) => ({ ...current, [name]: undefined }));
    },
  });

  async function handleSubmit(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setPending(true);
    setErrors({});
    setFormError('');
    try {
      await onSubmit(values);
      setPending(false);
    } catch (error) {
      const fields = error.fields ?? {};
      const hasFieldErrors = Object.keys(fields).some((name) => name in values);
      // Render the errors now, so the first invalid field can take focus.
      flushSync(() => {
        setPending(false);
        setErrors(fields);
        setFormError(hasFieldErrors ? '' : error.message);
      });
      form.querySelector('[aria-invalid="true"]')?.focus();
    }
  }

  return { values, setValues, field, formError, pending, handleSubmit };
}
