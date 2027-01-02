"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import {
  Canvas,
  Rect,
  Circle,
  Path,
  IText,
  Textbox,
  Group,
  Shadow,
  PencilBrush,
  Point,
} from "fabric";
import { nanoid } from "nanoid";
import { throttle } from "lodash";
import { useToolStore } from "@/store/useToolStore";
import { useCanvasStore } from "@/store/useCanvasStore";
import { clampZoom } from "@/lib/viewport";
import { useBoardSync, type SyncObject } from "@/lib/sync/context";
import {
  serializeFabricObject,
  buildArrowPath,
  getDeserializedFabricArgs,
  cloneCanvasObject,
} from "@/lib/fabricUtils";
import { STICKY_NOTE_COLORS } from "@/lib/colors";
import type { ShortcutAction } from "@/lib/keyboard";
import { EXPORT_PNG_EVENT } from "@/lib/events";
import type { CanvasObject } from "@/types/canvas";
import LiveCursors from "./LiveCursors";
import StickyNoteEditor from "./StickyNoteEditor";
import type { EditingStickyState } from "./StickyNoteEditor";
import KeyboardShortcutsHelp from "./KeyboardShortcutsHelp";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";

interface FabricWithData {
  data?: { id: string; type: string };
  left?: number;
  top?: number;
  angle?: number;
  fill?: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  set: (props: Record<string, any>) => void;
  setCoords: () => void;
}

/** Convert canvas coordinates to screen coordinates (accounting for zoom + pan) */
function canvasToScreen(
  canvas: Canvas,
  canvasX: number,
  canvasY: number,
  canvasWidth: number,
  canvasHeight: number
) {
  const zoom = canvas.getZoom();
  const vpt = canvas.viewportTransform;
  return {
    screenX: canvasX * zoom + (vpt?.[4] ?? 0),
    screenY: canvasY * zoom + (vpt?.[5] ?? 0),
    screenWidth: canvasWidth * zoom,
    screenHeight: canvasHeight * zoom,
  };
}

