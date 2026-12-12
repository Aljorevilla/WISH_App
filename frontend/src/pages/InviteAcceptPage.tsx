import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Chip, Input, Label } from '@heroui/react';
import { Calendar, Gift, PartyPopper, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { EventLocationDisplay } from '../components/EventLocationFields';
import { api } from '../lib/api';
import type { GroupPreview } from '../types';

export function InviteAcceptPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, loginWithUsername, registerWithUsername, refreshProfile } = useAuth();

  const [group, setGroup] = useState<GroupPreview | null>(null);
  const [loadingGroup, setLoadingGroup] = useState(true);
  const [groupError, setGroupError] = useState<string | null>(null);

  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [username, setUsername] = useState('');
  const [codeName, setCodeName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api
      .getInvitePreview(token)
      .then((res) => setGroup(res.group))
      .catch((err) => setGroupError(err instanceof Error ? err.message : 'Invalid invitation link.'))
      .finally(() => setLoadingGroup(false));
  }, [token]);

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      if (!user) {
        if (mode === 'register') {
          await registerWithUsername(username, codeName, password);
        } else {
          await loginWithUsername(username, password);
        }
      }
      const res = await api.joinGroup({ inviteToken: token });
      await refreshProfile();
      navigate(`/groups/${res.groupId}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not join group.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingGroup) {
    return (
      <div className="wish-bg flex min-h-screen items-center justify-center text-sm font-medium text-slate-600">
        Opening your invitation...
      </div>
    );
  }

  if (groupError || !group) {
    return (
      <div className="wish-bg flex min-h-screen items-center justify-center px-4">
        <Card className="max-w-md rounded-3xl border-2 border-white bg-white/95 p-4 text-center shadow-xl">
          <Card.Header>
            <Card.Title className="text-lg font-bold text-slate-900">Invitation Not Found</Card.Title>
          </Card.Header>
          <Card.Content>
            <p className="text-sm text-slate-600">{groupError || 'This invitation link is invalid.'}</p>
            <Link
              to="/"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 text-sm font-bold text-white"
            >
              Go to Welcome Page
            </Link>
          </Card.Content>
        </Card>
      </div>
    );
  }

  return (
    <div className="wish-bg flex min-h-[100dvh] items-center justify-center px-3 py-6 sm:px-4 sm:py-10">
      <Card className="w-full max-w-md rounded-3xl border-2 border-white/90 bg-white/95 p-2 shadow-xl shadow-rose-100/70 backdrop-blur-md sm:p-5">
        <Card.Header className="space-y-2 pb-2">
          <Chip color="accent" variant="soft" className="w-fit bg-rose-100 text-xs font-bold text-rose-700">
            <Sparkles className="mr-1 inline h-3.5 w-3.5" />
            You&apos;re Invited!
          </Chip>

          <Card.Title className="flex items-center gap-2 break-words text-xl font-bold text-slate-900 sm:text-2xl">
            <Gift className="h-6 w-6 shrink-0 text-rose-500" />
            <span className="min-w-0 break-words">{group.name}</span>
          </Card.Title>

          <div className="space-y-1 text-sm text-slate-600">
            <p className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-amber-500" />
              <span>
                <strong>{group.celebrationName}</strong> &bull; {group.celebrationDate}
              </span>
            </p>
            <p>
              Gift Budget:{' '}
              <strong className="text-violet-700">
                ₱{group.priceMinPhp.toLocaleString()} – ₱{group.priceMaxPhp.toLocaleString()} PHP
              </strong>
            </p>
          </div>
        </Card.Header>

        <Card.Content className="pt-2">
          {group.welcomeMessage && (
            <blockquote className="mb-5 break-words rounded-2xl border-l-4 border-amber-400 bg-amber-50/80 p-3.5 text-sm text-slate-700">
              &ldquo;{group.welcomeMessage}&rdquo;
            </blockquote>
          )}

          {(group.eventPlaceName || group.eventLocation) && (
            <div className="mb-5">
              <EventLocationDisplay
                eventPlaceName={group.eventPlaceName}
                eventLocation={group.eventLocation}
                compact
              />
            </div>
          )}

          <form onSubmit={handleAccept} className="space-y-4">
            {!user ? (
              <>
                <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setMode('register')}
                    className={`flex-1 rounded-lg py-1.5 ${mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className={`flex-1 rounded-lg py-1.5 ${mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    Log In
                  </button>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Username</Label>
                  <Input
                    type="text"
                    required
                    fullWidth
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your username"
                    className="rounded-xl"
                  />
                </div>

                {mode === 'register' && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700">
                      Code Name (For Anonymous Exchange Gifts)
                    </Label>
                    <Input
                      type="text"
                      required
                      minLength={2}
                      fullWidth
                      value={codeName}
                      onChange={(e) => setCodeName(e.target.value)}
                      placeholder="e.g., FrostyPenguin, SecretElf"
                      className="rounded-xl"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Password</Label>
                  <Input
                    type="password"
                    required
                    minLength={6}
                    fullWidth
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="rounded-xl"
                  />
                </div>
              </>
            ) : (
              <p className="rounded-2xl bg-emerald-50 p-3.5 text-sm text-emerald-900">
                Signed in as <strong>{user.username}</strong>. Click below to join the celebration!
              </p>
            )}

            {submitError && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {submitError}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              fullWidth
              size="lg"
              isDisabled={submitting}
              className="rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 font-bold text-white shadow-md shadow-amber-200"
            >
              <PartyPopper className="h-4 w-4" />
              {submitting ? 'Joining...' : 'Join Group & Open Dashboard'}
            </Button>
          </form>
        </Card.Content>
      </Card>
    </div>
  );
}
