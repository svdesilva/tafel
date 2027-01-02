import { Liveblocks } from "@liveblocks/node";

let client: Liveblocks | null = null;

/**
 * Lazily constructs the Liveblocks server client. Creating it at module load
 * made `next build` fail without LIVEBLOCKS_SECRET_KEY; now the key is only
 * needed at request time.
 */
export function getLiveblocks(): Liveblocks {
  if (!client) {
    const secret = process.env.LIVEBLOCKS_SECRET_KEY;
    if (!secret) {
      throw new Error("LIVEBLOCKS_SECRET_KEY is not set");
    }
    client = new Liveblocks({ secret });
  }
  return client;
}
