import { useEffect } from "react";

const APP_CACHE_VERSION = "2026-05-01-role-gated-dashboard-v1";
const CACHE_VERSION_KEY = "rc_app_cache_version";

export function CacheBuster() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const current = window.localStorage.getItem(CACHE_VERSION_KEY);
    if (current === APP_CACHE_VERSION) return;

    if ("caches" in window) {
      window.caches
        .keys()
        .then((keys) => Promise.all(keys.map((key) => window.caches.delete(key))))
        .catch(() => {});
    }

    window.sessionStorage.clear();
    window.localStorage.setItem(CACHE_VERSION_KEY, APP_CACHE_VERSION);
  }, []);

  return null;
}
