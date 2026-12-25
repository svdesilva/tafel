import { auth } from "@clerk/nextjs/server";
import { nanoid } from "nanoid";
import { readBoards, writeBoards, type Board } from "@/lib/boards";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const boards = await readBoards();
  const userBoards = boards.filter((b) => b.ownerId === userId);
  return Response.json(userBoards);
}

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const { title } = await request.json();
  const boards = await readBoards();

  const newBoard: Board = {
    id: nanoid(),
    title: title ?? "Untitled Board",
    ownerId: userId,
    createdAt: Date.now(),
  };

  boards.push(newBoard);
  await writeBoards(boards);

  return Response.json(newBoard, { status: 201 });
}
