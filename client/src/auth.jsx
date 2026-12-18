import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import { api, setSessionExpiredHandler } from './api.js';
import { useToast } from './components/Toasts.jsx';

const AuthContext = createContext(null);

export const useAuth = () => use(AuthContext);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [user, setUser] = useState(null);

  const loadSession = useCallback(async () => {
    setStatus('loading');
    try {
      setUser((await api.me()).user);
      setStatus('ready');
    } catch (error) {
      setUser(null);
      setStatus(error.status === 401 ? 'ready' : 'error');
    }
  }, []);

  // Cached tasks are dropped whenever the account changes, so nothing carries
  // over to the next person who signs in on this browser.
  const switchUser = useCallback(
    (nextUser) => {
      queryClient.clear();
      setUser(nextUser);
    },
    [queryClient],
  );

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      switchUser(null);
      toast('Your session has ended. Please sign in again.');
    });
  }, [switchUser, toast]);

  const value = useMemo(
    () => ({
      status,
      user,
      setUser,
      retry: loadSession,
      login: async (input) => switchUser((await api.login(input)).user),
      register: async (input) => switchUser((await api.register(input)).user),
      logout: async () => {
        await api.logout();
        switchUser(null);
      },
    }),
    [status, user, loadSession, switchUser],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
