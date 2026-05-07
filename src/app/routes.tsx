import { createBrowserRouter } from 'react-router';
import { Dashboard } from './pages/Dashboard';
import { Chat } from './pages/Chat';
import { Activity } from './pages/Activity';
import { Profile } from './pages/Profile';
import { Login } from './pages/Login';
import { AdminPanel } from './pages/AdminPanel';
import { ProtectedLayout, PublicRoute } from './components/Layouts';

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <PublicRoute>
        <Login />
      </PublicRoute>
    ),
  },
  {
    path: '/',
    element: (
      <ProtectedLayout>
        <Dashboard />
      </ProtectedLayout>
    ),
  },
  {
    path: '/chat',
    element: (
      <ProtectedLayout>
        <Chat />
      </ProtectedLayout>
    ),
  },
  {
    path: '/activity',
    element: (
      <ProtectedLayout>
        <Activity />
      </ProtectedLayout>
    ),
  },
  {
    path: '/profile',
    element: (
      <ProtectedLayout>
        <Profile />
      </ProtectedLayout>
    ),
  },
  {
    path: '/admin',
    element: (
      <ProtectedLayout>
        <AdminPanel />
      </ProtectedLayout>
    ),
  },
]);