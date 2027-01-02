import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { isKeyless } from "@/lib/mode";

const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/board(.*)",
]);

const clerk = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

// Keyless deployments (no Clerk + Liveblocks keys) have no accounts, so Clerk
// must not run at all: it throws without a publishable key.
export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (isKeyless()) return NextResponse.next();
  return clerk(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
