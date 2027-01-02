export interface Participant {
  /** Stable key for rendering: "self" or the Liveblocks connection id. */
  key: string;
  name: string;
  avatar?: string;
  color: string;
  isSelf: boolean;
}

export const MAX_SHOWN_PARTICIPANTS = 4;

/**
 * Puts the current user first, caps the list for the avatar stack and
 * reports how many participants were folded into the "+N" badge.
 */
export function summarizeParticipants(
  participants: Participant[],
  max = MAX_SHOWN_PARTICIPANTS
): { shown: Participant[]; overflow: number } {
  const ordered = [
    ...participants.filter((p) => p.isSelf),
    ...participants.filter((p) => !p.isSelf),
  ];
  const shown = ordered.slice(0, max);
  return { shown, overflow: Math.max(0, ordered.length - max) };
}

/** First grapheme-ish character of a name for the avatar fallback. */
export function participantInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed[0].toUpperCase() : "?";
}
