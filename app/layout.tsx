import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { themeBootScript } from "@/lib/theme";
import { isKeyless } from "@/lib/mode";
import "./globals.css";

// SdS monogram: serif S d S with a magenta italic d, on #0a0a24.
const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230a0a24'/%3E%3Ctext x='32' y='42' text-anchor='middle' font-family='ui-serif,New York,Georgia,serif' font-size='27' font-weight='500' fill='%23f5f5f7' letter-spacing='-1'%3ES%3Ctspan font-style='italic' font-weight='400' fill='%23e0a590'%3Ed%3C/tspan%3ES%3C/text%3E%3C/svg%3E";

export const metadata: Metadata = {
  title: "Tafel",
  description: "A real-time collaborative whiteboard",
  icons: { icon: FAVICON },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#03031a" },
    { media: "(prefers-color-scheme: light)", color: "#f3f1ee" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const page = (
    // suppressHydrationWarning: the boot script sets data-theme before hydration.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="antialiased">
        <TooltipProvider>{children}</TooltipProvider>
        <script src="/sds-field.js" defer />
      </body>
    </html>
  );

  // Keyless deployments have no accounts: ClerkProvider throws without a publishable key.
  if (isKeyless()) return page;

  return <ClerkProvider afterSignOutUrl="/">{page}</ClerkProvider>;
}
