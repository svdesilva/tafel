"use client";

import { useEffect } from "react";
import { useSelf, useUpdateMyPresence } from "@/liveblocks.config";
import { getUserColor } from "@/lib/colors";

/**
 * `RoomProvider` seeds every connection with the same placeholder presence
 * ("Anonymous", one blue). Once the auth endpoint has resolved who we are,
 * publish a stable per-user colour and display name so cursors and avatars
 * are distinguishable for everyone else in the room.
 */
export function usePresenceIdentity() {
  const self = useSelf();
  const updatePresence = useUpdateMyPresence();

  const id = self.id;
  const name = self.info?.name ?? "Anonymous";

  useEffect(() => {
    updatePresence({ name, color: getUserColor(id) });
  }, [id, name, updatePresence]);
}
