import { api, ApiError } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Field, FormError } from '../components/Field.jsx';
import { useToast } from '../components/Toasts.jsx';
import { useForm } from '../lib/useForm.js';

function DetailsForm() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const form = useForm(
    { name: user.name, email: user.email, currentPassword: '' },
    async ({ name, email, currentPassword }) => {
      const result = await api.updateProfile({ name, email, currentPassword });
      setUser(result.user);
      form.setValues({ name: result.user.name, email: result.user.email, currentPassword: '' });
      toast('Profile updated.');
    },
  );
  const emailChanged = form.values.email.trim().toLowerCase() !== user.email;

  return (
    <form className="panel" onSubmit={form.handleSubmit} noValidate>
      <h2>Your details</h2>
      <FormError>{form.formError}</FormError>
      <Field label="Name" autoComplete="name" maxLength={80} {...form.field('name')} />
      <Field label="Email" type="email" autoComplete="email" {...form.field('email')} />
      {emailChanged && (
        <Field
          label="Current password"
          type="password"
          autoComplete="current-password"
          hint="Needed to change the email you log in with."
          {...form.field('currentPassword')}
        />
      )}
      <button type="submit" className="button is-primary" disabled={form.pending}>
        {form.pending ? 'Saving…' : 'Save details'}
      </button>
    </form>
  );
}

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' };

function PasswordForm() {
  const { user } = useAuth();
  const toast = useToast();
  const form = useForm(EMPTY_PASSWORDS, async ({ currentPassword, newPassword, confirmPassword }) => {
    if (newPassword !== confirmPassword) {
      throw new ApiError(400, '', { confirmPassword: "The passwords don't match." });
    }
    await api.changePassword({ currentPassword, newPassword });
    form.setValues(EMPTY_PASSWORDS);
    toast('Password changed. Other devices have been logged out.');
  });

  return (
    <form className="panel" onSubmit={form.handleSubmit} noValidate>
      <h2>Change password</h2>
      <FormError>{form.formError}</FormError>
      {/* Lets password managers match the new password to this account. */}
      <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
      <Field label="Current password" type="password" autoComplete="current-password" {...form.field('currentPassword')} />
      <Field
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        {...form.field('newPassword')}
      />
      <Field label="Repeat new password" type="password" autoComplete="new-password" {...form.field('confirmPassword')} />
      <button type="submit" className="button is-primary" disabled={form.pending}>
        {form.pending ? 'Changing…' : 'Change password'}
      </button>
    </form>
  );
}

const joinedFormat = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

export function ProfilePage() {
  const { user } = useAuth();
  return (
    <>
      <title>Profile · Dayline</title>
      <div className="page-heading">
        <div>
          <h1>Profile</h1>
          <p>Member since {joinedFormat.format(new Date(user.createdAt))}</p>
        </div>
      </div>
      <div className="panels">
        <DetailsForm />
        <PasswordForm />
      </div>
    </>
  );
}
