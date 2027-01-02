import { isKeyless, keylessResponse } from "@/lib/mode";
import { auth } from "@clerk/nextjs/server";
import { createBoard, listBoards } from "@/lib/boards";
import { sanitizeTitle } from "@/lib/access";

export async function GET() {
  if (isKeyless()) return keylessResponse();
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  return Response.json(await listBoards(userId));
}

export async function POST(request: Request) {
  if (isKeyless()) return keylessResponse();
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const body = await request.json().catch(() => ({}));
  const board = await createBoard(userId, sanitizeTitle(body?.title));

  return Response.json(board, { status: 201 });
}
