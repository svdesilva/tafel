import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import BoardList from "@/components/dashboard/BoardList";
import { isKeyless } from "@/lib/mode";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "My boards · Tafel" };

export default async function DashboardPage() {
  const keyless = isKeyless();
  if (!keyless) {
    const { userId } = await auth();
    if (!userId) redirect("/sign-in");
  }

  return (
    <div>
      <div className="mb-10">
        <h1 className="text-4xl">
          My <em>boards</em><span className="stop">.</span>
        </h1>
        {keyless ? (
          <p className="mt-4 max-w-2xl text-[15px] leading-normal text-muted-foreground" data-testid="keyless-note">
            No account needed. Your boards are saved in this browser only, and sync live between its tabs and
            windows. They do not follow you to another device, and clearing site data removes them.
          </p>
        ) : null}
      </div>
      <BoardList keyless={keyless} />
    </div>
  );
}
