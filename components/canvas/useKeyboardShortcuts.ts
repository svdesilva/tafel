"use client";

import { useEffect, useRef } from "react";
import {
  detectPlatform,
  isEditableTarget,
  resolveShortcut,
  type ShortcutAction,
} from "@/lib/keyboard";

interface UseKeyboardShortcutsOptions {
  /**
   * Called with the resolved action. Return `false` to let the browser keep
   * its default behaviour; anything else marks the event as handled.
   */
  onAction: (action: ShortcutAction, event: KeyboardEvent) => boolean | void;
  enabled?: boolean;
}

/**
 * Single window-level keydown listener for board shortcuts. Ignores typing in
 * inputs, textareas and contenteditable regions (which includes Fabric's
 * hidden textarea while a text object is being edited inline).
 */
export function useKeyboardShortcuts({ onAction, enabled = true }: UseKeyboardShortcutsOptions) {
  const onActionRef = useRef(onAction);
  useEffect(() => {
    onActionRef.current = onAction;
  }, [onAction]);

  useEffect(() => {
    if (!enabled) return;

    const platform = detectPlatform(window.navigator);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (isEditableTarget(event.target) || isEditableTarget(document.activeElement)) return;

      const action = resolveShortcut(event, platform);
      if (!action) return;

      if (onActionRef.current(action, event) !== false) {
        event.preventDefault();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled]);
}
