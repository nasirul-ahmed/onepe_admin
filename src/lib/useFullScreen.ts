import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
};

/** The browser's full screen for the whole app. Read from the browser, because Escape also ends it. */
export function useFullScreen() {
  const active = useSyncExternalStore(subscribe, () => document.fullscreenElement !== null);
  const toggle = () => {
    const change = active ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(() => undefined); // the browser may refuse; the page then simply stays as it is
  };
  // iPhones don't offer it to web pages.
  return { supported: document.fullscreenEnabled === true, active, toggle };
}
