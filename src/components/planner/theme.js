import { createTheme } from "@mui/material/styles";
import { tokens } from "../../theme";

// Local theme: the global primary color is a dark background token.
// Keep the existing app mode, but use semantic, readable colors for Planner controls.
export function createPlannerTheme(parentTheme) {
  const dark = parentTheme.palette.mode === "dark";
  const colors = tokens(parentTheme.palette.mode);
  const surface = dark ? "#1b3448" : "#ffffff";
  const background = dark ? "#132b3d" : "#f1f6f8";
  const text = dark ? "#f3f8fc" : "#182f40";
  const muted = dark ? "#b9cedc" : "#465e70";
  const border = dark ? "#526f83" : "#b8cad5";
  const accent = dark ? colors.greenAccent[300] : colors.greenAccent[200];
  const contrastText = dark ? "#102b27" : "#ffffff";
  const selected = dark ? "#254e57" : "#e1f2eb";
  const disabledText = dark ? "#9eb1bf" : "#657987";
  const disabledBg = dark ? "#304657" : "#e1e9ee";

  return createTheme(parentTheme, {
    palette: {
      primary: { main: accent, light: dark ? "#b7ebde" : "#3da58a", dark: dark ? "#70d8bd" : "#174339", contrastText },
      secondary: { main: dark ? "#a0c8e1" : "#0e5e91", contrastText: dark ? "#102b3d" : "#fff" },
      success: { main: dark ? "#a5e2a9" : "#28743d", contrastText: dark ? "#16341c" : "#fff" },
      info: { main: dark ? "#a0c8e1" : "#0e5e91", contrastText: dark ? "#102b3d" : "#fff" },
      background: { default: background, paper: surface },
      text: { primary: text, secondary: muted, disabled: disabledText },
      divider: border,
      action: { active: muted, selected, hover: dark ? "#294559" : "#e8f0f4", disabled: disabledText, disabledBackground: disabledBg },
    },
    typography: {
      fontSize: 13,
      body1: { fontSize: "0.95rem" },
      body2: { fontSize: "0.875rem" },
      caption: { fontSize: "0.8rem" },
      button: { fontWeight: 600 },
    },
    components: {
      MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
      MuiOutlinedInput: { styleOverrides: { root: {
        backgroundColor: surface,
        "& .MuiOutlinedInput-notchedOutline": { borderColor: border },
        "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: muted },
        "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: accent },
        "&.Mui-disabled .MuiOutlinedInput-notchedOutline": { borderColor: border },
      } } },
      MuiInputLabel: { styleOverrides: { root: { color: muted } } },
      MuiButton: { styleOverrides: { root: {
        textTransform: "none", minHeight: 36,
        "&.Mui-disabled": { color: disabledText },
      }, contained: {
        "&.Mui-disabled": { backgroundColor: disabledBg, color: disabledText },
      }, outlined: {
        "&.Mui-disabled": { borderColor: border, color: disabledText },
      } } },
      MuiCheckbox: { styleOverrides: { root: {
        color: muted,
        "&.Mui-checked": { color: accent },
        "&.Mui-disabled": { color: disabledText },
      } } },
      MuiToggleButton: { styleOverrides: { root: {
        textTransform: "none", color: text, borderColor: border, backgroundColor: surface,
        "&.Mui-selected, &.Mui-selected:hover": { color: contrastText, backgroundColor: accent },
        "&.Mui-disabled": { color: disabledText, borderColor: border },
      } } },
      MuiChip: { styleOverrides: { root: { fontWeight: 600 }, filledDefault: { backgroundColor: selected, color: text } } },
      MuiAlert: { styleOverrides: { standardInfo: { backgroundColor: dark ? "#254558" : "#e3f1fa", color: text }, standardError: { backgroundColor: dark ? "#542e36" : "#fce9e8", color: text } } },
      MuiDialogTitle: { styleOverrides: { root: { fontWeight: 700 } } },
    },
  });
}
