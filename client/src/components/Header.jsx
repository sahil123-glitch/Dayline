import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router';
import { useAuth } from '../auth.jsx';
import { Brand } from './Brand.jsx';
import { useToast } from './Toasts.jsx';

export function Header() {
  const { logout } = useAuth();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    try {
      await logout();
    } catch (error) {
      toast(`You are still signed in. ${error.message}`);
      setPending(false);
    }
  }

  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" aria-label="Dayline home">
          <Brand />
        </Link>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Tasks
          </NavLink>
          <NavLink to="/profile">Profile</NavLink>
        </nav>
        <button type="button" className="button is-quiet" onClick={handleLogout} disabled={pending}>
          <LogOut size={17} aria-hidden="true" />
          <span className="hide-small">Log out</span>
        </button>
      </div>
    </header>
  );
}
