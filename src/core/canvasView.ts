export interface Pan {
  x: number;
  y: number;
}

/** The drawing area of the curriculum graph, in SVG units. */
export const CANVAS = { width: 1050, height: 580 } as const;

const ZOOM = { min: 0.65, max: 1.45 } as const;

/** SVG units per screen pixel for a canvas shown at this size (the picture keeps its proportions). */
export function unitsPerPixel(shown: { width: number; height: number }): number {
  const scale = Math.min(shown.width / CANVAS.width, shown.height / CANVAS.height);
  return scale > 0 ? 1 / scale : 1;
}

/** Changes the zoom and keeps the middle of the canvas where it is. */
export function zoomBy(view: { zoom: number; pan: Pan }, step: number): { zoom: number; pan: Pan } {
  const zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, Number((view.zoom + step).toFixed(2))));
  const keep = (center: number, pan: number) => center - ((center - pan) * zoom) / view.zoom;
  return { zoom, pan: { x: keep(CANVAS.width / 2, view.pan.x), y: keep(CANVAS.height / 2, view.pan.y) } };
}
