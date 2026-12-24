// ---------------------------------------------------------------------
// Small OpenStreetMap view with a marker on one point.
// Uses OpenStreetMap's embed page, so no map library or API key is needed.
// ---------------------------------------------------------------------
import { mapLink } from "@/lib/format";

interface LocationMapProps {
  // What is at this point, e.g. "FLX-101" or "Ava Thompson".
  label: string;
  latitude: number;
  longitude: number;
}

// How far the map shows around the point (in degrees, about 1 km).
const ZOOM_AREA = 0.01;

export function LocationMap({ label, latitude, longitude }: LocationMapProps) {
  // The box of map to show: [left, bottom, right, top].
  const left = longitude - ZOOM_AREA;
  const bottom = latitude - ZOOM_AREA;
  const right = longitude + ZOOM_AREA;
  const top = latitude + ZOOM_AREA;

  const embedUrl =
    "https://www.openstreetmap.org/export/embed.html" +
    `?bbox=${left},${bottom},${right},${top}` +
    `&layer=mapnik&marker=${latitude},${longitude}`;

  return (
    <div className="flex flex-col gap-2">
      <iframe
        title={`Map showing ${label}`}
        src={embedUrl}
        className="h-72 w-full rounded-2xl border"
        loading="lazy"
        // Security fix P-6 (docs/security-review.md): don't tell
        // OpenStreetMap which admin page (and record) the map is on.
        // (A sandbox was tried too, but it stops the map tiles loading.)
        referrerPolicy="no-referrer"
      />
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </span>
        <a
          href={mapLink(latitude, longitude)}
          target="_blank"
          rel="noreferrer"
          className="text-primary hover:underline"
        >
          Open larger map
        </a>
      </div>
    </div>
  );
}
