import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Chip, Input, Label, TextArea } from '@heroui/react';
import { Calendar, CheckCircle2, Images, Lock, Settings, Shuffle, Users } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { EventLocationInputs } from '../components/EventLocationFields';
import { InviteSharePanel } from '../components/InviteSharePanel';
import { VenuePhotoManager } from '../components/VenuePhotoManager';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  CELEBRATION_PRESETS,
  type CelebrationPreset,
  type GroupRecord,
  type MemberSummary,
  type VenuePhoto,
} from '../types';

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminDashboardPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const { loading: authLoading, user } = useAuth();

  const [group, setGroup] = useState<GroupRecord | null>(null);
  const [inviteUrl, setInviteUrl] = useState('');
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [venuePhotos, setVenuePhotos] = useState<VenuePhoto[]>([]);
  const [maxVenuePhotos, setMaxVenuePhotos] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Editable form fields
  const [name, setName] = useState('');
  const [celebrationType, setCelebrationType] = useState<CelebrationPreset>('Christmas');
  const [customCelebrationName, setCustomCelebrationName] = useState('');
  const [celebrationDate, setCelebrationDate] = useState('');
  const [drawDate, setDrawDate] = useState('');
  const [priceMinPhp, setPriceMinPhp] = useState('0');
  const [priceMaxPhp, setPriceMaxPhp] = useState('0');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [eventPlaceName, setEventPlaceName] = useState('');
  const [eventLocation, setEventLocation] = useState('');

  const loadGroup = useCallback(async () => {
    if (!groupId) return;
    try {
      const [res, photosRes] = await Promise.all([
        api.getGroupDetails(groupId),
        api.listVenuePhotos(groupId),
      ]);
      if (res.role !== 'admin') {
        navigate(`/groups/${groupId}`, { replace: true });
        return;
      }
      setGroup(res.group);
      setInviteUrl(res.inviteUrl);
      setMembers(res.members);
      setVenuePhotos(photosRes.photos);
      setMaxVenuePhotos(photosRes.maxPhotos);

      setName(res.group.name);
      setCelebrationType(res.group.celebrationType);
      setCustomCelebrationName(res.group.celebrationType === 'Custom' ? res.group.celebrationName : '');
      setCelebrationDate(res.group.celebrationDate);
      setDrawDate(toLocalDateTimeInput(res.group.drawDate));
      setPriceMinPhp(String(res.group.priceMinPhp));
      setPriceMaxPhp(String(res.group.priceMaxPhp));
      setWelcomeMessage(res.group.welcomeMessage);
      setEventPlaceName(res.group.eventPlaceName ?? '');
      setEventLocation(res.group.eventLocation ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load group.');
    } finally {
      setLoading(false);
    }
  }, [groupId, navigate]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/', { replace: true });
      return;
    }
    loadGroup();
  }, [authLoading, user, loadGroup, navigate]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId) return;
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      const res = await api.updateGroup(groupId, {
        name,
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
      setGroup(res.group);
      setSavedMsg('Group settings saved!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDraw = async () => {
    if (!groupId || !group) return;
    setError(null);
    try {
      const res = await api.updateGroup(groupId, {
        drawManuallyEnabled: !group.drawManuallyEnabled,
      });
      setGroup(res.group);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update draw status.');
    }
  };

  if (loading) {
    return (
      <AppShell currentGroupId={groupId} currentRole="admin">
        <p className="text-sm font-medium text-slate-500">Loading Admin Dashboard...</p>
      </AppShell>
    );
  }

  if (!group) {
    return (
      <AppShell currentGroupId={groupId} currentRole="admin">
        <p className="text-sm text-rose-600">{error || 'Group not found.'}</p>
      </AppShell>
    );
  }

  return (
    <AppShell currentGroupId={group.id} currentRole="admin">
      <div className="space-y-6">
        {/* Header Banner */}
        <Card className="rounded-3xl border-2 border-white bg-white/95 p-4 shadow-md shadow-rose-100/50 sm:p-5">
          <Card.Content className="p-0">
            <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip color="accent" variant="soft" className="bg-rose-100 text-xs font-bold text-rose-700">
                    {group.celebrationName}
                  </Chip>
                  <Chip
                    variant="soft"
                    className={
                      group.isAnonymous
                        ? 'bg-violet-100 text-xs font-bold text-violet-700'
                        : 'bg-emerald-100 text-xs font-bold text-emerald-700'
                    }
                  >
                    {group.isAnonymous ? 'Anonymous (Code Names)' : 'Regular (Usernames)'}
                  </Chip>
                </div>
                <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{group.name}</h1>
                <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <Calendar className="h-4 w-4 text-amber-500" />
                  <span>
                    Celebration: <strong>{group.celebrationDate}</strong>
                  </span>
                  <span>&bull;</span>
                  <span>
                    Budget:{' '}
                    <strong className="text-violet-700">
                      ₱{group.priceMinPhp.toLocaleString()} – ₱{group.priceMaxPhp.toLocaleString()} PHP
                    </strong>
                  </span>
                </p>
              </div>

              <div className="flex w-full flex-col items-stretch gap-1.5 sm:w-auto sm:items-end">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onPress={handleToggleDraw}
                  isDisabled={members.length < 2 && !group.drawManuallyEnabled}
                  className={`w-full rounded-2xl font-bold text-white shadow-md sm:w-auto ${
                    group.drawManuallyEnabled
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                      : 'bg-gradient-to-r from-violet-600 to-fuchsia-600'
                  }`}
                >
                  <Shuffle className="h-4 w-4" />
                  {group.drawManuallyEnabled ? 'Draw Enabled (Click to Lock)' : 'Enable Draw Now'}
                </Button>
                <p className="text-center text-xs text-slate-500 sm:text-right">
                  {members.length < 2
                    ? 'Need at least 2 participants to enable draw.'
                    : group.drawLocked
                      ? 'Draw is live (participant list locked).'
                      : `Auto-unlocks on ${new Date(group.drawDate).toLocaleString()}`}
                </p>
              </div>
            </div>
          </Card.Content>
        </Card>

        {error && (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left: Invites & Participants */}
          <div className="space-y-6">
            <Card className="rounded-3xl border-2 border-white bg-white/95 p-2 shadow-md shadow-amber-100/50 sm:p-3">
              <Card.Header>
                <Card.Title className="text-lg font-bold text-slate-900">Invite Participants</Card.Title>
                <Card.Description className="text-xs text-slate-500">
                  Share via Group Code, Invitation Link, Messenger, or Email.
                </Card.Description>
              </Card.Header>
              <Card.Content>
                <InviteSharePanel
                  groupId={group.id}
                  groupName={group.name}
                  celebrationName={group.celebrationName}
                  priceMinPhp={group.priceMinPhp}
                  priceMaxPhp={group.priceMaxPhp}
                  welcomeMessage={group.welcomeMessage}
                  groupCode={group.groupCode}
                  inviteUrl={inviteUrl}
                />
              </Card.Content>
            </Card>

            <Card className="rounded-3xl border-2 border-white bg-white/95 p-2 shadow-md shadow-violet-100/50 sm:p-3">
              <Card.Header className="flex flex-wrap items-center justify-between gap-2">
                <Card.Title className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Users className="h-5 w-5 text-violet-600" />
                  Participants ({members.length})
                </Card.Title>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Lock className="h-3.5 w-3.5" />
                  Pairings stay secret
                </span>
              </Card.Header>
              <Card.Content className="divide-y divide-slate-100">
                {members.map((m) => (
                  <div key={m.uid} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="break-words font-semibold text-slate-900">{m.username}</span>
                        {m.role === 'admin' && (
                          <Chip size="sm" variant="soft" className="bg-amber-100 text-xs font-bold text-amber-800">
                            Admin
                          </Chip>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">{m.wishlistCount} wishlist item(s)</p>
                    </div>
                    <Chip
                      size="sm"
                      color={m.hasDrawn ? 'success' : 'default'}
                      variant="soft"
                      className="shrink-0 text-xs font-semibold"
                    >
                      {m.hasDrawn && <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />}
                      {m.hasDrawn ? 'Drawn' : 'Waiting'}
                    </Chip>
                  </div>
                ))}
              </Card.Content>
            </Card>
          </div>

          {/* Right: Group Settings & Event Venue Photos */}
          <div className="space-y-6">
          <Card className="h-fit rounded-3xl border-2 border-white bg-white/95 p-2 shadow-md shadow-rose-100/50 sm:p-3">
            <Card.Header>
              <Card.Title className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Settings className="h-5 w-5 text-rose-500" />
                Group Settings
              </Card.Title>
            </Card.Header>

            <Card.Content>
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Group Name</Label>
                  <Input
                    type="text"
                    required
                    fullWidth
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="rounded-xl"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700">Celebration</Label>
                    <select
                      value={celebrationType}
                      onChange={(e) => setCelebrationType(e.target.value as CelebrationPreset)}
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-violet-500 focus:outline-none"
                    >
                      {CELEBRATION_PRESETS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  {celebrationType === 'Custom' && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-700">
                        Custom Celebration Name
                      </Label>
                      <Input
                        type="text"
                        required
                        fullWidth
                        value={customCelebrationName}
                        onChange={(e) => setCustomCelebrationName(e.target.value)}
                        className="rounded-xl"
                      />
                    </div>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700">Celebration Date</Label>
                    <Input
                      type="date"
                      required
                      fullWidth
                      value={celebrationDate}
                      onChange={(e) => setCelebrationDate(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700">Draw Date</Label>
                    <Input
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
                    <Label className="text-xs font-semibold text-slate-700">Min Price (PHP ₱)</Label>
                    <Input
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
                    <Label className="text-xs font-semibold text-slate-700">Max Price (PHP ₱)</Label>
                    <Input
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
                  <Label className="text-xs font-semibold text-slate-700">
                    Simple Message for the Group
                  </Label>
                  <TextArea
                    rows={3}
                    fullWidth
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                    className="rounded-xl"
                  />
                </div>

                {savedMsg && <p className="text-xs font-semibold text-emerald-700">{savedMsg}</p>}

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  size="lg"
                  isDisabled={saving}
                  className="rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 font-bold text-white shadow-md"
                >
                  {saving ? 'Saving...' : 'Save Group Settings'}
                </Button>
              </form>
            </Card.Content>
          </Card>

          <Card className="h-fit rounded-3xl border-2 border-white bg-white/95 p-2 shadow-md shadow-amber-100/50 sm:p-3">
            <Card.Header>
              <Card.Title className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Images className="h-5 w-5 text-violet-600" />
                Event Venue Photos
              </Card.Title>
              <Card.Description className="text-xs text-slate-500">
                Upload pictures of the event venue — participants will see them in a swipeable gallery.
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <VenuePhotoManager
                groupId={group.id}
                photos={venuePhotos}
                maxPhotos={maxVenuePhotos}
                onPhotosChange={setVenuePhotos}
              />
            </Card.Content>
          </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
