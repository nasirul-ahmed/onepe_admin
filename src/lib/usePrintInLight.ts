import { useEffect } from "react";
import { COLOR_SCHEME_ATTRIBUTE } from "../theme";

/** Paper is white: print in the light theme even when the screen is dark, then switch back. */
export function usePrintInLight() {
  useEffect(() => {
    const root = document.documentElement;
    let onScreen: string | null = null;
    const before = () => {
      onScreen ??= root.getAttribute(COLOR_SCHEME_ATTRIBUTE);
      root.setAttribute(COLOR_SCHEME_ATTRIBUTE, "light");
    };
    const after = () => {
      if (onScreen) root.setAttribute(COLOR_SCHEME_ATTRIBUTE, onScreen);
      onScreen = null;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      after();
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
}
