import { Box, Button, Collapse, Typography, useMediaQuery } from "@mui/material";
import { useLayoutEffect, useRef } from "react";
import AddIcon from "@mui/icons-material/Add";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";

export function NewProgressButton({ onClick }) {
  return (
    <Button className="farm-new-progress" size="small" variant="contained" color="primary"
      startIcon={<AddIcon />} onClick={onClick} aria-label="Nova progressão">
      <span className="farm-ap-label-wide">Nova progressão</span>
      <span className="farm-phone-only farm-ap-label-short">Progressão</span>
    </Button>
  );
}

export function TableProgress({ pct, color = "#245783", completeColor = "#27804e" }) {
  const actual = Number.isFinite(Number(pct)) ? Number(pct) : 0;
  const filled = Math.max(0, Math.min(100, actual));
  const label = actual.toLocaleString("pt-BR", { maximumFractionDigits: 0 }) + "%";
  return (
    <Box className="farm-table-progress" role="progressbar" aria-label="Progresso"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={filled} aria-valuetext={label}
      sx={{ display: "flex", alignItems: "center", justifyContent: "center",
        gap: .6, width: "100%", maxWidth: 116, mx: "auto", minWidth: 0 }}>
      <Box aria-hidden="true" sx={{ flex: 1, minWidth: 24, height: 6, borderRadius: 999,
        bgcolor: "#e1e7ed", overflow: "hidden" }}>
        <Box sx={{ width: filled + "%", height: "100%", borderRadius: 999,
          bgcolor: Math.abs(actual - 100) < 1e-8 ? completeColor : color }} />
      </Box>
      <Typography component="span" sx={{ fontSize: 12, fontWeight: 700, lineHeight: 1.15,
        minWidth: 32, whiteSpace: "nowrap", textAlign: "right",
        fontVariantNumeric: "tabular-nums" }}>{label}</Typography>
    </Box>
  );
}

export function DetailExpandButton({ expanded, onClick, expandLabel, collapseLabel, controls, className, sx }) {
  return <Button className={className} size="small" variant="outlined"
    endIcon={expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
    aria-expanded={expanded} aria-controls={controls} onClick={onClick}
    sx={{ minHeight: 30, ...sx }}>
    {expanded ? collapseLabel : expandLabel}
  </Button>;
}

export function DetailCollapse({ open, id, children }) {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)", { noSsr: true });
  return <Box id={id} sx={{ minWidth: 0 }}>
    <Collapse in={open} timeout={reducedMotion ? 0 : 240} mountOnEnter unmountOnExit>
      {children}
    </Collapse>
  </Box>;
}

// Keep all rows in the same semantic table, including its total row. Animate
// the container's measured height when switching between the preview/full list.
// offsetHeight is in CSS layout pixels, so it also works with the desktop zoom.
export function useTableHeightAnimation(expanded, scope) {
  const ref = useRef(null);
  const from = useRef(null);
  const animation = useRef(null);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)", { noSsr: true });
  const captureHeight = () => {
    from.current = reducedMotion ? null : ref.current?.offsetHeight ?? null;
    animation.current?.cancel();
    animation.current = null;
  };
  useLayoutEffect(() => {
    const element = ref.current;
    const before = from.current;
    from.current = null;
    if (!element || before == null || reducedMotion || typeof element.animate !== "function") return undefined;
    const after = element.offsetHeight;
    if (before === after) return undefined;
    const transition = element.animate(
      [{ height: before + "px" }, { height: after + "px" }],
      { duration: 240, easing: "ease-in-out" }
    );
    animation.current = transition;
    return () => { transition.cancel(); if (animation.current === transition) animation.current = null; };
  }, [expanded, scope, reducedMotion]);
  return { ref, captureHeight };
}
