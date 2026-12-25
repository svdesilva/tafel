import { auth, currentUser } from "@clerk/nextjs/server";
import { liveblocks } from "@/lib/liveblocks";
import { findBoard } from "@/lib/boards";
import { resolveBoardRole, roomAccessForRole } from "@/lib/permissions";

export async function POST(request: Request) {
  const { userId } = await auth();

  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const user = await currentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { room } = await request.json();
  if (typeof room !== "string" || !room) {
    return new Response("Bad request", { status: 400 });
  }

  // Room ids are board ids, so the board record decides what this user may do.
  const role = resolveBoardRole(await findBoard(room), userId);
  const access = roomAccessForRole(role);
  if (!access) {
    return new Response("Forbidden", { status: 403 });
  }

  const session = liveblocks.prepareSession(userId, {
    userInfo: {
      name: user.firstName ?? user.username ?? "Anonymous",
      avatar: user.imageUrl ?? "",
    },
  });

  session.allow(room, session[access]);

  const { body, status } = await session.authorize();
  return new Response(body, { status });
}
