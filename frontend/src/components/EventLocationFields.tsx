import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button, Input, Label } from '@heroui/react';
import { ExternalLink, LocateFixed, MapPin, MapPinned, Search, X } from 'lucide-react';

// Fix default Leaflet marker icon paths in Vite bundles
const pinIcon = L.divIcon({
  className: 'wish-map-pin',
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#f43f5e,#8b5cf6);border:3px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;">
    <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div>
  </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function parseCoords(value: string): [number, number] | null {
  const match = value.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }
  return [lat, lng];
}

function buildMapUrls(eventLocation: string) {
  const raw = eventLocation.trim();
  if (!raw) return null;

  const isDirectGoogleMapsUrl =
    /^https?:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(raw);

  return {
    openUrl: isDirectGoogleMapsUrl
      ? raw
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(raw)}`,
    embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(raw)}&z=15&output=embed`,
  };
}

interface SearchResult {
  display_name: string;
  lat: string;
  lon: string;
}

function InteractivePinMap({
  initialCoords,
  onPickCoords,
}: {
  initialCoords: [number, number] | null;
  onPickCoords: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Start with a neutral world view (no default place or pin) until the user picks a location
    const start: [number, number] = initialCoords ?? [20, 0];
    const map = L.map(containerRef.current).setView(start, initialCoords ? 15 : 2);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    if (initialCoords) {
      markerRef.current = L.marker(initialCoords, { icon: pinIcon }).addTo(map);
    }

    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        markerRef.current = L.marker([lat, lng], { icon: pinIcon }).addTo(map);
      }
      onPickCoords(lat, lng);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !initialCoords) return;
    mapRef.current.setView(initialCoords, 15);
    if (markerRef.current) {
      markerRef.current.setLatLng(initialCoords);
    } else {
      markerRef.current = L.marker(initialCoords, { icon: pinIcon }).addTo(mapRef.current);
    }
  }, [initialCoords]);

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-violet-700">
        Click anywhere on the map to drop your event pin:
      </p>
      <div
        ref={containerRef}
        className="h-56 w-full overflow-hidden rounded-xl border-2 border-violet-200 shadow-xs"
      />
    </div>
  );
}

interface EventLocationInputsProps {
  eventPlaceName: string;
  eventLocation: string;
  onPlaceNameChange: (val: string) => void;
  onLocationChange: (val: string) => void;
}

