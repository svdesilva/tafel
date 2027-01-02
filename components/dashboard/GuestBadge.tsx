"use client";

import { useEffect, useState } from "react";
import { browserKV, getGuest, type Guest } from "@/lib/local/browser";

/** Keyless mode: shows the visitor's guest identity where the account menu would be. */
export default function GuestBadge() {
  const [guest, setGuest] = useState<Guest | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGuest(getGuest(browserKV()));
  }, []);

  if (!guest) return <span className="h-8 w-8" aria-hidden="true" />;

  return (
    <span className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="guest-badge">
      <span className="hidden sm:inline">{guest.name}</span>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
        style={{ backgroundColor: guest.color }}
      >
        {guest.name[0]}
      </span>
    </span>
  );
}
