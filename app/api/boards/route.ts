import { isKeyless, keylessResponse } from "@/lib/mode";
import { auth } from "@clerk/nextjs/server";
import { nanoid } from "nanoid";
import { createBoard, deleteBoard, listBoards } from "@/lib/boards";
import { sanitizeTitle } from "@/lib/access";
import { getLiveblocks } from "@/lib/liveblocks";
import {
  DEFAULT_TEMPLATE_ID,
  buildTemplateObjects,
  isBoardTemplateId,
  toInitialStorage,
  type BoardTemplateId,
} from "@/lib/templates";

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
  const template: unknown = body?.template;
  if (template !== undefined && !isBoardTemplateId(template)) {
    return new Response("Unknown template", { status: 400 });
  }
  const templateId: BoardTemplateId = isBoardTemplateId(template) ? template : DEFAULT_TEMPLATE_ID;

  // The board is its Liveblocks room (see lib/boards.ts), so create it first.
  const board = await createBoard(userId, sanitizeTitle(body?.title));

  // Blank boards get their storage lazily from RoomProvider's initialStorage,
  // exactly as before. Templates seed the room now so the first person to open
  // the board already sees the columns; if seeding fails, remove the room again
  // so a half-created board never shows up on the dashboard.
  const objects = buildTemplateObjects(templateId, { createId: nanoid, createdBy: userId });
  if (objects.length > 0) {
    try {
      await getLiveblocks().initializeStorageDocument(board.id, toInitialStorage(objects));
    } catch (error) {
      console.error("[boards] failed to seed template", templateId, error);
      await deleteBoard(board.id).catch(() => undefined);
      return new Response("Could not initialise the board from the template", { status: 502 });
    }
  }

  return Response.json(board, { status: 201 });
}
