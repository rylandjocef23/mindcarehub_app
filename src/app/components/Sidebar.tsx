import { Link, useLocation } from 'react-router';
import { LayoutDashboard, Bot, Activity, User, Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  isExpanded: boolean;
  onToggle: () => void;
}

export function Sidebar({ isExpanded, onToggle }: SidebarProps) {
  const location = useLocation();
  const { user } = useAuth();

  const navItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/chat', label: 'Chat with Mio', icon: Bot },
    { path: '/activity', label: 'Activity', icon: Activity },
    { path: '/profile', label: 'Profile', icon: User },
  ];

  return (
    <aside className={`hidden md:flex flex-col ${isExpanded ? 'w-64' : 'w-20'} h-screen fixed left-0 top-0 bg-card border-r border-border py-4 transition-all duration-300 z-50`}>
      <div className={`flex mb-6 mt-2 transition-all duration-300 ${isExpanded ? 'flex-row items-center px-6' : 'flex-col items-center px-0 gap-4'}`}>
        <Link to="/profile" title="Go to Profile" className={`flex items-center overflow-hidden transition-all duration-300 hover:opacity-80 cursor-pointer ${isExpanded ? 'mr-auto' : ''}`}>
          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden border border-border">
            {user?.photoURL ? (
              <img src={user.photoURL || undefined} alt="Profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <User className="w-5 h-5 text-primary" />
            )}
          </div>
          <div className={`flex flex-col justify-center overflow-hidden transition-all duration-300 ${isExpanded ? 'max-w-48 opacity-100 ml-3' : 'max-w-0 opacity-0 ml-0'}`}>
            <h2 className="font-semibold text-sm tracking-tight whitespace-nowrap truncate max-w-[120px] leading-none mb-1">{user?.name && user.name !== user.email && !user.name.includes('@') ? user.name : 'Welcome Back'}</h2>
            <span className="text-[10px] text-muted-foreground whitespace-nowrap truncate max-w-[120px] leading-none">{user?.email || 'Welcome'}</span>
          </div>
        </Link>
        <button onClick={onToggle} className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0">
          <Menu className="w-6 h-6" />
        </button>
      </div>
      <nav className="flex-1 space-y-2 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              title={!isExpanded ? item.label : undefined}
              className={`flex items-center py-3 rounded-xl transition-all duration-300 ${isExpanded ? 'px-4' : 'px-0 justify-center'} ${
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className={`font-medium whitespace-nowrap overflow-hidden transition-all duration-300 ${isExpanded ? 'max-w-48 opacity-100 ml-3' : 'max-w-0 opacity-0 ml-0'}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto pt-4 pb-2 flex justify-center overflow-hidden">
        <span className={`text-[10px] text-muted-foreground font-medium whitespace-nowrap transition-all duration-300 ${isExpanded ? 'max-w-48 opacity-100' : 'max-w-0 opacity-0'}`}>
          MindCare v1.1.0
        </span>
      </div>
    </aside>
  );
}