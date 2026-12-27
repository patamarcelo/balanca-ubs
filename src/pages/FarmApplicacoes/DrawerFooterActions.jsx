import { Box, IconButton, Tooltip } from "@mui/material";
import DashboardIcon from "@mui/icons-material/DashboardOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import { Link as RouterLink } from "react-router-dom";

const actionSx = (color, background, hover) => ({
  width: "100%",
  minHeight: 44,
  borderRadius: 1,
  color,
  bgcolor: background,
  "&:hover": { bgcolor: hover },
  "&.Mui-focusVisible": { outline: "2px solid currentColor", outlineOffset: -2 }
});

export default function DrawerFooterActions({
  canAccessGeneralSystem,
  onLogout,
  compact = false
}) {
  return (
    <Box
      className={compact ? undefined : "farm-sidebar-footer"}
      role="group"
      aria-label="Ações da conta"
      sx={{
        display: "grid",
        gridTemplateColumns:
          !compact && canAccessGeneralSystem
            ? "repeat(2,minmax(0,1fr))"
            : "minmax(0,1fr)",
        gap: 1,
        flexShrink: 0,
        width: compact ? 44 : "100%",
        boxSizing: "border-box",
        px: compact ? 0 : 1.5,
        py: compact ? 0 : 1
      }}
    >
      {canAccessGeneralSystem && (
        <Tooltip title="Sistema geral">
          <IconButton
            component={RouterLink}
            to="/"
            aria-label="Sistema geral"
            sx={actionSx("#91e3b2", "#1d453f", "#285c4d")}
          >
            <DashboardIcon />
          </IconButton>
        </Tooltip>
      )}
      <Tooltip title="Sair">
        <IconButton
          aria-label="Sair"
          onClick={onLogout}
          sx={actionSx("#ffa5a5", "#412e40", "#613747")}
        >
          <LogoutIcon />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
