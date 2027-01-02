import type { Metadata } from "next";
import Link from "next/link";
import Room from "@/app/board/[boardId]/_components/Room";
import { DEMO_ROOM_ID, isDemoEnabled } from "@/lib/access";
import { isKeyless } from "@/lib/mode";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Scratch board · Tafel",
  description: "A Tafel whiteboard anyone can try without an account.",
};

export default function DemoPage() {
  // Keyless: a private scratch board in this browser. It cannot be switched off
  // because it costs nothing and touches no server.
  if (isKeyless()) return <Room roomId={DEMO_ROOM_ID} demo keyless />;

  if (!isDemoEnabled(process.env.DEMO_ENABLED)) {
    return (
      <main className="flex h-screen flex-col items-center justify-center gap-3 bg-background p-6 text-center">
        <h1 className="text-xl font-semibold">The demo board is switched off</h1>
        <p className="text-muted-foreground">This deployment has disabled guest access.</p>
        <Link href="/sign-in" className="text-primary underline underline-offset-4">
          Sign in instead
        </Link>
      </main>
    );
  }

  return <Room roomId={DEMO_ROOM_ID} demo />;
}
