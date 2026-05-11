import { useEffect, useState, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";

/**
 * Hook that guards against accidental navigation when there are unsaved changes.
 */
export function useNavigationGuard(isDirty: boolean) {
  const [showDialog, setShowDialog] = useState(false);
  const pendingPath = useRef<string | null>(null);
  const location = useLocation();
  const bypassRef = useRef(false);

  // Intercept pushState (used by react-router navigate)
  useEffect(() => {
    if (!isDirty) return;

    const origPushState = history.pushState.bind(history);

    history.pushState = function (data, unused, url) {
      if (bypassRef.current) {
        origPushState(data, unused, url);
        return;
      }
      if (url && typeof url === "string") {
        const newPath = new URL(url, window.location.origin).pathname;
        if (newPath !== location.pathname) {
          pendingPath.current = newPath;
          setShowDialog(true);
          return;
        }
      }
      origPushState(data, unused, url);
    };

    return () => {
      history.pushState = origPushState;
    };
  }, [isDirty, location.pathname]);

  // Handle browser back/forward buttons
  useEffect(() => {
    if (!isDirty) return;

    const handlePopState = () => {
      if (bypassRef.current) return;
      window.history.pushState(null, "", location.pathname + location.search);
      pendingPath.current = null;
      setShowDialog(true);
    };

    window.history.pushState(null, "", location.pathname + location.search);
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [isDirty, location.pathname, location.search]);

  // Guard browser tab close / reload
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const confirmLeave = useCallback(() => {
    setShowDialog(false);
    bypassRef.current = true;
    const target = pendingPath.current;
    pendingPath.current = null;

    // Use setTimeout to ensure state is settled before navigating
    setTimeout(() => {
      if (target) {
        window.location.href = target;
      } else {
        window.history.back();
      }
    }, 0);
  }, []);

  const cancelLeave = useCallback(() => {
    setShowDialog(false);
    pendingPath.current = null;
  }, []);

  return { showDialog, confirmLeave, cancelLeave };
}
