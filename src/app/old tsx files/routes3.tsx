import { createBrowserRouter, Navigate } from 'react-router';
import { useState } from 'react';
import { Dashboard } from './pages/Dashboard';
import { Chat } from './pages/Chat';
import { Activity } from './pages/Activity';
import { Profile } from './pages/Profile';
import { Login } from './pages/Login';
import { BottomNav } from './components/BottomNav';
import { Sidebar } from './components/Sidebar';
import { AdminPanel } from './pages/AdminPanel';
import { useAuth } from './context/AuthContext';
import { Shield, LogOut, X } from 'lucide-react';

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.isPendingAdmin) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-primary/5 to-background">
        <div className="bg-card rounded-3xl p-8 shadow-lg max-w-md w-full text-center border border-border">
          <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-amber-500" />
          </div>
          <h2 className="text-xl font-medium mb-2">Pending Approval</h2>
          <p className="text-muted-foreground text-sm mb-6">
            Your administrator account request is currently under review. You will gain access to the system once your request is approved.
          </p>
          <button
            onClick={() => signOut()}
            className="w-full bg-primary/10 text-primary py-3 px-6 rounded-xl hover:bg-primary/20 transition-colors flex items-center justify-center gap-2 font-medium"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (user.isRejected) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-primary/5 to-background">
        <div className="bg-card rounded-3xl p-8 shadow-lg max-w-md w-full text-center border border-border">
          <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-8 h-8 text-destructive" />
          </div>
          <h2 className="text-xl font-medium mb-2">Access Denied</h2>
          <p className="text-muted-foreground text-sm mb-6">
            Your account request has been rejected, or your access has been revoked. You do not have permission to access the system.
          </p>
          <button
            onClick={() => signOut()}
            className="w-full bg-primary/10 text-primary py-3 px-6 rounded-xl hover:bg-primary/20 transition-colors flex items-center justify-center gap-2 font-medium"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Sidebar isExpanded={isSidebarExpanded} onToggle={() => setIsSidebarExpanded(!isSidebarExpanded)} />
      <main className={`min-h-screen transition-all duration-300 ${isSidebarExpanded ? 'md:ml-64' : 'md:ml-20'}`}>
        {children}
      </main>
      <div className="md:hidden">
        <BottomNav />
      </div>
    </div>
  );
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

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