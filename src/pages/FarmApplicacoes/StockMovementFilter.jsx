import { Box, Button, TextField } from "@mui/material";
import { compactInputSx, compactButtonSx } from "./stockTableStyles";
import ListAltOutlinedIcon from "@mui/icons-material/ListAltOutlined";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
const choices = [
  {
    value: "all",
    label: "Todos",
    icon: ListAltOutlinedIcon,
    fg: "#245783",
    bg: "#eaf2fb",
    border: "#92aecb"
  },
  {
    value: "in",
    label: "Entrada",
    icon: ArrowDownwardIcon,
    fg: "#267343",
    bg: "#e6f4ea",
    border: "#90bc9b"
  },
  {
    value: "out",
    label: "Saída",
    icon: ArrowUpwardIcon,
    fg: "#b32626",
    bg: "#fce8e8",
    border: "#dba4a4"
  }
];
export default function StockMovementFilter({
  value,
  onChange,
  start = "",
  end = "",
  onStartChange,
  onEndChange,
  onClear
}) {
  const invalid = !!start && !!end && start > end;
  const dateSx = {
    ...compactInputSx,
    flex: { xs: "1 1 120px", sm: "0 0 145px" },
    width: { xs: "auto", sm: 145 },
    minWidth: 0,
    bgcolor: "#fff",
    "& .MuiOutlinedInput-root": {
      ...compactInputSx["& .MuiOutlinedInput-root"],
      minHeight: 32
    }
  };
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        columnGap: "4px",
        rowGap: 1.25,
        minWidth: 0,
        mb: 1
      }}
    >
      <Box
        role="group"
        aria-label="Filtrar direção das movimentações"
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(3,minmax(0,1fr))",
          gap: 0.75,
          width: { xs: "100%", sm: 315 },
          flexShrink: 0
        }}
      >
        {choices.map(({ value: key, label, icon: Icon, fg, bg, border }) => {
          const active = value === key;
          return (
            <Button
              key={key}
              type="button"
              size="small"
              variant="outlined"
              aria-pressed={active}
              onClick={() => onChange(key)}
              startIcon={<Icon />}
              sx={{
                minWidth: 0,
                minHeight: 32,
                px: { xs: 0.5, sm: 1 },
                fontSize: 12,
                fontWeight: active ? 750 : 550,
                whiteSpace: "nowrap",
                textTransform: "none",
                color: fg,
                bgcolor: active ? bg : "#fff",
                borderColor: active ? border : "#d5dfe8",
                boxShadow: active ? "inset 0 0 0 1px " + border : "none",
                "&:hover": { bgcolor: bg, borderColor: border },
                "& .MuiButton-startIcon": { mr: 0.5, ml: 0 },
                "& .MuiButton-startIcon > svg": { fontSize: 16 }
              }}
            >
              {label}
            </Button>
          );
        })}
      </Box>
      <Box
        role="group"
        aria-label="Filtrar período de movimentações"
        sx={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 0.75,
          width: { xs: "100%", sm: "auto" },
          flex: { xs: "1 1 100%", sm: "0 0 auto" },
          minWidth: 0,
          marginLeft: 5
        }}
      >
        <TextField
          size="small"
          sx={dateSx}
          type="date"
          label="De"
          value={start}
          onChange={(e) => onStartChange(e.target.value)}
          InputLabelProps={{ shrink: true }}
          inputProps={{ "aria-label": "Data inicial" }}
          error={invalid}
        />
        <TextField
          size="small"
          sx={dateSx}
          type="date"
          label="Até"
          value={end}
          onChange={(e) => onEndChange(e.target.value)}
          InputLabelProps={{ shrink: true }}
          inputProps={{ "aria-label": "Data final" }}
          error={invalid}
        />
        {
          (start || end) &&
          <Button
            size="small"
            color="warning"
            variant="outlined"
            sx={compactButtonSx}
            onClick={onClear}
            disabled={!start && !end}
          >
            Limpar período
          </Button>
        }
      </Box>
    </Box>
  );
}
