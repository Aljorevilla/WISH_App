import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, Card, Chip, Input, Label } from '@heroui/react';
import { CheckCircle2, ExternalLink, Eye, Gift, ImagePlus, Lock, PartyPopper, Pencil, Plus, Shuffle, Sparkles, Trash2, User, X } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { EventLocationDisplay } from '../components/EventLocationFields';
import { VenuePhotoGallery } from '../components/VenuePhotoGallery';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { DrawStatusResponse, GroupRecord, VenuePhoto, WishlistItem } from '../types';

const MAX_WISHLISTS = 5;

export function ParticipantDashboardPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const { user, loading: authLoading, refreshProfile } = useAuth();

  const [group, setGroup] = useState<GroupRecord | null>(null);
  const [role, setRole] = useState<'admin' | 'participant'>('participant');
  const [myCodeName, setMyCodeName] = useState('');
  const [venuePhotos, setVenuePhotos] = useState<VenuePhoto[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [drawStatus, setDrawStatus] = useState<DrawStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Code Name edit modal (allowed only before Secret Santa draw starts)
  const [editingCodeName, setEditingCodeName] = useState(false);
  const [codeNameInput, setCodeNameInput] = useState('');
  const [savingCodeName, setSavingCodeName] = useState(false);
  const [codeNameError, setCodeNameError] = useState<string | null>(null);

  // Wishlist added confirmation popup
  const [wishlistAddedNotice, setWishlistAddedNotice] = useState<{
    title: string;
    count: number;
    remaining: number;
  } | null>(null);

  // Add / Edit wishlist form
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [addingItem, setAddingItem] = useState(false);

  const startEditingItem = (item: WishlistItem) => {
    setEditingItemId(item.id);
    setTitle(item.title);
    setNotes(item.notes);
    setProductUrl(item.productUrl ?? '');
    setImageDataUrl(item.imageDataUrl ?? null);
    setError(null);
  };

  const cancelEditing = () => {
    setEditingItemId(null);
    setTitle('');
    setNotes('');
    setProductUrl('');
    setImageDataUrl(null);
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (PNG, JPG, WebP, etc.).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        setImageDataUrl(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Draw action
  const [drawing, setDrawing] = useState(false);

  // Wishlist item details modal (used for both My Wishlist and Drawn Recipient's Wishlist)
  const [viewingItem, setViewingItem] = useState<{ item: WishlistItem; ownerLabel: string } | null>(null);

  useEffect(() => {
    if (!viewingItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewingItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewingItem]);

  const loadData = useCallback(async () => {
    if (!groupId) return;
    try {
      const [groupRes, wishRes, drawRes, photosRes] = await Promise.all([
        api.getGroupDetails(groupId),
        api.listMyWishlist(groupId),
        api.getDrawStatus(groupId),
        api.listVenuePhotos(groupId),
      ]);
      setGroup(groupRes.group);
      setRole(groupRes.role);
      setMyCodeName(groupRes.myCodeName || user?.codeName || user?.username || '');
      setWishlist(wishRes.items);
      setDrawStatus(drawRes);
      setVenuePhotos(photosRes.photos);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [groupId, user?.codeName, user?.username]);

  const handleSaveCodeName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId) return;
    setCodeNameError(null);
    setSavingCodeName(true);
    try {
      const res = await api.updateMyCodeName(groupId, codeNameInput);
      setMyCodeName(res.codeName);
      await refreshProfile();
      setEditingCodeName(false);
    } catch (err) {
      setCodeNameError(err instanceof Error ? err.message : 'Could not update Code Name.');
    } finally {
      setSavingCodeName(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      setError('You must be logged in.');
      return;
    }
    loadData();
  }, [authLoading, user, loadData]);

  const handleAddWishlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId) return;
    setError(null);
    setAddingItem(true);
    try {
      if (editingItemId) {
        const res = await api.updateWishlistItem(groupId, editingItemId, {
          title,
          notes,
          productUrl: productUrl || null,
          imageDataUrl,
        });
        setWishlist((prev) => prev.map((it) => (it.id === editingItemId ? res.item : it)));
        cancelEditing();
      } else {
        const res = await api.addWishlistItem(groupId, {
          title,
          notes,
          productUrl: productUrl || null,
          imageDataUrl,
        });
        setWishlist((prev) => [res.item, ...prev]);
        setWishlistAddedNotice({
          title: res.item.title,
          count: res.count,
          remaining: res.remaining,
        });
        setTitle('');
        setNotes('');
        setProductUrl('');
        setImageDataUrl(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save wishlist item.');
    } finally {
      setAddingItem(false);
    }
  };

  const handleDeleteWishlist = async (itemId: string) => {
    if (!groupId) return;
    setError(null);
    try {
      await api.deleteWishlistItem(groupId, itemId);
      setWishlist((prev) => prev.filter((item) => item.id !== itemId));
      if (editingItemId === itemId) {
        cancelEditing();
      }
      if (viewingItem?.item.id === itemId) {
        setViewingItem(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete item.');
    }
  };

  const handleDraw = async () => {
    if (!groupId) return;
    setError(null);
    setDrawing(true);
    try {
      const res = await api.performDraw(groupId);
      setDrawStatus((prev) =>
        prev
          ? { ...prev, hasDrawn: true, drawLocked: true, assignment: res.assignment }
          : null,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete draw.');
    } finally {
      setDrawing(false);
    }
  };

  if (loading) {
    return (
      <AppShell currentGroupId={groupId} currentRole={role}>
        <p className="text-sm font-medium text-slate-500">Loading your dashboard...</p>
      </AppShell>
    );
  }

  if (!group) {
    return (
      <AppShell currentGroupId={groupId} currentRole={role}>
        <p className="text-sm text-rose-600">{error || 'Group not found.'}</p>
      </AppShell>
    );
  }

  return (
    <AppShell currentGroupId={group.id} currentRole={role}>
      <div className="space-y-6">
        {/* Group Header */}
        <Card className="rounded-3xl border-2 border-white bg-white/95 p-4 shadow-md shadow-rose-100/50 sm:p-5">
          <Card.Content className="p-0">
            <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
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
                <h1 className="mt-1.5 break-words text-2xl font-bold text-slate-900 sm:text-3xl">{group.name}</h1>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
                  <span>
                    Celebration Date: <strong>{group.celebrationDate}</strong>
                  </span>
                  <span className="hidden sm:inline">&bull;</span>
                  <span>
                    Gift Budget:{' '}
                    <strong className="text-violet-700">
                      ₱{group.priceMinPhp.toLocaleString()} – ₱{group.priceMaxPhp.toLocaleString()} PHP
                    </strong>
                  </span>
                </p>
              </div>

              {user && (
                <div className="flex w-full items-center gap-3 rounded-2xl border border-violet-100 bg-violet-50/70 px-4 py-3 sm:w-auto">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-xs">
                    <User className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 text-left text-xs">
                    <p className="truncate text-slate-500">
                      Username: <strong className="text-sm text-slate-900">{user.username}</strong>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-slate-500">
                      <span className="truncate">
                        Code Name:{' '}
                        <strong className="text-sm text-violet-700">
                          {myCodeName || user.codeName || user.username}
                        </strong>
                      </span>
                      {!drawStatus?.drawLocked && !drawStatus?.hasDrawn ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCodeNameInput(myCodeName || user.codeName || user.username);
                            setCodeNameError(null);
                            setEditingCodeName(true);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-violet-700 shadow-xs ring-1 ring-violet-200 hover:bg-violet-50"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                          <Lock className="h-2.5 w-2.5" />
                          Locked
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              )}
            </div>
            <EventLocationDisplay
              eventPlaceName={group.eventPlaceName}
              eventLocation={group.eventLocation}
            />
            <VenuePhotoGallery photos={venuePhotos} />
          </Card.Content>
        </Card>

        {error && (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}

        {/* Top: Secret Santa Draw (Full Width so users see it first) */}
        <Card className="rounded-3xl border-2 border-white bg-white/95 p-3 shadow-md shadow-violet-100/50">
          <Card.Header>
            <Card.Title className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Shuffle className="h-5 w-5 text-violet-600" />
              Secret Santa Draw
            </Card.Title>
          </Card.Header>

          <Card.Content>
            {drawStatus?.hasDrawn && drawStatus.assignment ? (
              <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
                <div className="rounded-3xl bg-gradient-to-br from-rose-500 via-amber-400 to-violet-600 p-6 text-center text-white shadow-lg">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/25 px-3 py-1 text-xs font-bold backdrop-blur-xs">
                    <PartyPopper className="h-3.5 w-3.5" />
                    Your Gift Recipient
                  </div>
                  <p className="mt-3 font-display text-3xl font-bold tracking-tight">
                    {drawStatus.assignment.receiverDisplayName || drawStatus.assignment.receiverUsername}
                  </p>
                  <p className="mt-1 text-xs text-white/90">
                    {group.isAnonymous ? 'Secret Code Name • ' : ''}Shhh! Keep this pairing a secret until {group.celebrationDate}.
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {drawStatus.assignment.receiverDisplayName || drawStatus.assignment.receiverUsername}&apos;s Wishlist
                  </h3>
                  {drawStatus.assignment.wishlist.length === 0 ? (
                    <p className="mt-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                      They haven&apos;t added any wishlist items yet. Check back soon!
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2.5">
                      {drawStatus.assignment.wishlist.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-amber-100 bg-amber-50/50 p-3.5"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            {item.imageDataUrl && (
                              <img
                                src={item.imageDataUrl}
                                alt={item.title}
                                className="h-16 w-16 shrink-0 rounded-xl border border-amber-200 object-cover"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="break-words font-bold text-slate-900">{item.title}</p>
                              {item.notes && <p className="mt-0.5 line-clamp-2 break-words text-xs text-slate-600">{item.notes}</p>}
                              <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500">
                                {item.productUrl && (
                                  <a
                                    href={item.productUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-medium text-rose-600 hover:underline"
                                  >
                                    Store link <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            aria-label={`View ${item.title}`}
                            onPress={() =>
                              setViewingItem({
                                item,
                                ownerLabel: `${drawStatus.assignment!.receiverDisplayName || drawStatus.assignment!.receiverUsername}'s Wishlist`,
                              })
                            }
                            className="shrink-0 rounded-xl bg-white font-semibold text-violet-700 ring-1 ring-violet-200 hover:bg-violet-50"
                          >
                            <Eye className="h-4 w-4" />
                            <span>View</span>
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : drawStatus?.canDraw ? (
              <div className="rounded-3xl border border-rose-100 bg-gradient-to-br from-rose-50 via-amber-50 to-violet-50 p-6 text-center">
                <Sparkles className="animate-float-slow mx-auto h-10 w-10 text-rose-500" />
                <h3 className="mt-3 text-xl font-bold text-slate-900">The Draw is Open!</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Click the button below to draw your Secret Santa recipient and unlock their wishlist!
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onPress={handleDraw}
                  isDisabled={drawing}
                  className="mt-5 w-full rounded-2xl bg-gradient-to-r from-rose-500 via-amber-500 to-violet-600 px-6 font-bold text-white shadow-lg sm:w-auto"
                >
                  <Shuffle className="h-4 w-4" />
                  {drawing ? 'Drawing...' : 'Draw My Recipient'}
                </Button>
              </div>
            ) : (
              <div className="rounded-3xl border border-slate-200 bg-slate-50/80 p-5 text-center">
                <Lock className="mx-auto h-8 w-8 text-slate-400" />
                <h3 className="mt-2 text-base font-bold text-slate-900">Draw Not Open Yet</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Drawing will automatically unlock on{' '}
                  <strong>{new Date(group.drawDate).toLocaleString()}</strong> (or when the Admin enables it).
                </p>
                {drawStatus && drawStatus.participantCount < 2 && (
                  <p className="mt-2 text-xs font-semibold text-amber-700">
                    Waiting for more participants to join ({drawStatus.participantCount}/2 minimum).
                  </p>
                )}
              </div>
            )}
          </Card.Content>
        </Card>

        {/* Bottom: 2-Column Grid — Add to Wishlist | My Wishlist */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left: Add to Wishlist Card */}
          <Card className="h-fit rounded-3xl border-2 border-white bg-white/95 p-3 shadow-md shadow-amber-100/50">
            <Card.Header>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Card.Title className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  {editingItemId ? (
                    <Pencil className="h-5 w-5 text-amber-500" />
                  ) : (
                    <Plus className="h-5 w-5 text-violet-600" />
                  )}
                  {editingItemId ? 'Edit Wishlist Item' : 'Add to Wishlist'}
                </Card.Title>
                <Chip
                  size="sm"
                  variant="soft"
                  className={
                    wishlist.length >= MAX_WISHLISTS
                      ? 'bg-rose-100 text-xs font-bold text-rose-700'
                      : 'bg-violet-100 text-xs font-bold text-violet-700'
                  }
                >
                  {wishlist.length} / {MAX_WISHLISTS} wishlists
                </Chip>
              </div>
              <Card.Description className="text-xs text-slate-500">
                {editingItemId
                  ? 'Update your gift idea, link, image, or notes below.'
                  : `You can add more wishlists (up to ${MAX_WISHLISTS} items) within ₱${group.priceMinPhp.toLocaleString()}–₱${group.priceMaxPhp.toLocaleString()} PHP so your Secret Santa has plenty of gift ideas!`}
              </Card.Description>
            </Card.Header>

            <Card.Content>
              {wishlist.length >= MAX_WISHLISTS && !editingItemId ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-5 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-rose-500" />
                  <p className="mt-2 text-sm font-bold text-rose-900">
                    Maximum of {MAX_WISHLISTS} Wishlists Reached
                  </p>
                  <p className="mt-1 text-xs text-rose-700">
                    You can only have up to {MAX_WISHLISTS} wishlists. To add a new one, edit or delete an existing item in <strong>My Wishlist</strong>.
                  </p>
                </div>
              ) : (
              <form onSubmit={handleAddWishlist} className="space-y-3 rounded-2xl bg-amber-50/70 p-4">
                <div className="space-y-1">
                  <Label htmlFor="wish-title" className="text-xs font-semibold text-slate-700">
                    Gift Idea / Item Name
                  </Label>
                  <Input
                    id="wish-title"
                    type="text"
                    required
                    fullWidth
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Insulated Tumbler (Black)"
                    className="rounded-xl bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="wish-url" className="text-xs font-semibold text-slate-700">
                    Store Link (Optional)
                  </Label>
                  <Input
                    id="wish-url"
                    type="url"
                    fullWidth
                    value={productUrl}
                    onChange={(e) => setProductUrl(e.target.value)}
                    placeholder="https://..."
                    className="rounded-xl bg-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wish-image" className="text-xs font-semibold text-slate-700">
                    Gift Reference Image (Optional)
                  </Label>
                  {imageDataUrl ? (
                    <div className="relative inline-block">
                      <img
                        src={imageDataUrl}
                        alt="Gift reference preview"
                        className="h-24 w-24 rounded-xl border border-slate-200 object-cover shadow-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setImageDataUrl(null)}
                        aria-label="Remove image"
                        className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white shadow-xs hover:bg-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label
                      htmlFor="wish-image"
                      className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-amber-300 bg-white/80 px-4 py-3 text-xs font-semibold text-slate-600 transition hover:border-violet-400 hover:bg-white"
                    >
                      <ImagePlus className="h-4 w-4 text-violet-600" />
                      Import Image for Gift Reference
                      <input
                        id="wish-image"
                        type="file"
                        accept="image/*"
                        onChange={handleImagePick}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="wish-notes" className="text-xs font-semibold text-slate-700">
                    Notes (Size, color, brand, etc.)
                  </Label>
                  <Input
                    id="wish-notes"
                    type="text"
                    fullWidth
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional details..."
                    className="rounded-xl bg-white"
                  />
                </div>

                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  {editingItemId && (
                    <Button
                      type="button"
                      variant="secondary"
                      onPress={cancelEditing}
                      className="w-full rounded-2xl font-semibold sm:w-auto"
                    >
                      Cancel
                    </Button>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    isDisabled={addingItem}
                    className={`rounded-2xl font-bold text-white shadow-sm ${
                      editingItemId
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                        : 'bg-gradient-to-r from-violet-600 to-fuchsia-600'
                    }`}
                  >
                    {editingItemId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    {addingItem
                      ? 'Saving...'
                      : editingItemId
                        ? 'Save Changes'
                        : 'Add to Wishlist'}
                  </Button>
                </div>
              </form>
              )}
            </Card.Content>
          </Card>

          {/* Right: My Wishlist Card */}
          <Card className="h-fit rounded-3xl border-2 border-white bg-white/95 p-3 shadow-md shadow-rose-100/50">
            <Card.Header>
              <Card.Title className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Gift className="h-5 w-5 text-rose-500" />
                My Wishlist ({wishlist.length})
              </Card.Title>
              <Card.Description className="text-xs text-slate-500">
                Your saved gift ideas for this exchange.
              </Card.Description>
            </Card.Header>

            <Card.Content>
              <div className="space-y-2.5">
                {wishlist.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    Your wishlist is empty. Add your first wish in the Add to Wishlist form!
                  </p>
                ) : (
                  wishlist.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {item.imageDataUrl && (
                          <img
                            src={item.imageDataUrl}
                            alt={item.title}
                            className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="break-words font-bold text-slate-900">{item.title}</p>
                          {item.notes && <p className="mt-0.5 break-words text-xs text-slate-600">{item.notes}</p>}
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            {item.productUrl && (
                              <a
                                href={item.productUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-rose-600 hover:underline"
                              >
                                View link <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          isIconOnly
                          variant="ghost"
                          aria-label={`View ${item.title}`}
                          onPress={() => setViewingItem({ item, ownerLabel: 'My Wishlist' })}
                          className="rounded-xl text-slate-400 hover:bg-violet-50 hover:text-violet-600"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          isIconOnly
                          variant="ghost"
                          aria-label={`Edit ${item.title}`}
                          onPress={() => startEditingItem(item)}
                          className="rounded-xl text-slate-400 hover:bg-amber-50 hover:text-amber-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          isIconOnly
                          variant="ghost"
                          aria-label={`Delete ${item.title}`}
                          onPress={() => handleDeleteWishlist(item.id)}
                          className="rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card.Content>
          </Card>
        </div>
      </div>
      {/* Wishlist Item Details Modal */}
      {viewingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wishlist-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setViewingItem(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-white bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Chip variant="soft" className="bg-violet-100 text-xs font-bold text-violet-700">
                  {viewingItem.ownerLabel}
                </Chip>
                <h2
                  id="wishlist-modal-title"
                  className="mt-2 break-words text-xl font-bold text-slate-900"
                >
                  {viewingItem.item.title}
                </h2>
              </div>
              <Button
                type="button"
                isIconOnly
                variant="ghost"
                aria-label="Close modal"
                onPress={() => setViewingItem(null)}
                className="shrink-0 rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            {viewingItem.item.imageDataUrl && (
              <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                <img
                  src={viewingItem.item.imageDataUrl}
                  alt={viewingItem.item.title}
                  className="max-h-72 w-full object-contain"
                />
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div className="rounded-2xl bg-amber-50/70 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Notes &amp; Details
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">
                  {viewingItem.item.notes || 'No additional notes provided.'}
                </p>
              </div>

              {viewingItem.item.productUrl && (
                <a
                  href={viewingItem.item.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95"
                >
                  Open Store Link <ExternalLink className="h-4 w-4" />
                </a>
              )}

              <Button
                type="button"
                variant="secondary"
                fullWidth
                onPress={() => setViewingItem(null)}
                className="rounded-2xl font-semibold"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Code Name Modal (Pre-Draw Only) */}
      {editingCodeName && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-codename-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setEditingCodeName(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border-2 border-white bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h2 id="edit-codename-title" className="text-xl font-bold text-slate-900">
                Edit Your Code Name
              </h2>
              <Button
                type="button"
                isIconOnly
                variant="ghost"
                aria-label="Close edit code name modal"
                onPress={() => setEditingCodeName(false)}
                className="rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Note:</strong> You can only change your Code Name <strong>before</strong> the Secret Santa draw starts. Once anyone draws, your Code Name will be locked for this exchange.
            </div>

            <form onSubmit={handleSaveCodeName} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-codename-input" className="text-xs font-semibold text-slate-700">
                  New Code Name
                </Label>
                <Input
                  id="edit-codename-input"
                  type="text"
                  required
                  minLength={2}
                  maxLength={30}
                  fullWidth
                  value={codeNameInput}
                  onChange={(e) => setCodeNameInput(e.target.value)}
                  placeholder="e.g., FrostyPenguin, SecretElf"
                  className="rounded-xl"
                />
              </div>

              {codeNameError && (
                <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {codeNameError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="secondary"
                  onPress={() => setEditingCodeName(false)}
                  className="w-full rounded-2xl font-semibold sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  isDisabled={savingCodeName}
                  className="rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 font-bold text-white shadow-sm"
                >
                  {savingCodeName ? 'Saving...' : 'Save Code Name'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Wishlist Added Confirmation Popup */}
      {wishlistAddedNotice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wishlist-added-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setWishlistAddedNotice(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border-2 border-white bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 id="wishlist-added-title" className="mt-3 text-xl font-bold text-slate-900">
              Wishlist Added!
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              <strong>&ldquo;{wishlistAddedNotice.title}&rdquo;</strong> has been saved to your wishlist.
            </p>
            <div className="mt-3 rounded-2xl bg-violet-50 p-3 text-xs font-semibold text-violet-800">
              {wishlistAddedNotice.remaining > 0 ? (
                <>
                  You now have <strong>{wishlistAddedNotice.count} of {MAX_WISHLISTS}</strong> wishlists.
                  You can add <strong>{wishlistAddedNotice.remaining} more</strong>!
                </>
              ) : (
                <>
                  You now have <strong>{MAX_WISHLISTS} of {MAX_WISHLISTS}</strong> wishlists — you&apos;ve reached the maximum limit!
                </>
              )}
            </div>
            <Button
              type="button"
              variant="primary"
              fullWidth
              onPress={() => setWishlistAddedNotice(null)}
              className="mt-4 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 font-bold text-white"
            >
              Got it!
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
