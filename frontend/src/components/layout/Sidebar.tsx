import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Server,
  FileCode,
  Play,
  Clock,
  Users,
  Settings,
  LogOut,
  Menu,
  FileText,
  Lock,
  Cloud,
} from 'lucide-react';
import { useAuthStore } from '@/stores';
import {
  Button,
  Separator,
  Avatar,
  AvatarFallback,
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
} from '@/components/ui';
import { useState } from 'react';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Inventories', href: '/inventories', icon: Server },
  { name: 'Playbooks', href: '/playbooks', icon: FileCode },
  { name: 'Jobs', href: '/jobs', icon: Play },
  { name: 'Schedules', href: '/schedules', icon: Clock },
  { name: 'Variables', href: '/variables', icon: Lock },
  { name: 'Tunnels', href: '/tunnels', icon: Cloud },
];

const adminNavigation = [
  { name: 'Users', href: '/users', icon: Users },
  { name: 'Audit Logs', href: '/audit-logs', icon: FileText },
  { name: 'Settings', href: '/settings', icon: Settings },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuthStore();

  const handleNavClick = () => {
    onNavigate?.();
  };

  return (
    <div className="flex flex-col h-full">
      {/* Navigation */}
      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
        {navigation.map((item) => (
          <NavLink
            key={item.name}
            to={item.href}
            onClick={handleNavClick}
            className={({ isActive }) =>
              cn(
                'flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )
            }
          >
            <item.icon className="mr-3 h-5 w-5 flex-shrink-0" />
            {item.name}
          </NavLink>
        ))}

        {user?.role === 'admin' && (
          <>
            <Separator className="my-4" />
            <div className="px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Admin
            </div>
            {adminNavigation.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                onClick={handleNavClick}
                className={({ isActive }) =>
                  cn(
                    'flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )
                }
              >
                <item.icon className="mr-3 h-5 w-5 flex-shrink-0" />
                {item.name}
              </NavLink>
            ))}
          </>
        )}
      </nav>

      {/* User info */}
      <div className="px-4 py-4 border-t mt-auto">
        <div className="flex items-center">
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-primary text-primary-foreground text-sm">
              {user?.username?.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="ml-3 flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {user?.username}
            </p>
            <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={logout}
            title="Logout"
            className="flex-shrink-0"
          >
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// Desktop Sidebar
export function Sidebar() {
  return (
    <div className="hidden md:flex md:flex-col md:w-64 bg-sidebar min-h-screen border-r">
      {/* Logo */}
      <div className="flex items-center h-16 px-6 border-b">
        <img src="/logo.png" alt="Bunsible" className="h-10 mr-2" />
        <span className="text-xl font-bold">Bunsible</span>
      </div>
      <SidebarContent />
    </div>
  );
}

// Mobile Header with Sheet
export function MobileHeader() {
  const [open, setOpen] = useState(false);

  return (
    <div className="md:hidden sticky top-0 z-40 flex items-center h-14 px-4 border-b bg-background">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="mr-2">
            <Menu className="h-5 w-5" />
            <span className="sr-only">Open menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 p-0">
          <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
          <div className="flex items-center h-14 px-6 border-b">
            <img src="/logo.png" alt="Bunsible" className="h-8 mr-2" />
            <span className="text-xl font-bold">Bunsible</span>
          </div>
          <SidebarContent onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <img src="/logo.png" alt="Bunsible" className="h-8 mr-2" />
      <span className="text-lg font-bold">Bunsible</span>
    </div>
  );
}
