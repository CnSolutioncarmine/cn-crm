import { useEffect, useCallback, useSyncExternalStore, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useIsTablet } from './use-tablet';

interface SidebarPreferences {
  isCollapsed: boolean;
  expandedGroups: string[];
  favoriteItems: string[];
  recentItems: string[];
}

const STORAGE_KEY = 'sidebar-preferences';
const MAX_RECENT_ITEMS = 5;

const defaultPreferences: SidebarPreferences = {
  isCollapsed: false,
  expandedGroups: [],
  favoriteItems: [],
  recentItems: [],
};

// Cached preferences to avoid creating new objects on every getSnapshot call
let cachedPreferences: SidebarPreferences = defaultPreferences;
let isInitialized = false;

function initializeCache() {
  if (isInitialized) return;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      cachedPreferences = { ...defaultPreferences, ...JSON.parse(stored) };
    }
  } catch (e) {
    console.error('Error loading sidebar preferences:', e);
  }
  isInitialized = true;
}

// Create a simple event emitter for cross-component sync
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): SidebarPreferences {
  initializeCache();
  return cachedPreferences;
}

function setPreferencesInStorage(updater: (prev: SidebarPreferences) => SidebarPreferences) {
  const current = cachedPreferences;
  const next = updater(current);
  
  // Only update if something actually changed
  if (JSON.stringify(current) === JSON.stringify(next)) {
    return;
  }
  
  cachedPreferences = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (e) {
    console.error('Error saving sidebar preferences:', e);
  }
  emitChange();
}

export function useSidebarPreferences() {
  const location = useLocation();
  const lastTrackedPath = useRef<string | null>(null);
  const isTablet = useIsTablet();
  const savedDesktopPref = useRef<boolean | null>(null);
  
  // Use useSyncExternalStore for cross-component sync
  const preferences = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  // Auto-collapse sidebar on tablet, restore on desktop
  useEffect(() => {
    if (isTablet) {
      // Save current pref before forcing collapse
      if (savedDesktopPref.current === null) {
        savedDesktopPref.current = preferences.isCollapsed;
      }
      if (!preferences.isCollapsed) {
        setPreferencesInStorage(prev => ({ ...prev, isCollapsed: true }));
      }
    } else {
      // Restore saved pref when leaving tablet
      if (savedDesktopPref.current !== null) {
        const restore = savedDesktopPref.current;
        savedDesktopPref.current = null;
        setPreferencesInStorage(prev => ({ ...prev, isCollapsed: restore }));
      }
    }
  }, [isTablet]);

  // Track recent items on navigation
  useEffect(() => {
    const path = location.pathname;
    
    // Don't track auth pages or the same page twice
    if (path === '/auth' || lastTrackedPath.current === path) return;
    
    lastTrackedPath.current = path;
    
    // Use setTimeout to avoid synchronous state update during render
    const timeoutId = setTimeout(() => {
      setPreferencesInStorage(prev => {
        if (prev.recentItems[0] === path) return prev;
        const newRecent = [path, ...prev.recentItems.filter(p => p !== path)].slice(0, MAX_RECENT_ITEMS);
        return { ...prev, recentItems: newRecent };
      });
    }, 0);
    
    return () => clearTimeout(timeoutId);
  }, [location.pathname]);

  const setCollapsed = useCallback((collapsed: boolean) => {
    setPreferencesInStorage(prev => ({ ...prev, isCollapsed: collapsed }));
  }, []);

  const toggleCollapsed = useCallback(() => {
    setPreferencesInStorage(prev => ({ ...prev, isCollapsed: !prev.isCollapsed }));
  }, []);

  const setExpandedGroups = useCallback((groups: string[]) => {
    setPreferencesInStorage(prev => ({ ...prev, expandedGroups: groups }));
  }, []);

  const toggleGroup = useCallback((groupLabel: string) => {
    setPreferencesInStorage(prev => ({
      ...prev,
      expandedGroups: prev.expandedGroups.includes(groupLabel)
        ? prev.expandedGroups.filter(g => g !== groupLabel)
        : [...prev.expandedGroups, groupLabel]
    }));
  }, []);

  const addFavorite = useCallback((href: string) => {
    setPreferencesInStorage(prev => ({
      ...prev,
      favoriteItems: prev.favoriteItems.includes(href)
        ? prev.favoriteItems
        : [...prev.favoriteItems, href]
    }));
  }, []);

  const removeFavorite = useCallback((href: string) => {
    setPreferencesInStorage(prev => ({
      ...prev,
      favoriteItems: prev.favoriteItems.filter(f => f !== href)
    }));
  }, []);

  const toggleFavorite = useCallback((href: string) => {
    setPreferencesInStorage(prev => ({
      ...prev,
      favoriteItems: prev.favoriteItems.includes(href)
        ? prev.favoriteItems.filter(f => f !== href)
        : [...prev.favoriteItems, href]
    }));
  }, []);

  const isFavorite = useCallback((href: string) => {
    return preferences.favoriteItems.includes(href);
  }, [preferences.favoriteItems]);

  const clearRecentItems = useCallback(() => {
    setPreferencesInStorage(prev => ({ ...prev, recentItems: [] }));
  }, []);

  return {
    isCollapsed: preferences.isCollapsed,
    expandedGroups: preferences.expandedGroups,
    favoriteItems: preferences.favoriteItems,
    recentItems: preferences.recentItems,
    setCollapsed,
    toggleCollapsed,
    setExpandedGroups,
    toggleGroup,
    addFavorite,
    removeFavorite,
    toggleFavorite,
    isFavorite,
    clearRecentItems,
  };
}
