"use client";

import { useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";

interface NetworkStatus {
  /** Whether the browser is currently online */
  isOnline: boolean;
  /** True briefly after reconnecting (cleared after 4s) */
  wasOffline: boolean;
}

function subscribeNetwork(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}

export function useNetworkStatus(): NetworkStatus {
  const isOnline = useSyncExternalStore(subscribeNetwork, () => navigator.onLine, () => true);
  const [wasOffline, setWasOffline] = useState(false);
  const wasOfflineRef = useRef(false);

  const handleOnline = useCallback(() => {
    if (wasOfflineRef.current) {
      setWasOffline(true);
      // Clear the "back online" state after 4 seconds
      const timer = setTimeout(() => setWasOffline(false), 4000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleOffline = useCallback(() => {
    wasOfflineRef.current = true;
  }, []);

  useEffect(() => {
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [handleOnline, handleOffline]);

  return { isOnline, wasOffline };
}
