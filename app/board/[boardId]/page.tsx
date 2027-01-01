import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { isKeyless } from "@/lib/mode";
import Room from "./_components/Room";

// The backend is chosen from the environment at request time.
export const dynamic = "force-dynamic";

interface BoardPageProps {
  params: Promise<{ boardId: string }>;
}

export default async function BoardPage({ params }: BoardPageProps) {
  const { boardId } = await params;

  // Keyless: the board lives in the visitor's browser, so there is nothing to authorise.
  if (isKeyless()) return <Room roomId={boardId} keyless />;

  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  return <Room roomId={boardId} />;
}
