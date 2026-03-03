import { NavLink } from 'react-router-dom';
import { BarChart3, FileText, Play, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/', label: 'Overview', icon: BarChart3 },
  { to: '/policies', label: 'Policies', icon: FileText },
  { to: '/scans', label: 'Scan History', icon: Play },
];

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 w-60 border-r bg-background flex flex-col">
      {/* Logo */}
      <div className="h-16 flex items-center gap-2 px-6 border-b">
        <Shield className="h-6 w-6 text-primary" />
        <span className="font-bold text-base tracking-tight">
          Cloud<span className="text-primary">Govern</span>
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-6 py-4 border-t">
        <p className="text-xs text-muted-foreground">Cloud Asset Governance v1.0</p>
        <p className="text-xs text-muted-foreground">Powered by Cloud Custodian</p>
      </div>
    </aside>
  );
}
