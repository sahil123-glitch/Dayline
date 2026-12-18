import { Navigate, Outlet, Route, Routes } from 'react-router';
import { useAuth } from './auth.jsx';
import { Header } from './components/Header.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { TasksPage } from './pages/TasksPage.jsx';

function SignedInLayout() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <>
      <Header />
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}

function SignedOutLayout() {
  const { user } = useAuth();
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

export function App() {
  const { status, retry } = useAuth();

  if (status === 'loading') {
    return (
      <div className="splash" role="status">
        Opening Dayline…
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="splash" role="alert">
        <p>Dayline can't reach the server right now.</p>
        <button type="button" className="button" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <Routes>
      <Route element={<SignedOutLayout />}>
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      </Route>
      <Route element={<SignedInLayout />}>
        <Route index element={<TasksPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
