import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import ThemeToggle, { themeBootScript } from "@/components/landing/ThemeToggle";
import { isDemoEnabled } from "@/lib/access";
import "./landing.css";

const REPO = "https://github.com/svdesilva/tafel";

export const metadata: Metadata = {
  title: "Tafel · a real-time collaborative whiteboard",
  description:
    "Tafel is a real-time collaborative whiteboard: sticky notes, shapes, arrows, pen and text with live cursors and shared undo. Try the public demo board without an account.",
  openGraph: {
    type: "website",
    title: "Tafel · think together on one board",
    description:
      "A real-time collaborative whiteboard with live cursors, presence and shared undo. Try the demo board, no account needed.",
  },
  twitter: { card: "summary" },
};

function BoardIllustration() {
  return (
    <div className="lp-board" aria-hidden="true">
      <div className="lp-board-bar">
        <span className="lp-dot" />
        <span className="lp-dot" />
        <span className="lp-dot" />
        <span className="lp-board-title">Q3 planning</span>
        <span className="lp-avatars">
          <span style={{ background: "#4DB6AC" }}>M</span>
          <span style={{ background: "#F06292" }}>A</span>
          <span style={{ background: "#7986CB" }}>J</span>
        </span>
      </div>
      <div className="lp-board-canvas">
        <div className="lp-note n1">Shorter onboarding</div>
        <div className="lp-note n2">Offline drafts?</div>
        <div className="lp-note n3">Share links</div>
        <div className="lp-note n4">Templates</div>
        <svg className="lp-arrow" viewBox="0 0 120 60" preserveAspectRatio="none">
          <path d="M4 50 C 40 50, 70 10, 112 10" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M102 4 L114 10 L103 17" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div className="lp-ring" />
        <div className="lp-cursor c1" style={{ color: "#F06292" }}>
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M5.65 12.37H5.46l-.14.13L.5 16.88V1.2l11.28 11.17H5.65z" fill="currentColor" stroke="#fff" strokeWidth="1" /></svg>
          <span>Ada</span>
        </div>
        <div className="lp-cursor c2" style={{ color: "#4DB6AC" }}>
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M5.65 12.37H5.46l-.14.13L.5 16.88V1.2l11.28 11.17H5.65z" fill="currentColor" stroke="#fff" strokeWidth="1" /></svg>
          <span>Mika</span>
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  {
    title: "Draw together, live",
    body: "Sticky notes, rectangles, circles, arrows, freehand pen and text. Every change syncs to everyone in the room within a frame or two, with shared undo and redo.",
  },
  {
    title: "See who is here",
    body: "Live cursors with names and colours, plus an avatar stack of everyone on the board, so a workshop never turns into guessing who moved what.",
  },
  {
    title: "Keep your boards",
    body: "Sign in to create private boards, then share the link with teammates who sign in too. The demo board is public and shared with every visitor.",
  },
];

const STACK = [
  { name: "Next.js", role: "App router, server routes for auth and boards" },
  { name: "Liveblocks", role: "Rooms, presence and conflict-free shared storage" },
  { name: "Fabric.js", role: "Canvas scene graph, hit testing and tools" },
  { name: "Clerk", role: "Sign-in and identity for saved boards" },
];

export default async function Home() {
  const { userId } = await auth();
  if (userId) redirect("/dashboard");

  const demoEnabled = isDemoEnabled(process.env.DEMO_ENABLED);

  return (
    <div className="lp">
      <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      <a className="lp-skip" href="#main">Skip to content</a>
      <div className="lp-grain" aria-hidden="true" />

      <header className="lp-top">
        <a className="lp-brand" href={REPO}>
          <span className="lp-mark" aria-hidden="true" />
          Tafel
        </a>
        <nav className="lp-links" aria-label="Tafel">
          <a href="#how">How it works</a>
          <a href={REPO}>GitHub</a>
          <Link href="/sign-in">Sign in</Link>
          <ThemeToggle />
        </nav>
      </header>

      <main id="main">
        <section className="lp-hero">
          <div className="lp-intro">
            <p className="lp-eyebrow">
              <span className="lp-pulse" aria-hidden="true" />
              Real-time collaborative whiteboard
            </p>
            <h1>
              One board. Everyone <em>thinking</em> on it.
            </h1>
            <p className="lp-lede">
              Tafel is a shared canvas for workshops, planning and sketching ideas with your team. Live cursors, presence and
              conflict-free edits mean five people can move sticky notes at once and nobody loses work.
            </p>
            <div className="lp-cta">
              {demoEnabled ? (
                <Link className="lp-btn primary" href="/demo">
                  Try the demo board
                  <span aria-hidden="true">→</span>
                </Link>
              ) : null}
              <Link className="lp-btn" href="/sign-up">
                Create an account
              </Link>
            </div>
            <p className="lp-fine">
              {demoEnabled
                ? "No account needed for the demo: you join as a guest with a random name. Open it in two tabs to watch edits sync."
                : "The public demo is switched off on this deployment. Sign in to create a board."}
            </p>
          </div>
          <BoardIllustration />
        </section>

        <section id="how" className="lp-section" aria-labelledby="how-title">
          <h2 id="how-title">
            How it <em>works</em>
          </h2>
          <ol className="lp-steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="lp-card">
                <span className="lp-n" aria-hidden="true">{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-section" aria-labelledby="stack-title">
          <h2 id="stack-title">
            Built on a <em>boring</em> stack
          </h2>
          <p className="lp-sub">
            Identity lives in Clerk, collaborative state lives in Liveblocks, and the canvas is Fabric.js. Each concern stays
            in its own layer, which keeps the code easy to review and extend.
          </p>
          <dl className="lp-stack">
            {STACK.map((item) => (
              <div key={item.name} className="lp-card small">
                <dt>{item.name}</dt>
                <dd>{item.role}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="lp-foot">
        <p>
          Built by <a href="https://sandeshdesilva.com">Sandesh de Silva</a>. Source on{" "}
          <a href={REPO}>GitHub</a>.
        </p>
        <p>The demo board is public: please do not put personal or confidential information on it.</p>
      </footer>
    </div>
  );
}