export default function FabricCanvas() {
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const isSyncingFromRemote = useRef(false);
  const isDrawingArrow = useRef(false);
  const arrowStartPoint = useRef<{ x: number; y: number } | null>(null);
  const tempArrowRef = useRef<Path | null>(null);

  const { activeTool, strokeColor, fillColor, strokeWidth } = useToolStore();
  const activeToolRef = useRef(activeTool);
  const strokeColorRef = useRef(strokeColor);
  const fillColorRef = useRef(fillColor);
  const strokeWidthRef = useRef(strokeWidth);

  // Sticky note editing overlay state
  const [editingSticky, setEditingSticky] = useState<EditingStickyState | null>(null);
  const editingStickyRef = useRef(editingSticky);
  useEffect(() => { editingStickyRef.current = editingSticky; }, [editingSticky]);

  const sync = useBoardSync();
  const { objects, addObject, updateObject, removeObject, undo, redo, canWrite } = sync;
  // The canvas is wired up once, so its handlers read the adapter through a ref.
  const syncRef = useRef(sync);
  useEffect(() => { syncRef.current = sync; }, [sync]);

  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => { activeToolRef.current = activeTool; }, [activeTool]);
  useEffect(() => { strokeColorRef.current = strokeColor; }, [strokeColor]);
  useEffect(() => { fillColorRef.current = fillColor; }, [fillColor]);
  useEffect(() => { strokeWidthRef.current = strokeWidth; }, [strokeWidth]);

  // Read-only sessions (docs/board-permissions.md): the server rejects writes,
  // this just keeps the UI from offering them.
  const canWriteRef = useRef(canWrite);
  useEffect(() => { canWriteRef.current = canWrite; }, [canWrite]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const throttledUpdate = useCallback(
    throttle((id: string, updates: Partial<SyncObject>) => {
      updateObject(id, updates);
    }, 50),
    [updateObject]
  );

  const stampAndSync = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (obj: any, type: string, extra: Partial<CanvasObject> = {}) => {
      const id = nanoid();
      obj.data = { id, type };
      fabricRef.current?.add(obj);
      fabricRef.current?.setActiveObject(obj);

      const serialized = serializeFabricObject(obj, type);
      const full: SyncObject = {
        id,
        type,
        x: obj.left ?? 0,
        y: obj.top ?? 0,
        width: (obj.width ?? 0) * (obj.scaleX ?? 1),
        height: (obj.height ?? 0) * (obj.scaleY ?? 1),
        angle: obj.angle ?? 0,
        createdBy: "local",
        createdAt: Date.now(),
        ...serialized,
        ...extra,
      };

      addObject(full);
      return id;
    },
    [addObject]
  );

  const createStickyNote = useCallback(
    (x: number, y: number) => {
      const color = STICKY_NOTE_COLORS[Math.floor(Math.random() * STICKY_NOTE_COLORS.length)];
      const w = 200;
      const h = 200;
      const padding = 10;

      const rect = new Rect({
        width: w,
        height: h,
        fill: color,
        rx: 4,
        ry: 4,
        shadow: new Shadow({ color: "rgba(0,0,0,0.15)", blur: 8, offsetX: 2, offsetY: 2 }),
      });

      const text = new Textbox("", {
        left: padding,
        top: padding,
        width: w - padding * 2,
        fontSize: 16,
        fill: "#1e1e1e",
        fontFamily: "sans-serif",
        editable: true,
        splitByGrapheme: false,
      });

      const group = new Group([rect, text], {
        left: x,
        top: y,
        subTargetCheck: true,
      });

      stampAndSync(group, "sticky-note", {
        text: "",
        backgroundColor: color,
        textColor: "#1e1e1e",
        fontSize: 16,
        width: w,
        height: h,
      });
    },
    [stampAndSync]
  );

  /** Commit the sticky note text edit: update Fabric object + sync to Liveblocks */
  const commitStickyEdit = useCallback(() => {
    const editing = editingStickyRef.current;
    if (!editing || !fabricRef.current) return;

    const canvas = fabricRef.current;
    const { objectId, text } = editing;

    // Find the sticky Group on the canvas by its data.id
    const allObjs = canvas.getObjects() as unknown as FabricWithData[];
    const group = allObjs.find(
      (o) => o.data?.id === objectId && o.data?.type === "sticky-note"
    ) as unknown as Group | undefined;

    if (group) {
      const items = group.getObjects?.() ?? [];
      const textObj = items.find((o) => o.type === "textbox") as Textbox | undefined;
      if (textObj) {
        const trimmed = text.trim();
        textObj.set({ text: trimmed, opacity: 1 });
      }
      group.set({ dirty: true });
      canvas.renderAll();
    }

    // Sync text to Liveblocks
    throttledUpdate(objectId, { text: text.trim() });

    // Close the overlay
    setEditingSticky(null);
  }, [throttledUpdate]);

  // Keep a ref to commitStickyEdit so canvas event handlers can call it
  const commitStickyEditRef = useRef(commitStickyEdit);
  useEffect(() => { commitStickyEditRef.current = commitStickyEdit; }, [commitStickyEdit]);

  useEffect(() => {
    if (!canvasElRef.current || fabricRef.current) return;

    const canvas = new Canvas(canvasElRef.current, {
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#f3f1ee",
      selection: true,
      preserveObjectStacking: true,
    });

    canvas.freeDrawingBrush = new PencilBrush(canvas);
    canvas.freeDrawingBrush.color = strokeColorRef.current;
    canvas.freeDrawingBrush.width = strokeWidthRef.current;

    fabricRef.current = canvas;
    // Expose the instance to chrome outside this component (zoom controls).
    useCanvasStore.getState().setCanvas(canvas);

    let isPanning = false;
    let spaceDown = false;
    let lastPanPoint = { x: 0, y: 0 };

    // Space-to-pan is a held modifier rather than a shortcut, so it stays
    // here; everything else goes through useKeyboardShortcuts below.
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && !spaceDown) {
        spaceDown = true;
        canvas.defaultCursor = "grab";
        canvas.selection = false;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        spaceDown = false;
        canvas.defaultCursor = "default";
        canvas.selection = true;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    canvas.on("mouse:down", (e) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const pointer = canvas.getScenePoint(e.e as any);
      const native = e.e as MouseEvent;

      if (spaceDown || native.button === 1) {
        // Close sticky editor on pan
        if (editingStickyRef.current) commitStickyEditRef.current?.();
        isPanning = true;
        lastPanPoint = { x: native.clientX, y: native.clientY };
        canvas.defaultCursor = "grabbing";
        return;
      }

      const tool = activeToolRef.current;
      if (tool === "select" || !canWriteRef.current) return;

      if (tool === "sticky-note") {
        createStickyNote(pointer.x, pointer.y);
        useToolStore.getState().setActiveTool("select");
        return;
      }

      if (tool === "text") {
        const text = new IText("Text", {
          left: pointer.x, top: pointer.y,
          fontSize: 20, fontFamily: "sans-serif",
          fill: strokeColorRef.current,
        });
        stampAndSync(text, "text", {
          text: "Text", fontSize: 20,
          fontFamily: "sans-serif",
          fill: strokeColorRef.current,
          fontWeight: "normal",
        });
        canvas.setActiveObject(text);
        text.enterEditing();
        useToolStore.getState().setActiveTool("select");
        return;
      }

      if (tool === "arrow") {
        isDrawingArrow.current = true;
        arrowStartPoint.current = { x: pointer.x, y: pointer.y };
        return;
      }

      if (tool === "pen") {
        canvas.isDrawingMode = true;
        return;
      }

      if (tool === "rectangle" || tool === "circle") {
        canvas.selection = false;
        const startX = pointer.x;
        const startY = pointer.y;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let shape: any = null;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const onMove = (ev: any) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const p = canvas.getScenePoint(ev.e as any);
          const w = p.x - startX;
          const h = p.y - startY;
          if (shape) canvas.remove(shape);

          if (tool === "rectangle") {
            shape = new Rect({
              left: w < 0 ? p.x : startX, top: h < 0 ? p.y : startY,
              width: Math.abs(w), height: Math.abs(h),
              fill: fillColorRef.current,
              stroke: strokeColorRef.current,
              strokeWidth: strokeWidthRef.current,
              rx: 4, ry: 4, selectable: false,
            });
          } else {
            const radius = Math.sqrt(w * w + h * h) / 2;
            shape = new Circle({
              left: startX + w / 2 - radius,
              top: startY + h / 2 - radius,
              radius,
              fill: fillColorRef.current,
              stroke: strokeColorRef.current,
              strokeWidth: strokeWidthRef.current,
              selectable: false,
            });
          }
          canvas.add(shape);
          canvas.renderAll();
        };

        const onUp = () => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          canvas.off("mouse:move", onMove as any);
          canvas.off("mouse:up", onUp);
          canvas.selection = true;
          if (!shape) return;
          canvas.remove(shape);

          if (tool === "rectangle") {
            const r = new Rect({
              left: shape.left, top: shape.top,
              width: shape.width, height: shape.height,
              fill: fillColorRef.current, stroke: strokeColorRef.current,
              strokeWidth: strokeWidthRef.current, rx: 4, ry: 4,
            });
            stampAndSync(r, "rectangle", {
              fill: fillColorRef.current, stroke: strokeColorRef.current,
              strokeWidth: strokeWidthRef.current, rx: 4,
            });
          } else {
            const c = new Circle({
              left: shape.left, top: shape.top, radius: shape.radius,
              fill: fillColorRef.current, stroke: strokeColorRef.current,
              strokeWidth: strokeWidthRef.current,
            });
            stampAndSync(c, "circle", {
              fill: fillColorRef.current, stroke: strokeColorRef.current,
              strokeWidth: strokeWidthRef.current, radius: shape.radius ?? 50,
            });
          }
          useToolStore.getState().setActiveTool("select");
        };

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        canvas.on("mouse:move", onMove as any);
        canvas.on("mouse:up", onUp);
      }
    });

    canvas.on("mouse:move", (e) => {
      const native = e.e as MouseEvent;
      if (isPanning) {
        const dx = native.clientX - lastPanPoint.x;
        const dy = native.clientY - lastPanPoint.y;
        lastPanPoint = { x: native.clientX, y: native.clientY };
        const vpt = canvas.viewportTransform;
        if (vpt) { vpt[4] += dx; vpt[5] += dy; canvas.requestRenderAll(); }
        return;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const pointer = canvas.getScenePoint(e.e as any);

      if (isDrawingArrow.current && arrowStartPoint.current) {
        if (tempArrowRef.current) canvas.remove(tempArrowRef.current);
        const pd = buildArrowPath(
          arrowStartPoint.current.x, arrowStartPoint.current.y,
          pointer.x, pointer.y
        );
        const preview = new Path(pd, {
          stroke: strokeColorRef.current,
          strokeWidth: strokeWidthRef.current,
          fill: "transparent", selectable: false, evented: false,
        });
        tempArrowRef.current = preview;
        canvas.add(preview);
        canvas.renderAll();
      }

      syncRef.current.setCursor({ x: pointer.x, y: pointer.y });
    });

    canvas.on("mouse:up", (e) => {
      const native = e.e as MouseEvent;
      if (isPanning) {
        isPanning = false;
        canvas.defaultCursor = spaceDown ? "grab" : "default";
        return;
      }

      if (isDrawingArrow.current && arrowStartPoint.current) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const pointer = canvas.getScenePoint(native as any);
        if (tempArrowRef.current) { canvas.remove(tempArrowRef.current); tempArrowRef.current = null; }

        const { x: x1, y: y1 } = arrowStartPoint.current;
        const { x: x2, y: y2 } = pointer;
        isDrawingArrow.current = false;
        arrowStartPoint.current = null;

        if (Math.hypot(x2 - x1, y2 - y1) < 5) return;

        const pd = buildArrowPath(x1, y1, x2, y2);
        const arrow = new Path(pd, {
          stroke: strokeColorRef.current,
          strokeWidth: strokeWidthRef.current,
          fill: "transparent",
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (arrow as any)._arrowData = { x1, y1, x2, y2 };
        stampAndSync(arrow, "arrow", {
          stroke: strokeColorRef.current,
          strokeWidth: strokeWidthRef.current,
          x1, y1, x2, y2,
        });
        useToolStore.getState().setActiveTool("select");
      }
    });

    canvas.on("mouse:wheel", (e) => {
      // Close sticky editor on zoom
      if (editingStickyRef.current) commitStickyEditRef.current?.();

      const we = e.e as WheelEvent;
      let zoom = canvas.getZoom();
      zoom *= 0.999 ** we.deltaY;
      zoom = clampZoom(zoom);
      canvas.zoomToPoint(new Point(we.offsetX, we.offsetY), zoom);
      useCanvasStore.getState().setZoom(zoom);
      we.preventDefault();
      we.stopPropagation();
    });

    canvas.on("mouse:out", () => syncRef.current.setCursor(null));

    // Double-click to edit sticky note text via HTML overlay
    canvas.on("mouse:dblclick", (e) => {
      if (!e.target) return;
      const obj = e.target as unknown as FabricWithData;
      if (obj.data?.type !== "sticky-note") return;

      const group = e.target as Group;
      const items = group.getObjects?.() ?? [];
      const textObj = items.find((o) => o.type === "textbox") as Textbox | undefined;
      const rectObj = items.find((o) => o.type === "rect") as Rect | undefined;
      if (!textObj) return;

      // Get group's canvas-space bounding box
      const groupLeft = group.left ?? 0;
      const groupTop = group.top ?? 0;
      const groupWidth = (group.width ?? 200) * (group.scaleX ?? 1);
      const groupHeight = (group.height ?? 200) * (group.scaleY ?? 1);

      // Convert to screen coordinates
      const zoom = canvas.getZoom();
      const { screenX, screenY, screenWidth, screenHeight } =
        canvasToScreen(canvas, groupLeft, groupTop, groupWidth, groupHeight);

      const bgColor = (rectObj?.fill as string) ?? "#fef08a";
      const txtColor = (textObj.fill as string) ?? "#1e1e1e";
      const fontSize = textObj.fontSize ?? 16;

      // Hide the Fabric text while the overlay is visible
      textObj.set({ opacity: 0 });
      canvas.discardActiveObject();
      canvas.renderAll();

      setEditingSticky({
        objectId: obj.data!.id,
        text: textObj.text ?? "",
        screenX,
        screenY,
        screenWidth,
        screenHeight,
        backgroundColor: bgColor,
        textColor: txtColor,
        fontSize,
        zoom,
      });
    });

    canvas.on(
      "object:modified",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      throttle((e: any) => {
        if (isSyncingFromRemote.current || !e.target) return;
        const obj = e.target as FabricWithData;
        if (!obj.data?.id) return;
        throttledUpdate(
          obj.data.id,
          serializeFabricObject(obj, obj.data.type) as Partial<SyncObject>
        );
      }, 50)
    );

    // Sync text edits (standalone text + inline sticky note editing) to storage
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    canvas.on("text:changed", (e: any) => {
      if (isSyncingFromRemote.current || !e.target) return;
      const textTarget = e.target as Textbox;
      const obj = e.target as unknown as FabricWithData;

      // Standalone text tool
      if (obj.data?.id && obj.data.type === "text") {
        throttledUpdate(obj.data.id, { text: textTarget.text ?? "" });
        return;
      }

      // Inline sticky note editing: the Textbox is a child of the Group,
      // so find the parent Group's data.id
      const parent = textTarget.group as unknown as FabricWithData | undefined;
      if (parent?.data?.id && parent.data.type === "sticky-note") {
        throttledUpdate(parent.data.id, { text: textTarget.text ?? "" });
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    canvas.on("path:created", (e: any) => {
      if (isSyncingFromRemote.current || !e.path) return;
      const path = e.path as Path;
      canvas.isDrawingMode = false;
      canvas.remove(path);
      stampAndSync(path, "path", {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        path: JSON.stringify((path as any).path),
        stroke: strokeColorRef.current,
        strokeWidth: strokeWidthRef.current,
        fill: "transparent",
      });
      useToolStore.getState().setActiveTool("select");
    });

    const handleResize = () => {
      // Close sticky editor on resize
      if (editingStickyRef.current) commitStickyEditRef.current?.();
      canvas.setDimensions({ width: window.innerWidth, height: window.innerHeight });
      canvas.renderAll();
    };
    window.addEventListener("resize", handleResize);

    // Export the whole board (not just the viewport) as a PNG.
    const handleExport = (event: Event) => {
      const items = canvas.getObjects();
      if (items.length === 0) return;
      const zoom = canvas.getZoom();
      const vpt = canvas.viewportTransform;
      const bounds = items.map((o) => o.getBoundingRect());
      const pad = 40;
      const minX = Math.min(...bounds.map((b) => b.left)) - pad;
      const minY = Math.min(...bounds.map((b) => b.top)) - pad;
      const maxX = Math.max(...bounds.map((b) => b.left + b.width)) + pad;
      const maxY = Math.max(...bounds.map((b) => b.top + b.height)) + pad;
      canvas.discardActiveObject();
      const url = canvas.toDataURL({
        format: "png",
        multiplier: Math.min(2 / zoom, 4),
        left: minX * zoom + (vpt?.[4] ?? 0),
        top: minY * zoom + (vpt?.[5] ?? 0),
        width: (maxX - minX) * zoom,
        height: (maxY - minY) * zoom,
      });
      const title = String((event as CustomEvent<{ title?: string }>).detail?.title ?? "board");
      const link = document.createElement("a");
      link.href = url;
      link.download = `${title.replace(/[^\w\- ]+/g, "").trim() || "board"}.png`;
      link.click();
    };
    window.addEventListener(EXPORT_PNG_EVENT, handleExport);

    return () => {
      window.removeEventListener(EXPORT_PNG_EVENT, handleExport);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("resize", handleResize);
      useCanvasStore.getState().setCanvas(null);
      canvas.dispose();
      fabricRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const deleteSelection = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.getActiveObjects().forEach((obj) => {
      const o = obj as unknown as FabricWithData;
      if (o.data?.id) removeObject(o.data.id);
      canvas.remove(obj);
    });
    canvas.discardActiveObject();
    canvas.renderAll();
  }, [removeObject]);

  /** Duplicate from storage (not from Fabric) so the copy is identical for every participant. */
  const duplicateSelection = useCallback(() => {
    const canvas = fabricRef.current;
    const snapshot = syncRef.current.objects;
    if (!canvas || !snapshot) return;
    const selected = new Set(
      canvas
        .getActiveObjects()
        .map((obj) => (obj as unknown as FabricWithData).data?.id)
        .filter((id): id is string => Boolean(id))
    );
    if (selected.size === 0) return;
    // The adapter only exposes iteration, so look the selection up by id here.
    snapshot.forEach((value, id) => {
      if (!selected.has(id)) return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const source = (typeof (value as any)?.toObject === "function" ? (value as any).toObject() : value) as CanvasObject;
      addObject(cloneCanvasObject(source, { id: nanoid() }) as unknown as SyncObject);
    });
  }, [addObject]);

  const handleShortcut = useCallback(
    (action: ShortcutAction) => {
      const canvas = fabricRef.current;
      if (action.type === "toggle-help") {
        setHelpOpen((open) => !open);
        return;
      }
      // While the help dialog is open, only Esc (handled by the dialog) and "?" apply.
      if (helpOpen) return false;
      // Read-only viewers keep help and Esc; every editing shortcut is off.
      if (!canWriteRef.current && action.type !== "escape") return false;

      switch (action.type) {
        case "set-tool":
          useToolStore.getState().setActiveTool(action.tool);
          return;
        case "delete":
          deleteSelection();
          return;
        case "duplicate":
          duplicateSelection();
          return;
        case "undo":
          undo();
          return;
        case "redo":
          redo();
          return;
        case "escape":
          if (editingStickyRef.current) commitStickyEditRef.current?.();
          canvas?.discardActiveObject();
          canvas?.renderAll();
          useToolStore.getState().setActiveTool("select");
          return;
      }
    },
    [helpOpen, deleteSelection, duplicateSelection, undo, redo]
  );

  useKeyboardShortcuts({ onAction: handleShortcut });

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (activeTool === "pen") {
      canvas.isDrawingMode = true;
      if (canvas.freeDrawingBrush) {
        canvas.freeDrawingBrush.color = strokeColor;
        canvas.freeDrawingBrush.width = strokeWidth;
      }
      canvas.selection = false;
    } else {
      canvas.isDrawingMode = false;
      canvas.selection = activeTool === "select";
    }
    canvas.defaultCursor = activeTool === "select" ? "default" : "crosshair";
  }, [activeTool, strokeColor, strokeWidth]);

  // Inbound sync
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !objects) return;

    isSyncingFromRemote.current = true;
    try {
      const allFabricObjs = canvas.getObjects() as unknown as FabricWithData[];
      const currentIds = new Map<string, FabricWithData>(
        allFabricObjs.filter((o) => o.data?.id).map((o) => [o.data!.id, o])
      );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (objects as any).forEach((liveObj: any, id: string) => {
        const plain = (typeof liveObj?.toObject === "function" ? liveObj.toObject() : liveObj) as CanvasObject;
        const existing = currentIds.get(id);

        if (existing) {
          // Never fight the object the user is dragging or resizing right now.
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          if ((canvas as any)._currentTransform?.target === existing) {
            currentIds.delete(id);
            return;
          }
          existing.set({ left: plain.x, top: plain.y, angle: plain.angle });
          // Size and style, so undo/redo and edits from other tabs are fully reflected.
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const editing = (existing as any).isEditing === true;
          if (plain.type === "rectangle") {
            existing.set({
              width: plain.width, height: plain.height, scaleX: 1, scaleY: 1,
              fill: plain.fill, stroke: plain.stroke, strokeWidth: plain.strokeWidth,
            });
          } else if (plain.type === "circle") {
            existing.set({
              radius: plain.radius, scaleX: 1, scaleY: 1,
              fill: plain.fill, stroke: plain.stroke, strokeWidth: plain.strokeWidth,
            });
          } else if (plain.type === "arrow" || plain.type === "path") {
            existing.set({ scaleX: plain.scaleX ?? 1, scaleY: plain.scaleY ?? 1 });
          } else if (plain.type === "text" && !editing) {
            existing.set({ text: String(plain.text ?? ""), scaleX: plain.scaleX ?? 1, scaleY: plain.scaleY ?? 1 });
          }

          // Update sticky note text from remote changes
          if (plain.type === "sticky-note" && editingStickyRef.current?.objectId !== id) {
            const group = existing as unknown as Group;
            const items = group.getObjects?.() ?? [];
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const textObj = items.find((o: any) => o.type === "textbox") as Textbox | undefined;
            if (textObj && plain.text !== undefined) {
              textObj.set({ text: String(plain.text) });
              group.set({ dirty: true });
            }
          }

          existing.setCoords();
          currentIds.delete(id);
        } else {
          const args = getDeserializedFabricArgs(plain);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          let newObj: any = null;

          if (args.type === "rect") {
            newObj = new Rect(args.options as Record<string, unknown>);
          } else if (args.type === "circle") {
            newObj = new Circle(args.options as Record<string, unknown>);
          } else if (args.type === "path" || args.type === "arrow") {
            const { pathData, arrowData, ...rest } = args.options;
            // Pen paths are stored as Fabric's command array (JSON); arrows as an SVG path string.
            let data: unknown = pathData;
            if (typeof pathData === "string" && pathData.trimStart().startsWith("[")) {
              try { data = JSON.parse(pathData); } catch { data = pathData; }
            }
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            newObj = new Path(data as any, rest as Record<string, unknown>);
            if (arrowData) newObj._arrowData = arrowData;
          } else if (args.type === "i-text") {
            const { text, ...rest } = args.options;
            newObj = new IText(String(text ?? ""), rest as Record<string, unknown>);
          } else if (args.type === "sticky-note") {
            const o = args.options;
            const bg = String(o.backgroundColor ?? "#fef08a");
            const w = Number(o.width ?? 200);
            const h = Number(o.height ?? 200);
            const padding = 10;

            const rect = new Rect({
              width: w, height: h,
              fill: bg, rx: 4, ry: 4,
              shadow: new Shadow({ color: "rgba(0,0,0,0.15)", blur: 8, offsetX: 2, offsetY: 2 }),
            });
            const textbox = new Textbox(String(o.text ?? ""), {
              left: padding, top: padding,
              width: w - padding * 2,
              fontSize: Number(o.fontSize ?? 16),
              fill: String(o.textColor ?? "#1e1e1e"),
              fontFamily: "sans-serif",
              editable: true,
              splitByGrapheme: false,
            });
            newObj = new Group([rect, textbox], {
              left: Number(o.left), top: Number(o.top),
              angle: Number(o.angle ?? 0),
              subTargetCheck: true,
            });
          }

          if (newObj) {
            newObj.data = { id, type: plain.type };
            canvas.add(newObj);
          }
        }
      });

      currentIds.forEach((obj) =>
        canvas.remove(obj as unknown as Parameters<typeof canvas.remove>[0])
      );
      canvas.renderAll();
    } finally {
      isSyncingFromRemote.current = false;
    }
  }, [objects]);

  // Viewers can pan and zoom but never select, drag or draw. Runs after the
  // tool effect above so it wins when a shortcut tries to switch tools.
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (canWrite) {
      canvas.skipTargetFind = false;
      return;
    }
    if (activeTool !== "select") {
      useToolStore.getState().setActiveTool("select");
      return;
    }
    canvas.isDrawingMode = false;
    canvas.selection = false;
    canvas.skipTargetFind = true;
    canvas.defaultCursor = "default";
    canvas.discardActiveObject();
    canvas.requestRenderAll();
  }, [canWrite, activeTool]);

  return (
    <div className="w-full h-full relative overflow-hidden">
      <canvas ref={canvasElRef} />
      {editingSticky && (
        <StickyNoteEditor
          editingSticky={editingSticky}
          onTextChange={(newText) =>
            setEditingSticky((prev) => prev ? { ...prev, text: newText } : null)
          }
          onCommit={commitStickyEdit}
        />
      )}
      <LiveCursors />
      <KeyboardShortcutsHelp open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  );
}
