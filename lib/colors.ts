import { colorFor } from "./identity";

export function getUserColor(userId: string): string {
  return colorFor(userId);
}

export const STICKY_NOTE_COLORS = [
  "#fef08a", // yellow
  "#bbf7d0", // green
  "#bfdbfe", // blue
  "#fecaca", // red
  "#e9d5ff", // purple
  "#fed7aa", // orange
];