export function EventLocationInputs({
  eventPlaceName,
  eventLocation,
  onPlaceNameChange,
  onLocationChange,
}: EventLocationInputsProps) {
  const [showPinMap, setShowPinMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [geoError, setGeoError] = useState<string | null>(null);

  const parsedCoords = parseCoords(eventLocation);
  const urls = buildMapUrls(eventLocation);

  const handleSearchPlace = async () => {
    const q = eventLocation.trim();
    if (!q) return;
    setGeoError(null);
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`,
      );
      const data = (await res.json()) as SearchResult[];
      setSearchResults(data);
      if (data.length === 0) {
        setGeoError('No matching places found. Try a broader search or use "Pin on Map".');
      }
    } catch {
      setGeoError('Search unavailable right now. You can still paste a Google Maps link or use "Pin on Map".');
    } finally {
      setSearching(false);
    }
  };

  const handleUseCurrentLocation = () => {
    setGeoError(null);
    setSearchResults([]);
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
        onLocationChange(coords);
        setShowPinMap(true);
        setLocating(false);
      },
      (err) => {
        setGeoError(err.message || 'Could not access your current location.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
        <MapPin className="h-4 w-4 text-rose-500" />
        Event Venue &amp; Location (Optional)
      </div>

      {/* 1. Custom Event Place Name (NOT a map search) */}
      <div className="space-y-1.5">
        <Label htmlFor="event-place-name" className="text-xs font-semibold text-slate-700">
          Event Place Name (Custom Venue Name)
        </Label>
        <Input
          id="event-place-name"
          type="text"
          fullWidth
          value={eventPlaceName}
          onChange={(e) => onPlaceNameChange(e.target.value)}
          placeholder="e.g., Tita Maria's House, Office Pantry, Beach Resort"
          className="rounded-xl bg-white"
        />
      </div>

      {/* 2. Event Location: Google Maps Searchbar + Pin on Map + Use My Location */}
      <div className="space-y-2">
        <Label htmlFor="event-location" className="text-xs font-semibold text-slate-700">
          Event Location (Search Place, Paste Google Maps Link, or Pin)
        </Label>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Input
              id="event-location"
              type="text"
              fullWidth
              value={eventLocation}
              onChange={(e) => {
                onLocationChange(e.target.value);
                setSearchResults([]);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearchPlace();
                }
              }}
              placeholder="Search place or paste Maps link..."
              className="rounded-xl bg-white pr-8"
            />
            {eventLocation && (
              <button
                type="button"
                aria-label="Clear location"
                onClick={() => {
                  onLocationChange('');
                  setSearchResults([]);
                }}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button
            type="button"
            variant="secondary"
            isDisabled={searching || !eventLocation.trim()}
            onPress={handleSearchPlace}
            className="shrink-0 rounded-xl bg-white font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-100"
          >
            <Search className="h-4 w-4" />
            {searching ? '...' : 'Search'}
          </Button>
        </div>

        {/* Live Search Results Dropdown */}
        {searchResults.length > 0 && (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {searchResults.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  onLocationChange(`${Number(item.lat).toFixed(6)}, ${Number(item.lon).toFixed(6)}`);
                  setSearchResults([]);
                  setShowPinMap(true);
                }}
                className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-violet-50"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                <span>{item.display_name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Two Action Buttons: Pin on Map & Use My Location */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant={showPinMap ? 'primary' : 'secondary'}
            fullWidth
            onPress={() => setShowPinMap((v) => !v)}
            className={`rounded-xl font-semibold ${
              showPinMap
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                : 'bg-white text-violet-700 ring-1 ring-violet-200 hover:bg-violet-50'
            }`}
          >
            <MapPinned className="h-4 w-4" />
            {showPinMap ? 'Hide Map Pin' : 'Pin on Map'}
          </Button>

          <Button
            type="button"
            variant="secondary"
            fullWidth
            isDisabled={locating}
            onPress={handleUseCurrentLocation}
            className="rounded-xl bg-white font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50"
          >
            <LocateFixed className="h-4 w-4" />
            {locating ? 'Locating...' : 'Use My Location'}
          </Button>
        </div>

        {geoError && <p className="text-xs font-medium text-rose-600">{geoError}</p>}
      </div>

      {/* Interactive Pin Drop Map */}
      {showPinMap && (
        <InteractivePinMap
          initialCoords={parsedCoords}
          onPickCoords={(lat, lng) => {
            onLocationChange(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
          }}
        />
      )}

      {/* Google Maps Link Preview when Location is set */}
      {urls && !showPinMap && (
        <div className="space-y-2 pt-1">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <iframe
              title="Event Location Map Preview"
              src={urls.embedUrl}
              className="h-44 w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      )}

      {urls && (
        <a
          href={urls.openUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:underline"
        >
          Verify in Google Maps <ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}
    </div>
  );
}

function ReadOnlyPinMap({ coords }: { coords: [number, number] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, {
      center: coords,
      zoom: 15,
      scrollWheelZoom: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
    L.marker(coords, { icon: pinIcon }).addTo(map);

    // Ensure tiles render cleanly on mobile viewports after layout
    const timer = setTimeout(() => map.invalidateSize(), 200);

    return () => {
      clearTimeout(timer);
      map.remove();
    };
  }, [coords[0], coords[1]]);

  return (
    <div
      ref={containerRef}
      className="h-48 w-full overflow-hidden rounded-xl border border-amber-200/80 bg-slate-100"
    />
  );
}

interface EventLocationDisplayProps {
  eventPlaceName?: string;
  eventLocation?: string;
  compact?: boolean;
}

export function EventLocationDisplay({
  eventPlaceName,
  eventLocation,
  compact = false,
}: EventLocationDisplayProps) {
  if (!eventPlaceName?.trim() && !eventLocation?.trim()) return null;
  // Only build Google Maps embed/link when eventLocation is actually provided
  const urls = eventLocation?.trim() ? buildMapUrls(eventLocation) : null;
  const coords = eventLocation?.trim() ? parseCoords(eventLocation) : null;

  return (
    <div className="mt-4 rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3.5 sm:p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
            Event Venue &amp; Pinned Location
          </p>
          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm font-bold text-slate-900">
            <MapPin className="h-4 w-4 shrink-0 text-rose-500" />
            <span className="min-w-0 break-words">
              {eventPlaceName?.trim() || eventLocation?.trim()}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            This is the pinned location for the celebration event.
          </p>
        </div>

        {urls && (
          <a
            href={urls.openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-violet-700 shadow-xs ring-1 ring-violet-200 hover:bg-violet-50 sm:w-auto"
          >
            Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {urls && !compact && (
        <div className="mt-3">
          {coords ? (
            <ReadOnlyPinMap coords={coords} />
          ) : (
            <div className="overflow-hidden rounded-xl border border-amber-200/70 bg-white">
              <iframe
                title="Event Location Map"
                src={urls.embedUrl}
                className="h-48 w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
