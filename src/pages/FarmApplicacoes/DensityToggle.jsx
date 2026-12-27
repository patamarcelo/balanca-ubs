import { Button, Tooltip } from "@mui/material";

export default function DensityToggle({ density }) {
  if (!density?.available) return null;
  const { compact, toggle } = density;
  return (
    <Tooltip title={compact ? "Escala compacta · voltar a 100%" : "Escala normal · reduzir a 80%"}>
      <Button
        variant={compact ? "outlined" : "text"}
        size="small"
        aria-label="Modo compacto da interface"
        aria-pressed={compact}
        onClick={toggle}
        sx={{ minWidth: 48, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}
      >
        {compact ? "80%" : "100%"}
      </Button>
    </Tooltip>
  );
}
