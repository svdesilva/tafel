import { isKeyless, keylessResponse } from "@/lib/mode";
import { auth } from "@clerk/nextjs/server";
import { deleteBoard, getBoard } from "@/lib/boards";
import { isValidRoomId, isDemoRoom } from "@/lib/access";
import { canEditBoard, canViewBoard, resolveBoardRole } from "@/lib/permissions";

type Params = { params: Promise<{ boardId: string }> };

// Any signed-in user with the link can open a board (that is how boards are
// shared today), so any signed-in user may read its title. Only the owner may
// delete it. The rules live in lib/permissions.ts.
export async function GET(_req: Request, { params }: Params) {
  if (isKeyless()) return keylessResponse();
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const { boardId } = await params;
  if (!isValidRoomId(boardId) || isDemoRoom(boardId)) {
    return new Response("Not found", { status: 404 });
  }

  const board = await getBoard(boardId);
  if (!board) return new Response("Not found", { status: 404 });

  // Viewers need the metadata (title) to render the board chrome; the
  // Liveblocks auth endpoint separately limits them to read-only storage.
  const role = resolveBoardRole(board, userId);
  if (!canViewBoard(role)) return new Response("Forbidden", { status: 403 });

  return Response.json({
    id: board.id,
    title: board.title,
    createdAt: board.createdAt,
    isOwner: role === "owner",
    role,
  });
}

export async function DELETE(_req: Request, { params }: Params) {
  if (isKeyless()) return keylessResponse();
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const { boardId } = await params;
  if (!isValidRoomId(boardId)) return new Response("Not found", { status: 404 });

  const board = await getBoard(boardId);
  if (!board) return new Response("Not found", { status: 404 });
  if (!canEditBoard(resolveBoardRole(board, userId))) {
    return new Response("Forbidden", { status: 403 });
  }

  await deleteBoard(boardId);
  return new Response(null, { status: 204 });
}
