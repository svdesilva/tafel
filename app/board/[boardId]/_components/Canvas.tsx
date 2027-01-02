"use client";

import dynamic from "next/dynamic";

const FabricCanvas = dynamic(
  () => import("@/components/canvas/FabricCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-background animate-pulse flex items-center justify-center text-muted-foreground">
        Loading canvas...
      </div>
    ),
  }
);

export default function Canvas() {
  return (
    <div className="w-full h-full">
      <FabricCanvas />
    </div>
  );
}
