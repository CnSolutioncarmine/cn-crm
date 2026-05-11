import { useState, useCallback } from "react";

/**
 * Hook to track dirty/unsaved state and manage a confirmation dialog.
 * 
 * Usage:
 *   const { isDirty, markDirty, markClean, guardedClose, showDialog, confirmLeave, cancelLeave } = useUnsavedChanges();
 *   
 *   // When user modifies something:
 *   markDirty();
 *   
 *   // When user saves:
 *   markClean();
 *   
 *   // When user tries to close/navigate:
 *   guardedClose(() => closeDialog());
 *   
 *   // Render:
 *   <UnsavedChangesDialog open={showDialog} onStay={cancelLeave} onLeave={confirmLeave} />
 */
export function useUnsavedChanges() {
  const [isDirty, setIsDirty] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const markDirty = useCallback(() => setIsDirty(true), []);
  const markClean = useCallback(() => {
    setIsDirty(false);
    setShowDialog(false);
    setPendingAction(null);
  }, []);

  const guardedClose = useCallback((action: () => void) => {
    if (isDirty) {
      setPendingAction(() => action);
      setShowDialog(true);
    } else {
      action();
    }
  }, [isDirty]);

  const confirmLeave = useCallback(() => {
    setShowDialog(false);
    setIsDirty(false);
    pendingAction?.();
    setPendingAction(null);
  }, [pendingAction]);

  const cancelLeave = useCallback(() => {
    setShowDialog(false);
    setPendingAction(null);
  }, []);

  return {
    isDirty,
    markDirty,
    markClean,
    guardedClose,
    showDialog,
    confirmLeave,
    cancelLeave,
  };
}
