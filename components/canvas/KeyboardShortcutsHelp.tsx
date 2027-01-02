"use client";

import { useState } from "react";
import { Keyboard } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SHORTCUTS, detectPlatform, formatKeys, type Platform, type ShortcutBinding } from "@/lib/keyboard";

interface KeyboardShortcutsHelpProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const GROUP_ORDER: ShortcutBinding["group"][] = ["Tools", "Editing", "Canvas", "Help"];

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-neutral-200 bg-neutral-50 px-1.5 font-sans text-[11px] font-medium text-neutral-700 shadow-[inset_0_-1px_0_rgba(0,0,0,0.08)]">
      {children}
    </kbd>
  );
}

export default function KeyboardShortcutsHelp({ open, onOpenChange }: KeyboardShortcutsHelpProps) {
  // FabricCanvas is loaded with `ssr: false`, so `navigator` is available on first render;
  // the guard only keeps this component safe if it is ever rendered elsewhere.
  const [platform] = useState<Platform>(() =>
    typeof navigator === "undefined" ? "other" : detectPlatform(navigator)
  );

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => onOpenChange(true)}
            aria-label="Keyboard shortcuts"
            className="absolute bottom-4 right-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border bg-white text-neutral-600 shadow transition-colors hover:bg-neutral-100"
          >
            <Keyboard className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="left">Keyboard shortcuts (?)</TooltipContent>
      </Tooltip>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
            <DialogDescription>
              Shortcuts are ignored while you are typing into a note or text.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5">
            {GROUP_ORDER.map((group) => (
              <section key={group}>
                <h3 className="mb-2 text-[11px] font-medium uppercase tracking-wide text-neutral-500">
                  {group}
                </h3>
                <ul className="divide-y divide-neutral-100">
                  {SHORTCUTS.filter((binding) => binding.group === group).map((binding) => (
                    <li
                      key={binding.description}
                      className="flex items-center justify-between py-1.5 text-sm text-neutral-700"
                    >
                      <span>{binding.description}</span>
                      <span className="flex items-center gap-1">
                        {formatKeys(binding.keys, platform).map((label, i) => (
                          <Kbd key={`${label}-${i}`}>{label}</Kbd>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
