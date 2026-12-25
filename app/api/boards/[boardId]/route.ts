import { auth } from "@clerk/nextjs/server";
import { readBoards, writeBoards } from "@/lib/boards";
import { canEditBoard, canViewBoard, resolveBoardRole } from "@/lib/permissions";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ boardId: string }> }
) {
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const { boardId } = await params;
  const boards = await readBoards();
  const board = boards.find((b) => b.id === boardId);

  if (!board) return new Response("Not found", { status: 404 });

  // Viewers need the metadata (title) to render the board chrome; the
  // Liveblocks auth endpoint separately limits them to read-only storage.
  const role = resolveBoardRole(board, userId);
  if (!canViewBoard(role)) return new Response("Forbidden", { status: 403 });

  return Response.json({ ...board, role });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ boardId: string }> }
) {
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const { boardId } = await params;
  const boards = await readBoards();
  const board = boards.find((b) => b.id === boardId);

  if (!board) return new Response("Not found", { status: 404 });
  if (!canEditBoard(resolveBoardRole(board, userId))) {
    return new Response("Forbidden", { status: 403 });
  }

  const updated = boards.filter((b) => b.id !== boardId);
  await writeBoards(updated);

  return new Response(null, { status: 204 });
}
