import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Chip, Input, InputOTP, Label, TextArea } from '@heroui/react';
import { ArrowLeft, CheckCircle2, LogIn, Mail, PartyPopper, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { CELEBRATION_PRESETS, type CelebrationPreset, type GroupRecord } from '../types';
import { InviteSharePanel } from '../components/InviteSharePanel';
import { EventLocationInputs } from '../components/EventLocationFields';

type Step = 'email' | 'otp' | 'account' | 'details' | 'invites';

export function CreateGroupPage() {
  const navigate = useNavigate();
  const { user, registerWithUsername, loginWithUsername, refreshProfile } = useAuth();

  const [step, setStep] = useState<Step>('email');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Step 1 & 2: Email OTP
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [verificationToken, setVerificationToken] = useState('');

  // Step 3: Account (if not logged in)
  const [accountMode, setAccountMode] = useState<'register' | 'login'>('register');
  const [username, setUsername] = useState('');
  const [codeName, setCodeName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Step 4: Group Details
  const [isAnonymous, setIsAnonymous] = useState<boolean>(true);
  const [groupName, setGroupName] = useState('');
  const [celebrationType, setCelebrationType] = useState<CelebrationPreset>('Christmas');
  const [customCelebrationName, setCustomCelebrationName] = useState('');
  const [celebrationDate, setCelebrationDate] = useState('');
  const [drawDate, setDrawDate] = useState('');
  const [priceMinPhp, setPriceMinPhp] = useState('300');
  const [priceMaxPhp, setPriceMaxPhp] = useState('500');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [eventPlaceName, setEventPlaceName] = useState('');
  const [eventLocation, setEventLocation] = useState('');

  // Step 5: Created group + Invites
  const [createdGroup, setCreatedGroup] = useState<GroupRecord | null>(null);
  const [inviteUrl, setInviteUrl] = useState('');

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.sendOtp(email);
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.verifyOtp(email, otpCode);
      setVerificationToken(res.verificationToken);
      setStep(user ? 'details' : 'account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAccountStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (accountMode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your password.');
      return;
    }
    setLoading(true);
    try {
      if (accountMode === 'register') {
        await registerWithUsername(username, codeName, password, email);
      } else {
        await loginWithUsername(username, password);
      }
      setStep('details');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.createGroup({
        verificationToken,
        isAnonymous,
        name: groupName,
        celebrationType,
        customCelebrationName: celebrationType === 'Custom' ? customCelebrationName : undefined,
        celebrationDate,
        drawDate: new Date(drawDate).toISOString(),
        priceMinPhp: Number(priceMinPhp),
        priceMaxPhp: Number(priceMaxPhp),
        welcomeMessage,
        eventPlaceName,
        eventLocation,
      });
      await refreshProfile();
      setCreatedGroup(res.group);
      setInviteUrl(res.inviteUrl);
      setStep('invites');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="wish-bg min-h-[100dvh] px-3 py-5 sm:px-4 sm:py-8">
      <div className="mx-auto max-w-2xl">
        <Link
          to="/"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs backdrop-blur-xs hover:bg-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Welcome
        </Link>

        <Card className="mt-3 rounded-3xl border-2 border-white/90 bg-white/95 p-2 shadow-xl shadow-amber-100/60 backdrop-blur-md sm:mt-4 sm:p-5">
          <Card.Header className="space-y-2 pb-2">
            <Chip
              color="warning"
              variant="soft"
              className="w-fit bg-amber-100 text-xs font-bold text-amber-800"
            >
              <Sparkles className="mr-1 inline h-3.5 w-3.5" />
              Admin / Facilitator Setup
            </Chip>
            <Card.Title className="text-xl font-bold text-slate-900 sm:text-3xl">
              Create an Exchange Gift Group
            </Card.Title>
          </Card.Header>

          <Card.Content className="pt-2">
            {error && (
              <div
                role="alert"
                className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            {/* Step 1: Admin Email */}
            {step === 'email' && (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <p className="text-sm text-slate-600">
                  First, verify your email so we know you&apos;re a real human. We&apos;ll send a quick 6-digit code!
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="admin-email" className="text-xs font-semibold text-slate-700">
                    Your Email Address
                  </Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      id="admin-email"
                      type="email"
                      required
                      fullWidth
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="rounded-xl pl-9"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  size="lg"
                  isDisabled={loading}
                  className="rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 font-bold text-white shadow-md shadow-amber-200"
                >
                  {loading ? 'Sending verification code...' : 'Send 6-Digit Verification Code'}
                </Button>
              </form>
            )}

            {/* Step 2: Verify OTP */}
            {step === 'otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                  We sent a 6-digit verification code to <strong>{email}</strong>.
                </div>
                <div className="space-y-2">
                  <Label htmlFor="otp-code" className="block text-center text-xs font-semibold text-slate-700">
                    6-Digit Verification Code
                  </Label>
                  <div className="flex w-full justify-center py-1">
                    <InputOTP
                      id="otp-code"
                      maxLength={6}
                      value={otpCode}
                      onChange={(val) => setOtpCode(val.replace(/\D/g, ''))}
                      className="mx-auto w-fit justify-center"
                    >
                      <InputOTP.Group className="gap-1.5 sm:gap-2">
                        <InputOTP.Slot index={0} className="h-11 w-9 rounded-xl border-2 border-slate-300 bg-white text-base font-bold sm:h-12 sm:w-12 sm:text-lg" />
                        <InputOTP.Slot index={1} className="h-11 w-9 rounded-xl border-2 border-slate-300 bg-white text-base font-bold sm:h-12 sm:w-12 sm:text-lg" />
                        <InputOTP.Slot index={2} className="h-11 w-9 rounded-xl border-2 border-slate-300 bg-white text-base font-bold sm:h-12 sm:w-12 sm:text-lg" />
                      </InputOTP.Group>
                      <InputOTP.Separator />
                      <InputOTP.Group className="gap-1.5 sm:gap-2">
                        <InputOTP.Slot index={3} className="h-11 w-9 rounded-xl border-2 border-slate-300 bg-white text-base font-bold sm:h-12 sm:w-12 sm:text-lg" />
                        <InputOTP.Slot index={4} className="h-11 w-9 rounded-xl border-2 border-slate-300 bg-white text-base font-bold sm:h-12 sm:w-12 sm:text-lg" />
                        <InputOTP.Slot index={5} className="h-11 w-9 rounded-xl border-2 border-slate-300 bg-white text-base font-bold sm:h-12 sm:w-12 sm:text-lg" />
                      </InputOTP.Group>
                    </InputOTP>
                  </div>
                </div>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="secondary"
                    onPress={() => setStep('email')}
                    className="w-full rounded-2xl font-semibold sm:w-auto"
                  >
                    Change Email
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    size="lg"
                    isDisabled={loading}
                    className="rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 font-bold text-white shadow-md"
                  >
                    {loading ? 'Verifying...' : 'Verify Code'}
                  </Button>
                </div>
              </form>
            )}

            {/* Step 3: Admin Account */}
            {step === 'account' && (
              <form onSubmit={handleAccountStep} className="space-y-4">
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                  Email verified! Choose whether to create a new account or sign in.
                </div>

                {/* Distinct Mode Switcher */}
                <div className="grid grid-cols-1 gap-1.5 rounded-2xl bg-slate-100 p-1.5 sm:grid-cols-2 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMode('register');
                      setError(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                      accountMode === 'register'
                        ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserPlus className="h-4 w-4" />
                    Create New Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMode('login');
                      setError(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                      accountMode === 'login'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LogIn className="h-4 w-4" />
                    Use Existing Account
                  </button>
                </div>

                {accountMode === 'register' ? (
                  <div className="space-y-4 rounded-2xl border border-violet-200 bg-violet-50/50 p-4">
                    <div>
                      <h3 className="text-sm font-bold text-violet-950">Create Your New Admin Account</h3>
                      <p className="text-xs text-violet-700">
                        New to WISH APP? Pick a username and password you&apos;ll use to log in later.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">Choose a Username</Label>
                      <Input
                        type="text"
                        required
                        fullWidth
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="e.g., santa_aldwin"
                        className="rounded-xl bg-white"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">
                        Code Name (Used in Anonymous Exchange Gifts)
                      </Label>
                      <Input
                        type="text"
                        required
                        minLength={2}
                        fullWidth
                        value={codeName}
                        onChange={(e) => setCodeName(e.target.value)}
                        placeholder="e.g., FrostyPenguin, SecretElf"
                        className="rounded-xl bg-white"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">Create a Password</Label>
                      <Input
                        type="password"
                        required
                        minLength={6}
                        fullWidth
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="rounded-xl bg-white"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">Confirm Password</Label>
                      <Input
                        type="password"
                        required
                        minLength={6}
                        fullWidth
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                        className="rounded-xl bg-white"
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      fullWidth
                      size="lg"
                      isDisabled={loading}
                      className="rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 font-bold text-white shadow-md"
                    >
                      <UserPlus className="h-4 w-4" />
                      {loading ? 'Creating Account...' : 'Create Account & Continue'}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                    <div>
                      <h3 className="text-sm font-bold text-emerald-950">Sign In to Your Existing Account</h3>
                      <p className="text-xs text-emerald-700">
                        Already have a WISH APP account? Log in to link this new group to your profile.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">Your Existing Username</Label>
                      <Input
                        type="text"
                        required
                        fullWidth
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Enter your existing username"
                        className="rounded-xl bg-white"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">Your Password</Label>
                      <Input
                        type="password"
                        required
                        fullWidth
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="rounded-xl bg-white"
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      fullWidth
                      size="lg"
                      isDisabled={loading}
                      className="rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 font-bold text-white shadow-md"
                    >
                      <LogIn className="h-4 w-4" />
                      {loading ? 'Signing In...' : 'Log In & Continue'}
                    </Button>
                  </div>
                )}
              </form>
            )}

            {/* Step 4: Group Details */}
            {step === 'details' && (
              <form onSubmit={handleCreateGroup} className="space-y-4">
                {/* First Question: Anonymous Exchange Gifts or Not */}
                <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                  <Label className="block text-sm font-bold text-slate-900">
                    Do you want Anonymous Exchange Gifts?
                  </Label>
                  <p className="text-xs text-slate-600">
                    Choose whether participants see each other&apos;s secret <strong>Code Name</strong> or their real <strong>Username</strong>.
                  </p>
                  <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setIsAnonymous(true)}
                      className={`rounded-xl border-2 p-3 text-left transition ${
                        isAnonymous
                          ? 'border-violet-600 bg-violet-50 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <p className="text-sm font-bold text-slate-900">Yes — Anonymous</p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Uses secret <strong>Code Names</strong> only!
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAnonymous(false)}
                      className={`rounded-xl border-2 p-3 text-left transition ${
                        !isAnonymous
                          ? 'border-emerald-600 bg-emerald-50 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <p className="text-sm font-bold text-slate-900">No — Regular</p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Shows participants&apos; real <strong>Usernames</strong>.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="group-name" className="text-xs font-semibold text-slate-700">
                    Group Name
                  </Label>
                  <Input
                    id="group-name"
                    type="text"
                    required
                    fullWidth
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="e.g., Family Christmas Exchange 2026"
                    className="rounded-xl"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="celebration-type" className="text-xs font-semibold text-slate-700">
                      Celebration
                    </Label>
                    <select
                      id="celebration-type"
                      value={celebrationType}
                      onChange={(e) => setCelebrationType(e.target.value as CelebrationPreset)}
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-violet-500 focus:outline-none"
                    >
                      {CELEBRATION_PRESETS.map((preset) => (
                        <option key={preset} value={preset}>
                          {preset}
                        </option>
                      ))}
                    </select>
                  </div>

                  {celebrationType === 'Custom' && (
                    <div className="space-y-1.5">
                      <Label htmlFor="custom-celebration" className="text-xs font-semibold text-slate-700">
                        Custom Celebration Name
                      </Label>
                      <Input
                        id="custom-celebration"
                        type="text"
                        required
                        fullWidth
                        value={customCelebrationName}
                        onChange={(e) => setCustomCelebrationName(e.target.value)}
                        placeholder="e.g., Office Year-End Party"
                        className="rounded-xl"
                      />
                    </div>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="celebration-date" className="text-xs font-semibold text-slate-700">
                      Celebration Date
                    </Label>
                    <Input
                      id="celebration-date"
                      type="date"
                      required
                      fullWidth
                      value={celebrationDate}
                      onChange={(e) => setCelebrationDate(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="draw-date" className="text-xs font-semibold text-slate-700">
                      Draw Date (Auto-unlocks drawing)
                    </Label>
                    <Input
                      id="draw-date"
                      type="datetime-local"
                      required
                      fullWidth
                      value={drawDate}
                      onChange={(e) => setDrawDate(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="price-min" className="text-xs font-semibold text-slate-700">
                      Minimum Gift Price (PHP ₱)
                    </Label>
                    <Input
                      id="price-min"
                      type="number"
                      min={0}
                      required
                      fullWidth
                      value={priceMinPhp}
                      onChange={(e) => setPriceMinPhp(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="price-max" className="text-xs font-semibold text-slate-700">
                      Maximum Gift Price (PHP ₱)
                    </Label>
                    <Input
                      id="price-max"
                      type="number"
                      min={0}
                      required
                      fullWidth
                      value={priceMaxPhp}
                      onChange={(e) => setPriceMaxPhp(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                </div>

                <EventLocationInputs
                  eventPlaceName={eventPlaceName}
                  eventLocation={eventLocation}
                  onPlaceNameChange={setEventPlaceName}
                  onLocationChange={setEventLocation}
                />

                <div className="space-y-1.5">
                  <Label htmlFor="welcome-message" className="text-xs font-semibold text-slate-700">
                    Simple Message for the Group
                  </Label>
                  <TextArea
                    id="welcome-message"
                    rows={3}
                    fullWidth
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                    placeholder="Included when you share via Invitation Link, Messenger, or Email..."
                    className="rounded-xl"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  size="lg"
                  isDisabled={loading}
                  className="rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 font-bold text-white shadow-md shadow-amber-200"
                >
                  <PartyPopper className="h-4 w-4" />
                  {loading ? 'Creating Group...' : 'Create Group & Get Invites'}
                </Button>
              </form>
            )}

            {/* Step 5: Invites */}
            {step === 'invites' && createdGroup && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <div>
                    <strong>{createdGroup.name}</strong> is ready to celebrate! Share your invitations below.
                  </div>
                </div>

                <InviteSharePanel
                  groupId={createdGroup.id}
                  groupName={createdGroup.name}
                  celebrationName={createdGroup.celebrationName}
                  priceMinPhp={createdGroup.priceMinPhp}
                  priceMaxPhp={createdGroup.priceMaxPhp}
                  welcomeMessage={createdGroup.welcomeMessage}
                  groupCode={createdGroup.groupCode}
                  inviteUrl={inviteUrl}
                />

                <Button
                  type="button"
                  variant="primary"
                  fullWidth
                  size="lg"
                  onPress={() => navigate(`/groups/${createdGroup.id}/admin`)}
                  className="rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 font-bold text-white shadow-md"
                >
                  Go to Admin Dashboard
                </Button>
              </div>
            )}
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}
