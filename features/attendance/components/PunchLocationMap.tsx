"use client";

import React from "react";
import { MapPin } from "lucide-react";

interface PunchPin {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  occurredAt?: string;
  geofenceStatus?: string;
}

interface Props {
  pins: PunchPin[];
  heightClass?: string;
}

export const PunchLocationMap: React.FC<Props> = ({ pins, heightClass = "h-64" }) => {
  const validPins = pins.filter(
    (p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude)
  );
  const focus = validPins[0];
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  if (!focus) {
    return (
      <div className={`flex ${heightClass} items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 text-xs text-muted-foreground`}>
        No captured punch coordinates to display yet.
      </div>
    );
  }

  const embedUrl = apiKey
    ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(apiKey)}&q=${focus.latitude},${focus.longitude}&zoom=16`
    : `https://maps.google.com/maps?q=${focus.latitude},${focus.longitude}&z=15&output=embed`;

  return (
    <div className="space-y-2">
      <div className={`overflow-hidden rounded-lg border border-border ${heightClass}`}>
        <iframe
          title="Attendance Punch Location Map"
          src={embedUrl}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {validPins.slice(0, 6).map((pin) => (
          <a
            key={pin.id}
            href={`https://maps.google.com/?q=${pin.latitude},${pin.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded border border-border bg-muted/30 px-2 py-1 text-[11px] text-foreground hover:bg-muted"
          >
            <MapPin className="h-3 w-3 text-primary" />
            <span>{pin.label}</span>
            <span className="font-mono text-muted-foreground">
              ({pin.latitude.toFixed(4)}, {pin.longitude.toFixed(4)})
            </span>
          </a>
        ))}
      </div>
    </div>
  );
};
