import { useState } from 'react';
import { Button, Input, Label } from '@heroui/react';
import { ImagePlus, Pencil, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import type { VenuePhoto } from '../types';

interface VenuePhotoManagerProps {
  groupId: string;
  photos: VenuePhoto[];
  maxPhotos: number;
  onPhotosChange: (photos: VenuePhoto[]) => void;
}

export function VenuePhotoManager({
  groupId,
  photos,
  maxPhotos,
  onPhotosChange,
}: VenuePhotoManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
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
        setError(null);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setEditingId(null);
    setImageDataUrl(null);
    setCaption('');
    setError(null);
  };

  const startEdit = (photo: VenuePhoto) => {
    setEditingId(photo.id);
    setImageDataUrl(photo.imageDataUrl);
    setCaption(photo.caption);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!imageDataUrl) {
      setError('Please choose a photo of the event venue.');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const res = await api.updateVenuePhoto(groupId, editingId, { imageDataUrl, caption });
        onPhotosChange(photos.map((p) => (p.id === editingId ? res.photo : p)));
        resetForm();
      } else {
        const res = await api.addVenuePhoto(groupId, { imageDataUrl, caption });
        onPhotosChange([...photos, res.photo]);
        resetForm();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save venue photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (photoId: string) => {
    setError(null);
    try {
      await api.deleteVenuePhoto(groupId, photoId);
      onPhotosChange(photos.filter((p) => p.id !== photoId));
      if (editingId === photoId) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete venue photo.');
    }
  };

  const atLimit = photos.length >= maxPhotos && !editingId;

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl bg-amber-50/70 p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-slate-800">
            {editingId ? 'Edit Venue Photo' : `Add Event Venue Photo (${photos.length}/${maxPhotos})`}
          </p>
        </div>

        {atLimit ? (
          <p className="rounded-xl border border-amber-200 bg-white p-3 text-xs font-medium text-amber-800">
            Maximum of {maxPhotos} venue photos reached. Edit or delete an existing photo to add a new one.
          </p>
        ) : (
          <>
            {imageDataUrl ? (
              <div className="relative inline-block">
                <img
                  src={imageDataUrl}
                  alt="Venue preview"
                  className="h-28 w-44 rounded-xl border border-slate-200 object-cover shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => setImageDataUrl(null)}
                  aria-label="Remove venue photo preview"
                  className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white shadow-xs hover:bg-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <label
                htmlFor="venue-photo-input"
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-amber-300 bg-white/85 px-4 py-4 text-xs font-semibold text-slate-600 transition hover:border-violet-400 hover:bg-white"
              >
                <ImagePlus className="h-4 w-4 text-violet-600" />
                Upload Event Venue Picture
                <input
                  id="venue-photo-input"
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="hidden"
                />
              </label>
            )}

            <div className="space-y-1">
              <Label htmlFor="venue-photo-caption" className="text-xs font-semibold text-slate-700">
                Caption (Optional)
              </Label>
              <Input
                id="venue-photo-caption"
                type="text"
                fullWidth
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="e.g., Main Entrance, Function Hall, Parking Area"
                className="rounded-xl bg-white"
              />
            </div>

            {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              {editingId && (
                <Button
                  type="button"
                  variant="secondary"
                  onPress={resetForm}
                  className="w-full rounded-xl font-semibold sm:w-auto"
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                variant="primary"
                fullWidth
                isDisabled={saving}
                className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 font-bold text-white shadow-xs"
              >
                {saving ? 'Saving...' : editingId ? 'Save Photo Changes' : 'Add Venue Photo'}
              </Button>
            </div>
          </>
        )}
      </form>

      {photos.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
            >
              <img
                src={photo.imageDataUrl}
                alt={photo.caption || 'Event venue'}
                className="h-32 w-full object-cover"
              />
              <div className="flex items-center justify-between gap-2 p-2.5">
                <p className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">
                  {photo.caption || 'No caption'}
                </p>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    isIconOnly
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit venue photo ${photo.caption || photo.id}`}
                    onPress={() => startEdit(photo)}
                    className="rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-600"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    isIconOnly
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete venue photo ${photo.caption || photo.id}`}
                    onPress={() => handleDelete(photo.id)}
                    className="rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
