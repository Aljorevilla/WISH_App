import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Chip, Input, Label, Separator } from '@heroui/react';
import { ArrowLeft, Gift, KeyRound, LogIn, PartyPopper, PlusCircle, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { GroupPreview } from '../types';

export function WelcomePage() {
  const navigate = useNavigate();
  const { user, groups, loginWithUsername, registerWithUsername, refreshProfile } = useAuth();

  // Single-card view toggle: 'login' | 'code'
  const [view, setView] = useState<'login' | 'code'>('login');

  // Login state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Join by Group Code state
  const [groupCode, setGroupCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeLoading, setCodeLoading] = useState(false);
  const [validatedGroup, setValidatedGroup] = useState<GroupPreview | null>(null);

  // New user credentials after valid Group Code
  const [joinMode, setJoinMode] = useState<'register' | 'login'>('register');
  const [joinUsername, setJoinUsername] = useState('');
  const [joinCodeName, setJoinCodeName] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinLoading, setJoinLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const userGroups = await loginWithUsername(loginUsername, loginPassword);
      if (userGroups.length > 0) {
        const first = userGroups[0];
        navigate(first.role === 'admin' ? `/groups/${first.groupId}/admin` : `/groups/${first.groupId}`);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Invalid username or password.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleValidateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeError(null);
    setValidatedGroup(null);
    setCodeLoading(true);
    try {
      const res = await api.validateGroupCode(groupCode);
      setValidatedGroup(res.group);
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : 'Not Existing code');
    } finally {
      setCodeLoading(false);
    }
  };

  const handleCompleteCodeJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatedGroup) return;
    setJoinError(null);
    setJoinLoading(true);
    try {
      if (!user) {
        if (joinMode === 'register') {
          await registerWithUsername(joinUsername, joinCodeName, joinPassword);
        } else {
          await loginWithUsername(joinUsername, joinPassword);
        }
      }
      const joined = await api.joinGroup({ groupCode });
      await refreshProfile();
      navigate(`/groups/${joined.groupId}`);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Could not join group.');
    } finally {
      setJoinLoading(false);
    }
  };

  return (
    <div className="wish-bg flex min-h-[100dvh] items-center justify-center px-3 py-6 sm:px-4 sm:py-10">
      <div className="w-full max-w-md">
        {/* Playful Hero */}
        <div className="text-center">
          <div className="animate-float-slow mx-auto mb-2.5 inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-rose-500 via-amber-400 to-violet-500 text-white shadow-lg shadow-rose-200/70 sm:mb-3 sm:h-16 sm:w-16">
            <Gift className="h-8 w-8 sm:h-9 sm:w-9" />
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            <span className="bg-gradient-to-r from-rose-500 via-orange-500 to-violet-600 bg-clip-text text-transparent">
              WISH APP
            </span>
          </h1>

          <div className="mt-2.5 flex justify-center">
            <Chip
              color="accent"
              variant="soft"
              className="border border-rose-200/80 bg-white/85 px-3 py-1 text-xs font-semibold text-rose-600 shadow-xs"
            >
              <Sparkles className="mr-1 inline h-3.5 w-3.5 text-amber-500" />
              Web-based Item Sharing Hub Application
            </Chip>
          </div>

          <p className="mx-auto mt-3 text-sm text-slate-600">
            Celebrate together with joyful gift exchanges, secret wishlists, and surprise Secret Santa draws!
          </p>

          {user && groups.length > 0 && (
            <div className="mt-4">
              <Button
                variant="primary"
                onPress={() =>
                  navigate(
                    groups[0].role === 'admin'
                      ? `/groups/${groups[0].groupId}/admin`
                      : `/groups/${groups[0].groupId}`,
                  )
                }
                className="rounded-full bg-gradient-to-r from-rose-500 to-amber-500 px-5 font-semibold text-white shadow-md"
              >
                <PartyPopper className="h-4 w-4" />
                Continue to Dashboard ({user.username})
              </Button>
            </div>
          )}
        </div>

        {/* Single Joyful HeroUI Card */}
        <Card className="mt-5 rounded-3xl border-2 border-white/90 bg-white/90 p-1.5 shadow-xl shadow-rose-100/60 backdrop-blur-md sm:mt-7 sm:p-2">
          {view === 'login' ? (
            <>
              <Card.Header className="flex flex-row items-center gap-3 pb-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm">
                  <LogIn className="h-5 w-5" />
                </div>
                <div>
                  <Card.Title className="text-xl font-bold text-slate-900">Login</Card.Title>
                  <Card.Description className="text-xs text-slate-500">
                    Welcome back! Jump right into your celebration.
                  </Card.Description>
                </div>
              </Card.Header>

              <Card.Content className="pt-2">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="login-username" className="text-xs font-semibold text-slate-700">
                      Username
                    </Label>
                    <Input
                      id="login-username"
                      type="text"
                      required
                      fullWidth
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      placeholder="your_username"
                      className="rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="login-password" className="text-xs font-semibold text-slate-700">
                      Password
                    </Label>
                    <Input
                      id="login-password"
                      type="password"
                      required
                      fullWidth
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="rounded-xl"
                    />
                  </div>

                  {loginError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                    >
                      {loginError}
                    </p>
                  )}

                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    size="lg"
                    isDisabled={loginLoading}
                    className="rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 font-bold text-white shadow-md shadow-violet-200 hover:opacity-95"
                  >
                    {loginLoading ? 'Signing in...' : 'Log In'}
                  </Button>
                </form>

                <Separator className="my-5" />

                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <p className="text-center text-xs font-semibold text-slate-500">
                      You have a Group?
                    </p>
                    <Button
                      type="button"
                      variant="primary"
                      fullWidth
                      size="lg"
                      onPress={() => {
                        setView('code');
                        setCodeError(null);
                        setValidatedGroup(null);
                      }}
                      className="rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 font-bold text-white shadow-md shadow-emerald-200 hover:opacity-95"
                    >
                      <KeyRound className="h-4 w-4" />
                      Verify Group Code
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-center text-xs font-semibold text-slate-500">
                      No Group Yet?
                    </p>
                    <Link
                      to="/create-group"
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 text-sm font-bold text-white shadow-md shadow-amber-200 transition hover:opacity-95"
                    >
                      <PlusCircle className="h-4 w-4" />
                      Create a Group
                    </Link>
                  </div>
                </div>
              </Card.Content>
            </>
          ) : (
            <>
              <Card.Header className="space-y-3 pb-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onPress={() => {
                    setView('login');
                    setValidatedGroup(null);
                    setCodeError(null);
                  }}
                  className="-ml-2 w-fit rounded-full text-xs font-semibold text-slate-600"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Login
                </Button>

                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <Card.Title className="text-xl font-bold text-slate-900">
                      Verify Group Code
                    </Card.Title>
                    <Card.Description className="text-xs text-slate-500">
                      Enter your secret group code to join the fun!
                    </Card.Description>
                  </div>
                </div>
              </Card.Header>

              <Card.Content className="pt-2">
                {!validatedGroup ? (
                  <form onSubmit={handleValidateCode} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="group-code-input" className="text-xs font-semibold text-slate-700">
                        Group Code
                      </Label>
                      <Input
                        id="group-code-input"
                        type="text"
                        required
                        fullWidth
                        value={groupCode}
                        onChange={(e) => setGroupCode(e.target.value.toUpperCase())}
                        placeholder="WISH-XXXXXX"
                        className="rounded-xl font-mono uppercase tracking-wider"
                      />
                    </div>

                    {codeError && (
                      <p
                        role="alert"
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                      >
                        {codeError}
                      </p>
                    )}

                    <Button
                      type="submit"
                      variant="primary"
                      fullWidth
                      size="lg"
                      isDisabled={codeLoading}
                      className="rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 font-bold text-white shadow-md shadow-emerald-200 hover:opacity-95"
                    >
                      {codeLoading ? 'Checking code...' : 'Verify Group Code'}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleCompleteCodeJoin} className="space-y-3.5">
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs text-emerald-900">
                      <p className="text-sm font-bold">{validatedGroup.name}</p>
                      <p className="mt-0.5 text-emerald-700">
                        {validatedGroup.celebrationName} &bull; ₱{validatedGroup.priceMinPhp.toLocaleString()}–₱{validatedGroup.priceMaxPhp.toLocaleString()} PHP
                      </p>
                    </div>

                    {!user && (
                      <>
                        <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => setJoinMode('register')}
                            className={`flex-1 rounded-lg py-1.5 transition ${joinMode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                          >
                            Create Account
                          </button>
                          <button
                            type="button"
                            onClick={() => setJoinMode('login')}
                            className={`flex-1 rounded-lg py-1.5 transition ${joinMode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                          >
                            Existing Account
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="join-username" className="text-xs font-semibold text-slate-700">
                            Username
                          </Label>
                          <Input
                            id="join-username"
                            type="text"
                            required
                            fullWidth
                            value={joinUsername}
                            onChange={(e) => setJoinUsername(e.target.value)}
                            placeholder="Choose a fun username"
                            className="rounded-xl"
                          />
                        </div>

                        {joinMode === 'register' && (
                          <div className="space-y-1.5">
                            <Label htmlFor="join-codename" className="text-xs font-semibold text-slate-700">
                              Code Name (For Anonymous Exchange Gifts)
                            </Label>
                            <Input
                              id="join-codename"
                              type="text"
                              required
                              minLength={2}
                              fullWidth
                              value={joinCodeName}
                              onChange={(e) => setJoinCodeName(e.target.value)}
                              placeholder="e.g., FrostyPenguin, SecretElf"
                              className="rounded-xl"
                            />
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <Label htmlFor="join-password" className="text-xs font-semibold text-slate-700">
                            Password
                          </Label>
                          <Input
                            id="join-password"
                            type="password"
                            required
                            minLength={6}
                            fullWidth
                            value={joinPassword}
                            onChange={(e) => setJoinPassword(e.target.value)}
                            placeholder="At least 6 characters"
                            className="rounded-xl"
                          />
                        </div>
                      </>
                    )}

                    {joinError && (
                      <p
                        role="alert"
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                      >
                        {joinError}
                      </p>
                    )}

                    <div className="flex flex-col-reverse gap-2 sm:flex-row">
                      <Button
                        type="button"
                        variant="secondary"
                        onPress={() => setValidatedGroup(null)}
                        className="w-full rounded-2xl font-semibold sm:w-auto"
                      >
                        Back
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        fullWidth
                        isDisabled={joinLoading}
                        className="rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 font-bold text-white shadow-md shadow-emerald-200"
                      >
                        {joinLoading ? 'Joining...' : 'Join & Open Dashboard'}
                      </Button>
                    </div>
                  </form>
                )}
              </Card.Content>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
