/**
 * Pure viewport maths for the board canvas: zoom clamping, stepping and
 * "fit to content". Nothing here touches Fabric; the canvas component maps
 * these results onto `canvas.viewportTransform`.
 */

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 10;
/** Multiplicative step used by the zoom in/out buttons. */
export const ZOOM_STEP = 1.25;
/** Space kept between the content and the viewport edge when fitting. */
export const FIT_PADDING = 48;

/** Axis-aligned box in scene (unzoomed canvas) coordinates. */
export interface Bounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Visible area of the canvas element, in screen pixels. */
export interface ViewportSize {
  width: number;
  height: number;
}

/**
 * Uniform zoom plus translation. Maps to Fabric's
 * `viewportTransform = [zoom, 0, 0, zoom, x, y]`.
 */
export interface ViewportTransform {
  zoom: number;
  x: number;
  y: number;
}

export function clampZoom(zoom: number, min = MIN_ZOOM, max = MAX_ZOOM): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(Math.max(zoom, min), max);
}

/** Zoom one step in (`direction > 0`) or out (`direction < 0`), clamped to the allowed range. */
export function stepZoom(zoom: number, direction: 1 | -1, step = ZOOM_STEP): number {
  const next = direction > 0 ? zoom * step : zoom / step;
  // Round so repeated steps land on stable values (1 -> 1.25 -> 1.5625...) rather than drifting.
  return clampZoom(Number(next.toFixed(4)));
}

/** "125%" style label for the zoom indicator. */
export function formatZoom(zoom: number): string {
  return `${Math.round(zoom * 100)}%`;
}

/** Smallest box containing every rect, or `null` when there is nothing to contain. */
export function unionBounds(rects: readonly Bounds[]): Bounds | null {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;

  for (const r of rects) {
    if (![r.left, r.top, r.width, r.height].every(Number.isFinite)) continue;
    left = Math.min(left, r.left);
    top = Math.min(top, r.top);
    right = Math.max(right, r.left + r.width);
    bottom = Math.max(bottom, r.top + r.height);
  }

  if (!Number.isFinite(left)) return null;
  return { left, top, width: right - left, height: bottom - top };
}

export interface FitToContentOptions {
  padding?: number;
  minZoom?: number;
  maxZoom?: number;
}

/**
 * Transform that shows `bounds` as large as possible, centred, with `padding`
 * screen pixels of breathing room. An empty board resets to 100% at the origin.
 */
export function fitToContent(
  bounds: Bounds | null,
  viewport: ViewportSize,
  { padding = FIT_PADDING, minZoom = MIN_ZOOM, maxZoom = MAX_ZOOM }: FitToContentOptions = {}
): ViewportTransform {
  if (!bounds) return { zoom: 1, x: 0, y: 0 };

  // Degenerate content (a single point, a horizontal line) still needs a finite zoom.
  const contentWidth = Math.max(bounds.width, 1);
  const contentHeight = Math.max(bounds.height, 1);
  const availableWidth = Math.max(viewport.width - padding * 2, 1);
  const availableHeight = Math.max(viewport.height - padding * 2, 1);

  const zoom = clampZoom(
    Math.min(availableWidth / contentWidth, availableHeight / contentHeight),
    minZoom,
    maxZoom
  );

  return {
    zoom,
    x: (viewport.width - contentWidth * zoom) / 2 - bounds.left * zoom,
    y: (viewport.height - contentHeight * zoom) / 2 - bounds.top * zoom,
  };
}

/**
 * Change zoom while keeping the scene point under `anchor` (screen pixels)
 * fixed, which is what makes zooming feel attached to the cursor or the
 * viewport centre rather than the origin.
 */
export function zoomAroundPoint(
  current: ViewportTransform,
  anchor: { x: number; y: number },
  nextZoom: number
): ViewportTransform {
  const zoom = clampZoom(nextZoom);
  const ratio = zoom / current.zoom;
  return {
    zoom,
    x: anchor.x - (anchor.x - current.x) * ratio,
    y: anchor.y - (anchor.y - current.y) * ratio,
  };
}

/** Fabric's 6-element matrix form of a uniform zoom + translation. */
export function toViewportMatrix(t: ViewportTransform): [number, number, number, number, number, number] {
  return [t.zoom, 0, 0, t.zoom, t.x, t.y];
}
