// Display identity (colour, guest names) shared by signed-in users and guests.
// Dependency-free so it can be unit-tested with `node --test`.

export const USER_COLORS = [
  "#E57373", "#F06292", "#BA68C8", "#7986CB",
  "#4FC3F7", "#4DB6AC", "#81C784", "#FFD54F",
  "#FF8A65", "#A1887F",
] as const;

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) {
    h = value.charCodeAt(i) + ((h << 5) - h);
    h |= 0;
  }
  return Math.abs(h);
}

/** Stable colour for a user or guest ID. */
export function colorFor(id: string): string {
  return USER_COLORS[hash(id) % USER_COLORS.length];
}

const ADJECTIVES = [
  "Curious", "Quiet", "Bright", "Nimble", "Patient", "Bold",
  "Gentle", "Sharp", "Sunny", "Steady", "Clever", "Brisk",
] as const;

const ANIMALS = [
  "Otter", "Heron", "Lynx", "Fox", "Owl", "Badger",
  "Finch", "Hare", "Seal", "Wren", "Ibex", "Koala",
] as const;

export const GUEST_COOKIE = "tafel_guest";
const GUEST_ID_PATTERN = /^guest_[A-Za-z0-9]{16}$/;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export function isValidGuestId(id: unknown): id is string {
  return typeof id === "string" && GUEST_ID_PATTERN.test(id);
}

/** A new random guest ID, e.g. `guest_a1B2c3D4e5F6g7H8`. Uses Web Crypto. */
export function newGuestId(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let out = "guest_";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

/** Deterministic, friendly display name and colour for a guest ID. */
export function guestIdentity(id: string): { name: string; color: string } {
  const h = hash(id);
  const adjective = ADJECTIVES[h % ADJECTIVES.length];
  const animal = ANIMALS[Math.floor(h / ADJECTIVES.length) % ANIMALS.length];
  return { name: `${adjective} ${animal} (guest)`, color: colorFor(id) };
}
