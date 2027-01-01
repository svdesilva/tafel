import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import ThemeToggle from "@/components/landing/ThemeToggle";
import GuestBadge from "@/components/dashboard/GuestBadge";
import { isKeyless } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col h-screen">
      <header className="sds-header">
        <div className="wrap">
          <a className="monogram" href="https://sandeshdesilva.com" aria-label="Sandesh de Silva">
            S<em>d</em>S
          </a>
          <span className="slash" aria-hidden="true">/</span>
          <Link href="/" className="project">Tafel</Link>
          <div className="sds-nav">
            <ThemeToggle />
            {isKeyless() ? <GuestBadge /> : <UserButton />}
          </div>
        </div>
      </header>
      <main className="flex-1 overflow-auto py-12">
        <div className="wrap">{children}</div>
      </main>
    </div>
  );
}
