// Browser glue for keyless mode: localStorage (with an in-memory fallback)
// and the visitor's guest identity.

import { GUEST_KEY, memoryKV, type KV } from "./store.ts";
import { guestIdentity, isValidGuestId, newGuestId } from "../identity.ts";

let fallback: KV | null = null;

export function browserKV(): KV {
  try {
    const probe = "tafel:probe";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    // Private mode or blocked storage: boards last for this page only.
    fallback ??= memoryKV();
    return fallback;
  }
}

export interface Guest {
  id: string;
  name: string;
  color: string;
}

/** The visitor's guest identity: created once, then reused from localStorage. */
export function getGuest(kv: KV): Guest {
  let id = kv.getItem(GUEST_KEY);
  if (!isValidGuestId(id)) {
    id = newGuestId();
    try {
      kv.setItem(GUEST_KEY, id);
    } catch {
      // Keep the identity for this page only.
    }
  }
  return { id, ...guestIdentity(id) };
}
