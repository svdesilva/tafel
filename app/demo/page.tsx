import type { Metadata } from "next";
import Link from "next/link";
import Room from "@/app/board/[boardId]/_components/Room";
import { DEMO_ROOM_ID, isDemoEnabled } from "@/lib/access";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Demo board · Tafel",
  description: "A public Tafel whiteboard anyone can try without an account.",
};

export default function DemoPage() {
  if (!isDemoEnabled(process.env.DEMO_ENABLED)) {
    return (
      <main className="flex h-screen flex-col items-center justify-center gap-3 bg-neutral-50 p-6 text-center">
        <h1 className="text-xl font-semibold">The demo board is switched off</h1>
        <p className="text-neutral-600">This deployment has disabled guest access.</p>
        <Link href="/sign-in" className="text-sky-700 underline underline-offset-4">
          Sign in instead
        </Link>
      </main>
    );
  }

  return <Room roomId={DEMO_ROOM_ID} demo />;
}
