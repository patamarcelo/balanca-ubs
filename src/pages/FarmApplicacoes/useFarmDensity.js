import { useEffect, useLayoutEffect, useState } from "react";
import { useMediaQuery } from "@mui/material";

export const DENSITY_SCALE = 0.8;
export const FARM_DENSITY_STORAGE_KEY = "farmApplicacoes:density:v1";
export const FARM_DESKTOP_QUERY = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";

// Match the usable CSS layout width of an 80% browser zoom on desktop.
// Keep the existing, unscaled theme on touch devices and in normal mode.
export const COMPACT_BREAKPOINTS = {
  xs: 0,
  sm: 600 * DENSITY_SCALE,
  md: 900 * DENSITY_SCALE,
  lg: 1200 * DENSITY_SCALE,
  xl: 1536 * DENSITY_SCALE
};

function readPreference() {
  try {
    return localStorage.getItem(FARM_DENSITY_STORAGE_KEY) === "normal"
      ? "normal"
      : "compact";
  } catch {
    return "compact";
  }
}

export default function useFarmDensity() {
  const desktop = useMediaQuery(FARM_DESKTOP_QUERY, { noSsr: true });
  const supported = typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" && CSS.supports("zoom", String(DENSITY_SCALE));
  const available = desktop && supported;
  const [preference, setPreference] = useState(readPreference);
  const compact = available && preference === "compact";

  // The application root is zoomed, not body/html. MUI portals are attached to
  // body and retain their viewport coordinate system for anchored menus/dialogs.
  useLayoutEffect(() => {
    if (!compact) return undefined;
    const root = document.getElementById("root");
    if (!root) return undefined;
    const previous = root.getAttribute("data-farm-density");
    root.setAttribute("data-farm-density", "compact");
    return () => {
      if (previous === null) root.removeAttribute("data-farm-density");
      else root.setAttribute("data-farm-density", previous);
    };
  }, [compact]);

  useEffect(() => {
    try {
      localStorage.setItem(FARM_DENSITY_STORAGE_KEY, preference);
    } catch {
      // Keep the current preference even if storage is unavailable.
    }
  }, [preference]);

  return {
    available,
    compact,
    toggle: () => setPreference(value => value === "compact" ? "normal" : "compact")
  };
}
