import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button, Chip } from '@heroui/react';
import { Gift, LogOut, Plus, Shield, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AppShellProps {
  currentGroupId?: string;
  currentRole?: 'admin' | 'participant';
  children: React.ReactNode;
}

export function AppShell({ currentGroupId, currentRole, children }: AppShellProps) {
  const { user, groups, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isAdminView = location.pathname.endsWith('/admin');

  const handleGroupSwitch = (groupId: string) => {
    const target = groups.find((g) => g.groupId === groupId);
    if (!target) return;
    navigate(target.role === 'admin' ? `/groups/${groupId}/admin` : `/groups/${groupId}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const showSecondMobileRow = groups.length > 0 || (currentGroupId && currentRole === 'admin');

  return (
    <div className="wish-bg min-h-[100dvh]">
      <header className="sticky top-0 z-30 border-b border-white/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl space-y-2.5 px-3 py-2.5 sm:px-4 sm:py-3">
          {/* Top Bar: Brand + Quick Actions */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <Link to="/" className="flex shrink-0 items-center gap-2 font-display text-lg font-bold text-slate-900">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 via-amber-400 to-violet-500 text-white shadow-xs">
                  <Gift className="h-5 w-5" />
                </span>
                <span className="bg-gradient-to-r from-rose-500 to-violet-600 bg-clip-text text-transparent">
                  WISH APP
                </span>
              </Link>

              {/* Desktop Inline Group Switcher */}
              {groups.length > 0 && (
                <select
                  aria-label="Switch exchange gift group"
                  value={currentGroupId ?? groups[0].groupId}
                  onChange={(e) => handleGroupSwitch(e.target.value)}
                  className="hidden max-w-xs truncate rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-sm font-semibold text-slate-800 focus:border-rose-400 focus:outline-none md:block"
                >
                  {groups.map((g) => (
                    <option key={g.groupId} value={g.groupId}>
                      {g.name} ({g.role === 'admin' ? 'Admin' : 'Participant'})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {/* Desktop Inline Admin / Participant Switcher */}
              {currentGroupId && currentRole === 'admin' && (
                <div className="hidden rounded-xl bg-amber-100/70 p-1 text-xs font-semibold md:flex">
                  <Link
                    to={`/groups/${currentGroupId}/admin`}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 transition ${
                      isAdminView ? 'bg-white text-rose-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Admin Dashboard
                  </Link>
                  <Link
                    to={`/groups/${currentGroupId}`}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 transition ${
                      !isAdminView ? 'bg-white text-violet-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <User className="h-3.5 w-3.5" />
                    Participant View
                  </Link>
                </div>
              )}

              <Link
                to="/create-group"
                className="inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-2.5 py-1.5 text-xs font-bold text-white shadow-xs hover:opacity-95 sm:px-3"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="sm:hidden">New</span>
                <span className="hidden sm:inline">New Group</span>
              </Link>

              {user?.username && (
                <Chip variant="soft" className="hidden bg-violet-100 text-xs font-semibold text-violet-700 sm:inline-flex">
                  {user.username}
                </Chip>
              )}

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onPress={handleLogout}
                className="min-h-9 rounded-xl px-2.5 text-xs font-semibold text-slate-600"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </Button>
            </div>
          </div>

          {/* Mobile / Tablet Row: Full-Width Group Switcher & Segmented View Tabs */}
          {showSecondMobileRow && (
            <div className="flex flex-col gap-2 md:hidden">
              {groups.length > 0 && (
                <select
                  aria-label="Switch exchange gift group (mobile)"
                  value={currentGroupId ?? groups[0].groupId}
                  onChange={(e) => handleGroupSwitch(e.target.value)}
                  className="min-h-10 w-full truncate rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-sm font-semibold text-slate-800 focus:border-rose-400 focus:outline-none"
                >
                  {groups.map((g) => (
                    <option key={g.groupId} value={g.groupId}>
                      {g.name} ({g.role === 'admin' ? 'Admin' : 'Participant'})
                    </option>
                  ))}
                </select>
              )}

              {currentGroupId && currentRole === 'admin' && (
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-amber-100/70 p-1 text-xs font-semibold">
                  <Link
                    to={`/groups/${currentGroupId}/admin`}
                    className={`inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 transition ${
                      isAdminView ? 'bg-white text-rose-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5 shrink-0" />
                    <span>Admin Dashboard</span>
                  </Link>
                  <Link
                    to={`/groups/${currentGroupId}`}
                    className={`inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 transition ${
                      !isAdminView ? 'bg-white text-violet-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <User className="h-3.5 w-3.5 shrink-0" />
                    <span>Participant View</span>
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-4 sm:py-6">{children}</main>
    </div>
  );
}
