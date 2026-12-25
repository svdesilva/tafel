import { auth } from "@clerk/nextjs/server";
import { liveblocks } from "@/lib/liveblocks";
import {
  DEFAULT_TEMPLATE_ID,
  buildTemplateObjects,
  isBoardTemplateId,
  toInitialStorage,
  type BoardTemplateId,
} from "@/lib/templates";
import { nanoid } from "nanoid";
import fs from "fs/promises";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data", "boards.json");

interface Board {
  id: string;
  title: string;
  ownerId: string;
  createdAt: number;
}

async function readBoards(): Promise<Board[]> {
  try {
    const raw = await fs.readFile(DB_PATH, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function writeBoards(boards: Board[]): Promise<void> {
  await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
  await fs.writeFile(DB_PATH, JSON.stringify(boards, null, 2));
}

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

  const { title, template } = await request.json();
  if (template !== undefined && !isBoardTemplateId(template)) {
    return new Response("Unknown template", { status: 400 });
  }
  const templateId: BoardTemplateId = template ?? DEFAULT_TEMPLATE_ID;

  const newBoard: Board = {
    id: nanoid(),
    title: title ?? "Untitled Board",
    ownerId: userId,
    createdAt: Date.now(),
  };

  // Seed the room before the board record exists so a failed seed never
  // leaves a half-created board behind. Blank boards are created lazily by
  // RoomProvider's initialStorage, exactly as before.
  const objects = buildTemplateObjects(templateId, { createId: nanoid, createdBy: userId });
  if (objects.length > 0) {
    try {
      await liveblocks.createRoom(newBoard.id, { defaultAccesses: [] });
      await liveblocks.initializeStorageDocument(newBoard.id, toInitialStorage(objects));
    } catch (error) {
      console.error("[boards] failed to seed template", templateId, error);
      return new Response("Could not initialise the board from the template", { status: 502 });
    }
  }

  const boards = await readBoards();
  boards.push(newBoard);
  await writeBoards(boards);

  return Response.json(newBoard, { status: 201 });
}
