import type { Metadata } from "next";
import localFont from "next/font/local";
import { ClerkProvider } from "@clerk/nextjs";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// Fonts are self-hosted from app/fonts (OFL), so builds never reach out to a font CDN.
const geistSans = localFont({
  src: "./fonts/geist-var.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-var.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
});

const fraunces = localFont({
  src: "./fonts/fraunces-var.woff2",
  variable: "--font-fraunces",
  weight: "300 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tafel",
  description: "A real-time collaborative whiteboard",
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%231c66c4'/%3E%3Crect x='8' y='8' width='11' height='11' rx='2' fill='%23fef08a'/%3E%3Crect x='14' y='14' width='10' height='10' rx='2' fill='%23ffffff' fill-opacity='.85'/%3E%3C/svg%3E",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider afterSignOutUrl="/">
      {/* suppressHydrationWarning: the landing page sets data-lp-theme before hydration. */}
      <html lang="en" suppressHydrationWarning>
        <body className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} antialiased`}>
          <TooltipProvider>
            {children}
          </TooltipProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
