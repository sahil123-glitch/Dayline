import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="empty">
      <h1>Page not found</h1>
      <p>This address doesn't match anything in Dayline.</p>
      <Link className="button is-primary" to="/">
        Go to your tasks
      </Link>
    </div>
  );
}
