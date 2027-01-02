import { isKeyless, keylessResponse } from "@/lib/mode";
import { auth, currentUser } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { getLiveblocks } from "@/lib/liveblocks";
import { getBoard } from "@/lib/boards";
import { decideRoomAccess, isDemoEnabled } from "@/lib/access";
import { getUserColor } from "@/lib/colors";
import { resolveBoardRole, roomAccessForRole, type RoomAccess } from "@/lib/permissions";
import {
  GUEST_COOKIE,
  guestIdentity,
  isValidGuestId,
  newGuestId,
} from "@/lib/identity";

const GUEST_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export async function POST(request: Request) {
  if (isKeyless()) return keylessResponse();
  const body = await request.json().catch(() => null);
  const room: unknown = body?.room;
  const { userId } = await auth();

  const decision = decideRoomAccess({
    room,
    userId,
    demoEnabled: isDemoEnabled(process.env.DEMO_ENABLED),
  });
  if (decision.kind === "deny") {
    return new Response(decision.reason, { status: decision.status });
  }
  const roomId = room as string;

  if (!process.env.LIVEBLOCKS_SECRET_KEY) {
    return new Response("Liveblocks is not configured on this deployment", { status: 503 });
  }

  // Demo rooms are shared scratch space for everyone; boards grant access by
  // role (owner edits, any other signed-in user views, see lib/permissions.ts).
  let access: RoomAccess = "FULL_ACCESS";
  if (decision.kind === "board") {
    // Only rooms created through /api/boards can be joined. This stops a
    // signed-in user from minting arbitrary Liveblocks rooms.
    const board = await getBoard(roomId);
    if (!board) return new Response("Board not found", { status: 403 });

    const granted = roomAccessForRole(resolveBoardRole(board, userId));
    if (!granted) return new Response("Forbidden", { status: 403 });
    access = granted;
  }

  const liveblocks = getLiveblocks();

  if (userId) {
    const user = await currentUser();
    if (!user) return new Response("Unauthorized", { status: 401 });

    const session = liveblocks.prepareSession(userId, {
      userInfo: {
        name: user.firstName ?? user.username ?? "Anonymous",
        avatar: user.imageUrl ?? "",
        color: getUserColor(userId),
      },
    });
    // READ_ACCESS still allows presence, so viewers' cursors and avatars show up.
    session.allow(roomId, session[access]);
    const { body: token, status } = await session.authorize();
    return new Response(token, { status });
  }

  // Guest: only ever reaches here for an allow-listed demo room.
  const cookieStore = await cookies();
  const existing = cookieStore.get(GUEST_COOKIE)?.value;
  const guestId = isValidGuestId(existing) ? existing : newGuestId();
  if (guestId !== existing) {
    cookieStore.set(GUEST_COOKIE, guestId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: GUEST_COOKIE_MAX_AGE,
    });
  }

  const { name, color } = guestIdentity(guestId);
  const session = liveblocks.prepareSession(guestId, {
    userInfo: { name, color },
  });
  session.allow(roomId, session.FULL_ACCESS);
  const { body: token, status } = await session.authorize();
  return new Response(token, { status });
}
