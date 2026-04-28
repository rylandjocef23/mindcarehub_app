import { Link, useLocation } from 'react-router';
import { LayoutDashboard, Bot, Activity, User, Menu } from 'lucide-react';

interface SidebarProps {
  isExpanded: boolean;
  onToggle: () => void;
}

export function Sidebar({ isExpanded, onToggle }: SidebarProps) {
  const location = useLocation();

  const navItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/chat', label: 'Chat with Mio', icon: Bot },
    { path: '/activity', label: 'Activity', icon: Activity },
    { path: '/profile', label: 'Profile', icon: User },
  ];

  return (
    <aside className={`hidden md:flex flex-col ${isExpanded ? 'w-64' : 'w-20'} h-screen fixed left-0 top-0 bg-card border-r border-border py-4 transition-all duration-300 z-50`}>
      <div className={`flex items-center ${isExpanded ? 'px-4 justify-between' : 'justify-center'} mb-6 mt-2`}>
        {isExpanded && (
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-primary" />
            </div>
            <h2 className="font-semibold text-lg tracking-tight whitespace-nowrap">MindCare</h2>
          </div>
        )}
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
              className={`flex items-center ${isExpanded ? 'gap-3 px-4' : 'justify-center px-0'} py-3 rounded-xl transition-all ${
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              {isExpanded && <span className="font-medium whitespace-nowrap">{item.label}</span>}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}