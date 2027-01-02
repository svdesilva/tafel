import { isKeyless, keylessResponse } from "@/lib/mode";
import { auth } from "@clerk/nextjs/server";
import { deleteBoard, getBoard } from "@/lib/boards";
import { isValidRoomId, isDemoRoom } from "@/lib/access";

type Params = { params: Promise<{ boardId: string }> };

// Any signed-in user with the link can open a board (that is how boards are
// shared today), so any signed-in user may read its title. Only the owner may
// delete it.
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

  return Response.json({
    id: board.id,
    title: board.title,
    createdAt: board.createdAt,
    isOwner: board.ownerId === userId,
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
  if (board.ownerId !== userId) return new Response("Forbidden", { status: 403 });

  await deleteBoard(boardId);
  return new Response(null, { status: 204 });
}
