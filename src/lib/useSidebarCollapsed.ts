import { useMediaQuery, useTheme } from "@mui/material";
import { useState } from "react";

const STORAGE_KEY = "onepe-admin.sidebar";

function savedChoice(): boolean | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === null ? null : saved === "collapsed";
  } catch {
    return null; // storage blocked: the sidebar still works, the choice just isn't remembered
  }
}

/** Whether the docked sidebar is folded. Until someone chooses, it is folded on tablets and open on larger screens. */
export function useSidebarCollapsed(): [collapsed: boolean, toggle: () => void] {
  const roomy = useMediaQuery(useTheme().breakpoints.up("lg"));
  const [choice, setChoice] = useState(savedChoice);
  const collapsed = choice ?? !roomy;
  const toggle = () => {
    setChoice(!collapsed);
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? "open" : "collapsed");
    } catch {
      // see savedChoice
    }
  };
  return [collapsed, toggle];
}
