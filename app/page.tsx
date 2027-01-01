import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import ThemeToggle from "@/components/landing/ThemeToggle";
import { isDemoEnabled } from "@/lib/access";
import { isKeyless } from "@/lib/mode";
import "./landing.css";

const REPO = "https://github.com/svdesilva/tafel";

// The backend is chosen from the environment at request time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tafel · a real-time collaborative whiteboard",
  description:
    "Tafel is a collaborative whiteboard: sticky notes, shapes, arrows, pen and text with live cursors and undo. No account needed.",
  openGraph: {
    type: "website",
    title: "Tafel · think together on one board",
    description: "A collaborative whiteboard with live cursors, presence and undo. No account needed.",
  },
  twitter: { card: "summary" },
};

function BoardIllustration() {
  return (
    <div className="lp-board glass" aria-hidden="true">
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

function steps(keyless: boolean) {
  return [
    {
      title: "Draw together, live",
      body: keyless
        ? "Sticky notes, rectangles, circles, arrows, freehand pen and text. Every change reaches every open window within a frame or two, with undo and redo."
        : "Sticky notes, rectangles, circles, arrows, freehand pen and text. Every change syncs to everyone in the room within a frame or two, with shared undo and redo.",
    },
    {
      title: "See who is here",
      body: "Live cursors with names and colours, plus an avatar stack of everyone on the board. Nobody has to guess who moved what.",
    },
    {
      title: "Keep your boards",
      body: keyless
        ? "Create, rename and delete boards from your board list, and export any of them as a PNG. They are saved in your browser. Nothing is uploaded."
        : "Sign in to create private boards, then share the link with teammates who sign in too. The demo board is public and shared with every visitor.",
    },
  ];
}

function stack(keyless: boolean) {
  return [
    { name: "Next.js", role: "App router and the pages you are looking at" },
    { name: "Fabric.js", role: "Canvas scene graph, hit testing and tools" },
    keyless
      ? { name: "BroadcastChannel", role: "Live sync and cursors between the tabs and windows of one browser" }
      : { name: "Liveblocks", role: "Rooms, presence and conflict-free shared storage" },
    keyless
      ? { name: "Liveblocks + Clerk", role: "Optional: add two keys for sign-in and realtime across devices" }
      : { name: "Clerk", role: "Sign-in and identity for saved boards" },
  ];
}

export default async function Home() {
  const keyless = isKeyless();
  if (!keyless) {
    const { userId } = await auth();
    if (userId) redirect("/dashboard");
  }

  const demoEnabled = keyless || isDemoEnabled(process.env.DEMO_ENABLED);

  return (
    <div className="lp">
      <a className="lp-skip" href="#main">Skip to content</a>

      <header className="sds-header">
        <div className="wrap">
          <a className="monogram" href="https://sandeshdesilva.com" aria-label="Sandesh de Silva">
            S<em>d</em>S
          </a>
          <span className="slash" aria-hidden="true">/</span>
          <a className="project" href={REPO}>Tafel</a>
          <nav className="sds-nav" aria-label="Tafel">
            <a className="hide-sm" href="#how">How it works</a>
            <a href={REPO}>GitHub</a>
            {keyless ? <Link href="/dashboard">My boards</Link> : <Link href="/sign-in">Sign in</Link>}
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main id="main" className="wrap">
        <section className="lp-hero">
          <div className="lp-intro">
            <p className="eyebrow rise">Collaborative whiteboard</p>
            <h1 className="rise d1">
              One board. Everyone <em>thinking</em> on it<span className="stop">.</span>
            </h1>
            <p className="lede rise d2">
              I built Tafel as a shared canvas for workshops, planning and sketching. Sticky notes, shapes,
              arrows and pen, with live cursors and undo.
            </p>
            <div className="lp-cta rise d3">
              {keyless ? (
                <>
                  <Link className="btn primary" href="/dashboard">
                    Start a board
                    <span aria-hidden="true">→</span>
                  </Link>
                  <Link className="btn" href="/demo">
                    Open the scratch board
                  </Link>
                </>
              ) : (
                <>
                  {demoEnabled ? (
                    <Link className="btn primary" href="/demo">
                      Try the demo board
                      <span aria-hidden="true">→</span>
                    </Link>
                  ) : null}
                  <Link className="btn" href="/sign-up">
                    Create an account
                  </Link>
                </>
              )}
            </div>
            <p className="lp-fine rise d3">
              {keyless
                ? "No account, no sign-up. Boards are saved in this browser and sync live between its tabs and windows: open one in two windows to watch it. They do not travel to other devices."
                : demoEnabled
                  ? "No account needed for the demo: you join as a guest with a random name. Open it in two tabs to watch edits sync."
                  : "The public demo is switched off on this deployment. Sign in to create a board."}
            </p>
          </div>
          <BoardIllustration />
        </section>

        <section id="how" className="lp-section" aria-labelledby="how-title">
          <p className="eyebrow">How it works</p>
          <h2 id="how-title">
            Three things, done <em>properly</em><span className="stop">.</span>
          </h2>
          <ol className="lp-steps">
            {steps(keyless).map((step, i) => (
              <li key={step.title} className="lp-card glass sm">
                <span className="lp-n" aria-hidden="true">{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-section" aria-labelledby="stack-title">
          <p className="eyebrow">Under the hood</p>
          <h2 id="stack-title">
            A <em>boring</em> stack<span className="stop">.</span>
          </h2>
          <p className="lp-sub">
            {keyless
              ? "The canvas is Fabric.js. This deployment runs with no backend: boards live in browser storage and sync over BroadcastChannel. The same board UI runs on Liveblocks rooms with Clerk sign-in when those keys are set, which is what cross-device realtime needs."
              : "Identity lives in Clerk, collaborative state lives in Liveblocks, and the canvas is Fabric.js. Each concern stays in its own layer, which keeps the code easy to review and extend."}
          </p>
          <dl className="lp-stack">
            {stack(keyless).map((item) => (
              <div key={item.name} className="lp-card small panel">
                <dt>{item.name}</dt>
                <dd>{item.role}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="sds-footer">
        <div className="wrap">
          <a className="sig" href="https://sandeshdesilva.com">
            Sandesh <em>de</em> Silva<span className="stop">.</span>
          </a>
          <a href={REPO}>GitHub</a>
          <a href="https://celesta-studio.netlify.app">Celesta</a>
          <a href="https://velvetrope-ihnv.netlify.app">Velvetrope</a>
          <a href="https://lapse-m48t.netlify.app">Lapse</a>
          <span className="route">VIE → ATL SFO OXF</span>
        </div>
      </footer>
    </div>
  );
}
