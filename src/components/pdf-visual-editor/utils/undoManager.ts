export class UndoManager {
  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private maxHistory = 50;
  private _onChange?: () => void;

  constructor(onChange?: () => void) {
    this._onChange = onChange;
  }

  saveState(json: string) {
    this.undoStack.push(json);
    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this._onChange?.();
  }

  undo(): string | null {
    if (this.undoStack.length <= 1) return null;
    const current = this.undoStack.pop()!;
    this.redoStack.push(current);
    this._onChange?.();
    return this.undoStack[this.undoStack.length - 1] ?? null;
  }

  redo(): string | null {
    if (this.redoStack.length === 0) return null;
    const state = this.redoStack.pop()!;
    this.undoStack.push(state);
    this._onChange?.();
    return state;
  }

  get canUndo() {
    return this.undoStack.length > 1;
  }

  get canRedo() {
    return this.redoStack.length > 0;
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
    this._onChange?.();
  }
}
