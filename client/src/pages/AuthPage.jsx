import { Link } from 'react-router';
import { useAuth } from '../auth.jsx';
import { Brand } from '../components/Brand.jsx';
import { Field, FormError } from '../components/Field.jsx';
import { useForm } from '../lib/useForm.js';

const SAMPLE_DAY = [
  ['9:00', 'Send the project update'],
  ['13:30', 'Call the dentist'],
  ['17:00', 'Book train tickets'],
];

export function AuthPage({ mode }) {
  const { login, register } = useAuth();
  const isRegister = mode === 'register';
  const form = useForm({ name: '', email: '', password: '' }, ({ name, email, password }) =>
    isRegister ? register({ name, email, password }) : login({ email, password }),
  );

  return (
    <main className="auth">
      <section className="auth-intro">
        <Brand />
        <div>
          <p className="auth-headline">Everything you need to do, in the order it's due.</p>
          <ol className="auth-day" aria-hidden="true">
            {SAMPLE_DAY.map(([time, title]) => (
              <li key={time}>
                <span>{time}</span>
                {title}
              </li>
            ))}
          </ol>
        </div>
        <p className="auth-note">Your tasks are visible only to you.</p>
      </section>

      <section className="auth-panel">
        <form className="auth-form" onSubmit={form.handleSubmit} noValidate>
          <h1>{isRegister ? 'Create your account' : 'Log in'}</h1>
          <FormError>{form.formError}</FormError>
          {isRegister && <Field label="Name" autoComplete="name" maxLength={80} autoFocus {...form.field('name')} />}
          <Field
            label="Email"
            type="email"
            autoComplete={isRegister ? 'email' : 'username'}
            autoFocus={!isRegister}
            {...form.field('email')}
          />
          <Field
            label="Password"
            type="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            hint={isRegister ? 'At least 8 characters.' : undefined}
            {...form.field('password')}
          />
          <button type="submit" className="button is-primary is-wide" disabled={form.pending}>
            {isRegister
              ? form.pending
                ? 'Creating account…'
                : 'Create account'
              : form.pending
                ? 'Logging in…'
                : 'Log in'}
          </button>
          <p className="auth-switch">
            {isRegister ? 'Already have an account? ' : 'New to Dayline? '}
            <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link>
          </p>
        </form>
      </section>
    </main>
  );
}
