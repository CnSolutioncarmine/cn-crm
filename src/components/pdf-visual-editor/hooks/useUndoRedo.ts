import { useState, useCallback, useRef, useEffect } from "react";
import { Canvas } from "fabric";
import { UndoManager } from "../utils/undoManager";

export function useUndoRedo(canvas: Canvas | null) {
  const managerRef = useRef<UndoManager>(new UndoManager());
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const isRestoringRef = useRef(false);

  useEffect(() => {
    managerRef.current = new UndoManager(() => {
      setCanUndo(managerRef.current.canUndo);
      setCanRedo(managerRef.current.canRedo);
    });
  }, []);

  const saveSnapshot = useCallback(() => {
    if (!canvas || isRestoringRef.current) return;
    const json = JSON.stringify(canvas.toJSON());
    managerRef.current.saveState(json);
  }, [canvas]);

  const undo = useCallback(() => {
    if (!canvas) return;
    const state = managerRef.current.undo();
    if (state) {
      isRestoringRef.current = true;
      canvas.loadFromJSON(JSON.parse(state)).then(() => {
        canvas.renderAll();
        isRestoringRef.current = false;
      });
    }
  }, [canvas]);

  const redo = useCallback(() => {
    if (!canvas) return;
    const state = managerRef.current.redo();
    if (state) {
      isRestoringRef.current = true;
      canvas.loadFromJSON(JSON.parse(state)).then(() => {
        canvas.renderAll();
        isRestoringRef.current = false;
      });
    }
  }, [canvas]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [undo, redo]);

  return { saveSnapshot, undo, redo, canUndo, canRedo };
}
