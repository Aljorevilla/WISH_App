import { Link, Navigate } from 'react-router-dom';
import { Card } from '@heroui/react';
import { Gift } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';

export function DashboardRedirectPage() {
  const { user, groups, loading } = useAuth();

  if (loading) {
    return (
      <div className="wish-bg flex min-h-screen items-center justify-center text-sm font-medium text-slate-600">
        Loading...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (groups.length > 0) {
    const first = groups[0];
    return (
      <Navigate
        to={first.role === 'admin' ? `/groups/${first.groupId}/admin` : `/groups/${first.groupId}`}
        replace
      />
    );
  }

  return (
    <AppShell>
      <Card className="mx-auto max-w-md rounded-3xl border-2 border-white bg-white/95 p-4 text-center shadow-lg">
        <Card.Content className="space-y-4 py-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white">
            <Gift className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">No Groups Yet</h1>
          <p className="text-sm text-slate-600">
            You haven&apos;t joined or created an exchange gift group yet.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/"
              className="inline-flex h-10 items-center justify-center rounded-2xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700"
            >
              Join with Code
            </Link>
            <Link
              to="/create-group"
              className="inline-flex h-10 items-center justify-center rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 text-sm font-bold text-white hover:opacity-95"
            >
              Create a Group
            </Link>
          </div>
        </Card.Content>
      </Card>
    </AppShell>
  );
}
