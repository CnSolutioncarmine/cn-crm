import { Canvas, FabricObject, Line, Point } from "fabric";

const GRID_SIZE = 10; // px per grid cell
const SNAP_THRESHOLD = 5;

export function initCanvas(canvasEl: HTMLCanvasElement, width: number, height: number): Canvas {
  const canvas = new Canvas(canvasEl, {
    width,
    height,
    backgroundColor: "#ffffff",
    selection: true,
    preserveObjectStacking: true,
  });

  canvas.renderAll();
  return canvas;
}

export function drawGrid(canvas: Canvas, show: boolean) {
  // Remove existing grid lines
  const objects = canvas.getObjects().filter((o: FabricObject) => (o as any).__isGrid);
  objects.forEach(o => canvas.remove(o));

  if (!show) {
    canvas.renderAll();
    return;
  }

  const w = canvas.getWidth();
  const h = canvas.getHeight();

  for (let x = GRID_SIZE; x < w; x += GRID_SIZE) {
    const line = new Line([x, 0, x, h], {
      stroke: "#e5e5e5",
      strokeWidth: x % (GRID_SIZE * 5) === 0 ? 0.5 : 0.25,
      selectable: false,
      evented: false,
      excludeFromExport: true,
    });
    (line as any).__isGrid = true;
    canvas.add(line);
    canvas.sendObjectToBack(line);
  }

  for (let y = GRID_SIZE; y < h; y += GRID_SIZE) {
    const line = new Line([0, y, w, y], {
      stroke: "#e5e5e5",
      strokeWidth: y % (GRID_SIZE * 5) === 0 ? 0.5 : 0.25,
      selectable: false,
      evented: false,
      excludeFromExport: true,
    });
    (line as any).__isGrid = true;
    canvas.add(line);
    canvas.sendObjectToBack(line);
  }

  canvas.renderAll();
}

export function enableSnap(canvas: Canvas, enabled: boolean) {
  if (!enabled) return;

  canvas.on("object:moving", (e) => {
    const obj = e.target;
    if (!obj) return;

    const left = obj.left ?? 0;
    const top = obj.top ?? 0;

    if (Math.abs(left % GRID_SIZE) < SNAP_THRESHOLD) {
      obj.set("left", Math.round(left / GRID_SIZE) * GRID_SIZE);
    }
    if (Math.abs(top % GRID_SIZE) < SNAP_THRESHOLD) {
      obj.set("top", Math.round(top / GRID_SIZE) * GRID_SIZE);
    }
  });
}

export function alignObjects(canvas: Canvas, alignment: "left" | "center" | "right" | "top" | "middle" | "bottom") {
  const activeObjects = canvas.getActiveObjects();
  if (activeObjects.length < 2) return;

  const bounds = activeObjects.reduce(
    (acc, obj) => ({
      minX: Math.min(acc.minX, obj.left ?? 0),
      maxX: Math.max(acc.maxX, (obj.left ?? 0) + (obj.width ?? 0) * (obj.scaleX ?? 1)),
      minY: Math.min(acc.minY, obj.top ?? 0),
      maxY: Math.max(acc.maxY, (obj.top ?? 0) + (obj.height ?? 0) * (obj.scaleY ?? 1)),
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
  );

  activeObjects.forEach((obj) => {
    const w = (obj.width ?? 0) * (obj.scaleX ?? 1);
    const h = (obj.height ?? 0) * (obj.scaleY ?? 1);

    switch (alignment) {
      case "left":
        obj.set("left", bounds.minX);
        break;
      case "center":
        obj.set("left", (bounds.minX + bounds.maxX) / 2 - w / 2);
        break;
      case "right":
        obj.set("left", bounds.maxX - w);
        break;
      case "top":
        obj.set("top", bounds.minY);
        break;
      case "middle":
        obj.set("top", (bounds.minY + bounds.maxY) / 2 - h / 2);
        break;
      case "bottom":
        obj.set("top", bounds.maxY - h);
        break;
    }
    obj.setCoords();
  });

  canvas.renderAll();
}

// A4 at 96 DPI → 794 x 1123 px
export const PAGE_FORMATS = {
  a4: { width: 794, height: 1123 },
  a3: { width: 1123, height: 1587 },
  letter: { width: 816, height: 1056 },
} as const;

export type PageFormat = keyof typeof PAGE_FORMATS;

export function getPageDimensions(format: PageFormat, orientation: "portrait" | "landscape") {
  const dims = PAGE_FORMATS[format];
  return orientation === "landscape"
    ? { width: dims.height, height: dims.width }
    : dims;
}

export const GRID_SIZE_PX = GRID_SIZE;
