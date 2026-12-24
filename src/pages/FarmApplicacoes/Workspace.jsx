import ResponsiveFarmTable from "./ResponsiveFarmTable";
import { formatUnit } from "./units";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Stack,
  Typography,
  Paper,
  Button,
  IconButton,
  TextField,
  InputAdornment,
  Chip,
  CircularProgress,
  Alert,
  Divider,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableContainer,
  Drawer,
  MenuItem,
  Tooltip,
  Skeleton,
  useMediaQuery
} from "@mui/material";
import { useOpenApplicationCounts } from "./useOpenApplicationCounts";
import { isOpenApplication, applicationCountLabel } from "./applicationCountUtils";
import WarehouseIcon from "@mui/icons-material/WarehouseOutlined";
import Fade from "@mui/material/Fade";
import StockPanel from "./StockPanel";
import ConsolidatedStockPanel from "./ConsolidatedStockPanel";
import ReceiptsPanel from "./ReceiptsPanel";
import {RECEIPT_SYNC_INTERVAL_MS} from "./receiptSyncUtils";
import ReceiptIcon from "@mui/icons-material/LocalShippingOutlined";
import SearchIcon from "@mui/icons-material/Search";
import AgricultureIcon from "@mui/icons-material/Agriculture";
import LayersIcon from "@mui/icons-material/LayersOutlined";
import CalendarIcon from "@mui/icons-material/CalendarTodayOutlined";
import ScienceIcon from "@mui/icons-material/ScienceOutlined";
import CheckIcon from "@mui/icons-material/CheckCircleOutline";
import PendingIcon from "@mui/icons-material/HourglassEmpty";
import AreaIcon from "@mui/icons-material/SquareFoot";
import HistoryIcon from "@mui/icons-material/History";
import RefreshIcon from "@mui/icons-material/Refresh";
import MenuIcon from "@mui/icons-material/Menu";
import LogoutIcon from "@mui/icons-material/Logout";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ExpandIcon from "@mui/icons-material/ExpandMore";
import ChevronIcon from "@mui/icons-material/ChevronRight";
import MapIcon from "@mui/icons-material/MapOutlined";
import DeleteIcon from "@mui/icons-material/DeleteOutline";
import AddIcon from "@mui/icons-material/Add";
import { ApplicationListSkeleton } from "./WorkspaceSkeleton";
import ApplicationMap from "./ApplicationMap";
import ProgressDraft from "./ProgressDraft";
import { farmRequest } from "../../services/farmApplicacoesApi";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from "@mui/material";
import LockIcon from "@mui/icons-material/LockOutlined";
import LockOpenIcon from "@mui/icons-material/LockOpenOutlined";
import EditIcon from "@mui/icons-material/EditOutlined";
import MaintenanceDialog from "./MaintenanceDialog";
import MovementDialog, { MovementHistory, isOperation } from "./MovementDialog";
import InputCategory from "./InputCategory";
import ProgressTimeline from "./ProgressTimeline";
import CultureIcon, {
  ApplicationCultureIcons,
  plantationCulture
} from "./CultureIcon";
import logo from "../../utils/assets/icons/farm_applicacoes.png";
import { signOutUser } from "../../utils/firebase/firebase";

const blue = "#245783",
  border = "#dce4ed",
  ink = "#182c42";
const PLANTATION_PREVIEW_LIMIT = 10;
const panel = {
  border: "1px solid " + border,
  borderRadius: "6px",
  boxShadow: "none",
  minWidth: 0
};
const sectionPanel = {
  ...panel,
  boxShadow: "0 2px 5px rgba(24,44,66,0.08), 0 6px 16px rgba(24,44,66,0.10)"
};
const metricPanel = { ...panel, boxShadow: "0 1px 3px rgba(24,44,66,0.07)" };
const number = (n) => {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
};
const fmt = (n) =>
  number(n).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
const date = (v) => {
  const m = String(v || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[3] + "/" + m[2] + "/" + m[1] : v || "—";
};
const status = (a) =>
  ({
    sought: ["Aberta", "#e1f3e8", "#236b40"],
    active: ["Em execução", "#fff2d9", "#946314"],
    finalized: ["Encerrada", "#e8edf2", "#46586c"],
    closed: ["Encerrada", "#e8edf2", "#46586c"],
    canceled: ["Cancelada", "#fae8e7", "#a34238"],
    cancelled: ["Cancelada", "#fae8e7", "#a34238"]
  })[a.status] || [a.status || "Sem status", "#edf0ef", "#53645c"];
// Mirror the existing API restrictions for clear feedback; the API remains authoritative.
const deleteApplicationBlock = (app) => {
  if (!["sought", "active"].includes(app?.status))
    return ["closed", "finalized"].includes(app?.status)
      ? "Reabra a aplicação antes de excluí-la. Apenas aplicações abertas podem ser excluídas."
      : "Somente aplicações abertas podem ser excluídas.";
  if (
    app.input_movimentations?.length ||
    [...(app.inputs || []), ...(app.farm_removed_inputs || [])].some(
      (row) =>
        number(row.consumed) > 0 ||
        (app.farm_schema_version === 2 && number(row.applied) > 0)
    )
  )
    return "Aplicações com consumo ou movimentações de insumos não podem ser excluídas.";
  return "";
};
const totals = (a) => {
  const rows = a?.plantations || [];
  const total = rows.reduce((s, r) => s + number(r.sought_area), 0),
    done = rows.reduce((s, r) => s + number(r.applied_area), 0);
  return {
    total,
    done,
    remaining: Math.max(0, total - done),
    pct: total > 0 ? Math.max(0, (done / total) * 100) : 0
  };
};
const percent = (n) =>
  number(n).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }) + "%";
const unit = formatUnit;
const quantity = (n) =>
  n == null
    ? "—"
    : number(n).toLocaleString("pt-BR", { maximumFractionDigits: 6 });
const dose = (n) =>
  n == null
    ? "—"
    : number(n).toLocaleString("pt-BR", {
        minimumFractionDigits: 4,
        maximumFractionDigits: 4
      });
function Status({ app }) {
  const [label, bg, color] = status(app);
  return (
    <Chip
      size="small"
      icon={
        ["closed", "finalized"].includes(app.status) ? <LockIcon /> : undefined
      }
      label={label}
      sx={{
        height: 24,
        bgcolor: bg,
        color,
        fontWeight: 700,
        borderRadius: app.status === "sought" ? "999px" : "4px",
        "& .MuiChip-icon": { color, fontSize: 15 }
      }}
    />
  );
}
const scrollPane = {
  minHeight: 0,
  minWidth: 0,
  overflowY: "auto",
  overflowX: "hidden",
  overscrollBehaviorY: "contain",
  scrollbarGutter: "stable",
  scrollbarWidth: "thin",
  scrollbarColor: "#a7b7c9 transparent",
  "&::-webkit-scrollbar": { width: 8, height: 8 },
  "&::-webkit-scrollbar-track": { background: "transparent" },
  "&::-webkit-scrollbar-thumb": {
    backgroundColor: "#a7b7c9",
    borderRadius: 8,
    border: "2px solid transparent",
    backgroundClip: "padding-box"
  },
  "&::-webkit-scrollbar-thumb:hover": { backgroundColor: "#8296ad" }
};
function CircleProgress({ pct }) {
  const value = Math.max(0, Math.min(100, number(pct))),
    label = percent(pct);
  return (
    <Box
      component="svg"
      viewBox="0 0 48 48"
      role="img"
      aria-label={"Progresso: " + label}
      sx={{ width: 48, height: 48, display: "block", flexShrink: 0 }}
    >
      <circle
        cx={24}
        cy={24}
        r={20}
        fill="none"
        stroke="#e0e7ef"
        strokeWidth={4}
      />
      {value > 0 && (
        <circle
          cx={24}
          cy={24}
          r={20}
          fill="none"
          stroke={value >= 100 ? "#236b40" : blue}
          strokeWidth={4}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={value + " 100"}
          transform="rotate(-90 24 24)"
        />
      )}
      <text
        x={24}
        y={24}
        textAnchor="middle"
        dominantBaseline="central"
        fill={ink}
        fontSize={label.length > 5 ? 9 : 11}
        fontWeight={750}
      >
        {label}
      </text>
    </Box>
  );
}
function EmptySelection({ loading, listError, hasApplications }) {
  return (
    <Box
      sx={{
        minHeight: "100%",
        display: "grid",
        placeItems: "center",
        p: { xs: 1, lg: 3 }
      }}
    >
      <Paper
        elevation={0}
        sx={{
          ...panel,
          width: "100%",
          maxWidth: 420,
          borderRadius: "12px",
          px: { xs: 2, lg: 4 },
          py: { xs: 2, lg: 4 },
          textAlign: "center",
          bgcolor: "#fff"
        }}
      >
        <Stack alignItems="center" spacing={1.2}>
          <Box
            sx={{
              width: { xs: 48, lg: 72 },
              height: { xs: 48, lg: 72 },
              borderRadius: "20px",
              display: "grid",
              placeItems: "center",
              bgcolor: "#eaf1f8",
              color: blue
            }}
          >
            <AgricultureIcon sx={{ fontSize: { xs: 29, lg: 42 } }} />
          </Box>
          <Typography fontSize={{ xs: 16, lg: 20 }} fontWeight={750}>
            {listError
              ? "Não foi possível carregar as aplicações"
              : loading && !hasApplications
                ? "Carregando aplicações"
                : "Selecione uma aplicação"}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ maxWidth: 310, lineHeight: 1.6 }}
          >
            {listError
              ? "Atualize a consulta para tentar novamente."
              : loading && !hasApplications
                ? "Aguarde o carregamento das aplicações do projeto."
                : "Escolha uma AP na lista para consultar os talhões, insumos, progresso e histórico da operação."}
          </Typography>
        </Stack>
      </Paper>
    </Box>
  );
}
function HalfCircleProgress({ pct, color = blue }) {
  const value = Math.max(0, Math.min(100, number(pct)));
  const label = percent(pct);
  return (
    <Box
      component="svg"
      viewBox="0 0 64 35"
      role="img"
      aria-label={`Progresso: ${label}`}
      sx={{
        display: "block",
        width: 64,
        height: 35,
        mx: "auto",
        overflow: "visible"
      }}
    >
      <path
        d="M 5 31 A 27 27 0 0 1 59 31"
        fill="none"
        stroke="#e2e9f1"
        strokeWidth={5}
        strokeLinecap="round"
      />
      {value > 0 && (
        <path
          d="M 5 31 A 27 27 0 0 1 59 31"
          fill="none"
          stroke={color}
          strokeWidth={5}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${value} 100`}
        />
      )}
      <text
        x={32}
        y={29}
        textAnchor="middle"
        fill="currentColor"
        fontSize={label.length > 5 ? 9 : 11}
        fontWeight={700}
      >
        {label}
      </text>
    </Box>
  );
}
function Metric({ icon: Icon, label, value, color = blue, bg = "#eaf2fb" }) {
  return (
    <Paper sx={{ ...metricPanel, p: 1.5 }}>
      <Stack
        className="farm-metric-inner"
        direction="row"
        spacing={1.3}
        alignItems="center"
      >
        <Box
          sx={{
            p: 1,
            bgcolor: bg,
            color,
            borderRadius: "4px",
            display: "flex"
          }}
        >
          <Icon fontSize="small" />
        </Box>
        <Box minWidth={0}>
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography
            sx={{
              fontWeight: 750,
              fontSize: { xs: 17, lg: 21 },
              fontVariantNumeric: "tabular-nums",
              whiteSpace: "nowrap"
            }}
          >
            {value}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
}
function HeaderMetric({ label, value, color = blue, loading, description }) {
  return (
    <Tooltip title={description || label}>
      <Box
        sx={{
          height: 40,
          px: 1.1,
          flex: "1 0 auto",
          minWidth: 85,
          border: "1px solid " + border,
          borderRadius: "4px",
          bgcolor: "#fff",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          whiteSpace: "nowrap"
        }}
      >
        <Typography fontSize={10} color="text.secondary" lineHeight={1.15}>
          {label}
        </Typography>
        <Typography
          fontSize={14}
          fontWeight={750}
          color={color}
          lineHeight={1.35}
          sx={{ fontVariantNumeric: "tabular-nums" }}
        >
          {loading ? (
            <Skeleton
              variant="rounded"
              animation="wave"
              width={65}
              height={15}
              sx={{ bgcolor: "#e5ecf4" }}
            />
          ) : (
            value
          )}
        </Typography>
      </Box>
    </Tooltip>
  );
}
function Section({
  icon: Icon,
  title,
  count,
  titleAction,
  action,
  children,
  headerBg = "#f8fafd",
  headerColor,
  headerBorder = border
}) {
  const phone = useMediaQuery("(max-width: 599.95px)", { noSsr: true });
  if (phone)
    return (
      <Paper
        className="farm-section-panel"
        sx={{ ...sectionPanel, minWidth: 0 }}
      >
        <Box
          className={
            "farm-section-mobile-header" +
            (title === "Talhões" ? " farm-section-mobile-header--inline" : "")
          }
          sx={{ bgcolor: headerBg, borderBottom: "1px solid " + headerBorder }}
        >
          <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
            <Icon
              fontSize="small"
              sx={{ color: headerColor || blue, flexShrink: 0 }}
            />
            <Typography
              fontWeight={700}
              color={headerColor}
              sx={{ overflowWrap: "anywhere", minWidth: 0 }}
            >
              {title}
            </Typography>
            {count != null && (
              <Typography variant="caption" color="text.secondary">
                ({count})
              </Typography>
            )}
          </Stack>
          {(titleAction || action) && (
            <Box className="farm-section-mobile-actions">
              {titleAction}
              {action}
            </Box>
          )}
        </Box>
        {children}
      </Paper>
    );
  return (
    <Paper sx={{ ...sectionPanel, overflow: "hidden" }}>
      <Stack
        className="farm-section-heading"
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{
          px: 2,
          py: 1.5,
          bgcolor: headerBg,
          borderBottom: "1px solid " + headerBorder,
          borderRadius: "6px 6px 0 0"
        }}
      >
        <Icon fontSize="small" sx={{ color: headerColor || blue }} />
        <Typography fontWeight={700} color={headerColor}>
          {title}
        </Typography>
        {count != null && (
          <Typography variant="caption" color="text.secondary">
            ({count})
          </Typography>
        )}
        {titleAction}
        <Box flex={1} />
        {action}
      </Stack>
      {children}
    </Paper>
  );
}
// Explicit scoped cell styles protect this workspace from legacy global table rules.
const tableSx = {
  borderCollapse: "separate !important",
  borderSpacing: "0 !important",
  width: "100%",
  "&& .MuiTableCell-root": {
    padding: "11px 14px !important",
    border: "0 !important",
    borderBottom: "1px solid #e7edf4 !important",
    color: "#24384d !important",
    fontSize: 13,
    lineHeight: 1.4,
    fontVariantNumeric: "tabular-nums",
    verticalAlign: "middle",
    backgroundImage: "none !important"
  },
  "&& .MuiTableCell-head": {
    height: "38px !important",
    boxSizing: "border-box",
    padding: "9px 8px !important",
    backgroundColor: "#eaf0f7 !important",
    color: "#344c66 !important",
    fontWeight: "750 !important",
    fontSize: "12px !important",
    lineHeight: "18px !important",
    verticalAlign: "middle",
    whiteSpace: "nowrap",
    textTransform: "none",
    borderBottom: "1px solid #d5e0ed !important"
  },
  "&& .MuiTableBody-root .MuiTableRow-root": { height: "46px" },
  "&& .MuiTableBody-root .MuiTableRow-root:nth-of-type(odd) .MuiTableCell-root":
    { backgroundColor: "#fff !important" },
  "&& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even) .MuiTableCell-root":
    { backgroundColor: "#f7f9fc !important" },
  "&& .MuiTableBody-root .MuiTableRow-root:hover .MuiTableCell-root": {
    backgroundColor: "#edf4fc !important"
  },
  "&& .MuiTableBody-root .MuiTableRow-root.farm-total .MuiTableCell-root": {
    backgroundColor: "#eaf0f7 !important",
    borderTop: "1px solid #d5e0ed !important",
    borderBottom: "0 !important",
    fontWeight: 750
  },
  "&& .MuiTableCell-alignRight": { textAlign: "right", whiteSpace: "nowrap" }
};
// Existing defensive category palette from farmbox-data/table-data-app-detail.jsx.
// Kept local to avoid changing the legacy screen.

export default function Workspace({
  access,
  project,
  setProject,
  apps,
  loading,
  listError,
  onRefresh,
  onApplicationUpdated,
  onApplicationDeleted,
  applicationCountVersion,
  session
}) {
  // Require both the session and the current server-side permissions to allow general navigation.
  const canAccessGeneralSystem =
    session.ready === true &&
    !session.error &&
    session.only === false &&
    access.permissions?.farmApplicacoesOnly === false;
  const [farmSearch, setFarmSearch] = useState(""),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("open"),
    [harvest, setHarvest] = useState("all"),
    [selection, setSelection] = useState(null),
    [mobile, setMobile] = useState(false),
    [collapsed, setCollapsed] = useState({}),
    [rail, setRail] = useState(true),
    [showMap, setShowMap] = useState(false),
    [draft, setDraft] = useState(false),
    [confirm, setConfirm] = useState(null),
    [actionBusy, setActionBusy] = useState(false),
    [actionError, setActionError] = useState(""),
    [maintenance, setMaintenance] = useState(null);
  const [expandedPlantations, setExpandedPlantations] = useState(false);
  const mobileScrollRef = useRef(null),
    listScrollRef = useRef(0);
  const [markedPlots, setMarkedPlots] = useState({ scope: null, ids: [] });
  const [movement, setMovement] = useState(false);
  const [page, setPage] = useState("applications");
  const stockViewState = useRef({});
  const [stockMode, setStockMode] = useState("individual");
  const stockView =
    page === "stock" && access.permissions?.canManageFarmStock === true;
  const receiptView = page === "receipts";
  // Receipt summary scoped by the server to all authorized projects.
  const [receiptCounts, setReceiptCounts] = useState({}),
    [receiptVersion, setReceiptVersion] = useState(0),
    [receiptSyncVersion, setReceiptSyncVersion] = useState(0);
  const receiptOwner = session.user?.uid;
  const receiptKey = receiptOwner
    ? receiptOwner +
      ":" +
      access.projects
        .map((p) => p.id)
        .sort((a, b) => a - b)
        .join(",")
    : null;
  const openApplicationCounts = useOpenApplicationCounts(receiptKey, applicationCountVersion, project, page);
  const receiptSummary = receiptKey ? receiptCounts[receiptKey] : undefined;
  const receiptCount = receiptSummary?.count ?? 0;
  // Deduplicate physical warehouses shared by multiple authorized projects.
  const receiptFarmCount = (farm) => {
    // Use all authorized projects of the farm, not only search results.
    const ids = new Set(
      access.projects
        .filter((p) => p.farm === farm)
        .flatMap(
          (p) => receiptSummary?.project_warehouses?.[String(p.id)] || []
        )
        .map(String)
    );
    return [...ids].reduce(
      (total, id) => total + (receiptSummary?.by_warehouse?.[String(id)] ?? 0),
      0
    );
  };
  const receiptIndicator = (count) =>
    count > 0 ? (
      <Box
        component="span"
        title={count + " recebimentos pendentes"}
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.35,
          ml: "auto",
          pl: 0.6,
          flexShrink: 0,
          whiteSpace: "nowrap",
          color: "#f0b65b",
          fontSize: 12,
          fontWeight: 750,
          fontVariantNumeric: "tabular-nums"
        }}
      >
        <ReceiptIcon sx={{ fontSize: 16 }} />
        {count}
      </Box>
    ) : null;
  useEffect(() => {
    if (!receiptKey) return;
    let live = true,
      generation = 0;
    const refreshCount = () => {
      const current = ++generation;
      farmRequest("receipts/count/")
        .then((d) => {
          if (
            live &&
            current === generation &&
            Number.isSafeInteger(d?.count) &&
            d.count >= 0
          ) {
            setReceiptCounts((previous) => {
              const next = {
                count: d.count,
                by_project: d.by_project,
                by_warehouse: d.by_warehouse,
                project_warehouses: d.project_warehouses
              };
              return JSON.stringify(previous[receiptKey]) ===
                JSON.stringify(next)
                ? previous
                : { ...previous, [receiptKey]: next };
            });
            setReceiptSyncVersion((v) => v + 1);
          }
        })
        .catch(() => {
          /* Preserve last successful count on transient errors. */
        });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshCount();
    };
    refreshCount();
    window.addEventListener("focus", refreshCount);
    document.addEventListener("visibilitychange", onVisible);
    const interval = receiptView ? window.setInterval(onVisible, RECEIPT_SYNC_INTERVAL_MS) : null;
    return () => {
      live = false;
      if (interval !== null) window.clearInterval(interval);
      window.removeEventListener("focus", refreshCount);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [receiptKey, receiptVersion, page, project, receiptView]);
  const applicationView = !stockView && !receiptView;
  const navigate = (next) => {
    setPage(next);
    setMobile(false);
  };
  const navSx = (active) => ({
    justifyContent: "flex-start",
    bgcolor: active ? "#25486d" : "transparent",
    color: active ? "#fff" : "#bacde3",
    px: 1.5,
    py: 1,
    "&:hover": { bgcolor: "#25486d", color: "#fff" }
  });
  const selectedProject = access.projects.find((p) => p.id === project);
  const groups = useMemo(() => {
    const q = farmSearch.toLocaleLowerCase("pt-BR").trim();
    return access.projects.reduce((g, p) => {
      if ((p.farm + " " + p.name).toLocaleLowerCase("pt-BR").includes(q))
        (g[p.farm] ||= []).push(p);
      return g;
    }, Object.create(null));
  }, [access.projects, farmSearch]);
  const seasons = [
    ...new Set(
      apps
        .map((a) => a.plantations?.[0]?.plantation?.harvest_name)
        .filter(Boolean)
    )
  ]
    .sort()
    .reverse();
  const finished = (a) =>
    ["closed", "finalized", "canceled", "cancelled"].includes(a.status);
  const selectedHarvest = seasons.includes(harvest) ? harvest : "all";
  const scoped = apps.filter(
    (a) =>
      (selectedHarvest === "all" ||
        a.plantations?.[0]?.plantation?.harvest_name === selectedHarvest) &&
      !["canceled", "cancelled"].includes(a.status)
  );
  const projectTotals = scoped.reduce(
    (s, a) => {
      const v = totals(a);
      return {
        open: s.open + (isOpenApplication(a) ? 1 : 0),
        total: s.total + v.total,
        done: s.done + v.done,
        remaining: s.remaining + v.remaining
      };
    },
    { open: 0, total: 0, done: 0, remaining: 0 }
  );
  const projectPct =
    projectTotals.total > 0
      ? (projectTotals.done / projectTotals.total) * 100
      : 0;
  const visible = apps.filter(
    (a) =>
      (filter === "all" ||
        (filter === "open" && isOpenApplication(a)) ||
        (filter === "closed" && ["closed", "finalized"].includes(a.status))) &&
      (selectedHarvest === "all" ||
        a.plantations?.[0]?.plantation?.harvest_name === selectedHarvest) &&
      [
        a.code,
        ...(a.inputs || []).map((i) => i.input?.name),
        ...(a.plantations || []).map((r) => r.plantation?.name)
      ]
        .join(" ")
        .toLocaleLowerCase("pt-BR")
        .includes(search.toLocaleLowerCase("pt-BR").trim())
  );
  const app =
    selection == null ? undefined : visible.find((a) => a.id === selection);
  const t = totals(app),
    rows = app?.plantations || [],
    inputs = app?.inputs || [],
    progresses = Array.isArray(app?.progresses) ? app.progresses : [];
  // Keep the shared state and restore the phone list scroll after opening a detail.
  useLayoutEffect(() => {
    if (
      applicationView &&
      window.matchMedia("(max-width: 599.95px)").matches &&
      mobileScrollRef.current
    )
      mobileScrollRef.current.scrollTop = app ? 0 : listScrollRef.current;
  }, [applicationView, project, app?.id]);
  const backToList = () => {
    setSelection(null);
    setDraft(false);
    setMaintenance(null);
  };
  const inputNet = useMemo(() => {
    const totals = new Map();
    for (const m of app?.input_movimentations || []) {
      const key = JSON.stringify([m.input_id, m.unit]);
      const sign = m.kind === "removed" ? 1 : m.kind === "returned" ? -1 : 0;
      totals.set(key, (totals.get(key) || 0) + sign * number(m.value));
    }
    return totals;
  }, [app]);
  const markScope = JSON.stringify([project, app?.id]);
  const markedIds = markedPlots.scope === markScope ? markedPlots.ids : [];
  const plotKey = (r, i) => String(r.id ?? "index-" + i);
  const markedRows = rows.filter((r, i) => markedIds.includes(plotKey(r, i)));
  const markedArea = markedRows.reduce(
    (sum, r) => sum + number(r.sought_area),
    0
  );
  const togglePlot = (id) =>
    setMarkedPlots((old) => {
      const ids = old.scope === markScope ? old.ids : [];
      return {
        scope: markScope,
        ids: ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id]
      };
    });
  const clearMarkedPlots = () => setMarkedPlots({ scope: markScope, ids: [] });
  const hasMorePlantations = rows.length > PLANTATION_PREVIEW_LIMIT;
  const visiblePlantations = expandedPlantations
    ? rows
    : rows.slice(0, PLANTATION_PREVIEW_LIMIT);
  useEffect(() => {
    setExpandedPlantations(false);
    setMovement(false);
    setMarkedPlots({ scope: null, ids: [] });
  }, [project, app?.id]);
  useEffect(() => {
    if (selection != null && !app && !loading) {
      setSelection(null);
      setDraft(false);
      setMaintenance(null);
    }
  }, [selection, app, loading]);
  const deletingApplication = confirm?.action === "delete_application";
  const deleteBlocked = deletingApplication
    ? deleteApplicationBlock(confirm.app)
    : "";
  const perform = async () => {
    if (
      !confirm ||
      actionBusy ||
      (deletingApplication &&
        (access.permissions?.canDeleteFarmApplicacoes !== true ||
          deleteBlocked))
    )
      return;
    setActionBusy(true);
    setActionError("");
    try {
      const result = await farmRequest(
        "projects/" +
          confirm.project +
          "/applications/" +
          confirm.app.id +
          "/actions/",
        "POST",
        {
          action: confirm.action,
          progress_id: confirm.progressId,
          confirm_remaining: true,
          confirm_delete: confirm.action === "delete_application",
          version: confirm.app.updated_at,
          operation_id: confirm.operationId
        }
      );
      setConfirm(null);
      if (confirm.action === "delete_application") {
        setSelection(null);
        setDraft(false);
        setMaintenance(null);
        onApplicationDeleted(confirm.project, result.deleted_id);
        return;
      }
      if (confirm.action === "close") setFilter("closed");
      if (confirm.action === "reopen") setFilter("open");
      setSelection(confirm.app.id);
      onApplicationUpdated(confirm.project, result.application);
    } catch (e) {
      setActionError(
        e.response?.data?.detail || "Não foi possível concluir a operação."
      );
    } finally {
      setActionBusy(false);
    }
  };
  const ask = (action, progressId) => {
    setActionError("");
    setConfirm({
      action,
      progressId,
      app,
      project,
      operationId: crypto.randomUUID()
    });
  };
  const choose = (p) => {
    listScrollRef.current = 0;
    setMaintenance(null);
    setProject(p.id);
    setSelection(null);
    setDraft(false);
    setHarvest("all");
    setSearch("");
    setMobile(false);
  };
  const sidebar = (
    <Box
      className="farm-sidebar"
      sx={{
        width: 248,
        height: "100%",
        minHeight: 0,
        bgcolor: "#142c48",
        color: "#e6eef8",
        display: "flex",
        flexDirection: "column"
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.2}
        sx={{ px: 2, py: 2.5 }}
      >
        <Box
          component="img"
          src={logo}
          alt=""
          sx={{ width: 40, height: 40, borderRadius: 1 }}
        />
        <Box>
          <Typography fontWeight={750} sx={{ fontSize: 16 }}>
            FarmApplicacoes
          </Typography>
          <Typography variant="caption" sx={{ color: "#a7bbd2", fontSize: 10 }}>
            Gestão de operações agrícolas
          </Typography>
        </Box>
      </Stack>
      <Divider sx={{ borderColor: "#ffffff18" }} />
      <Stack sx={{ p: 1.5 }} spacing={0.7}>
        <Button
          startIcon={<LayersIcon />}
          onClick={() => navigate("applications")}
          aria-pressed={applicationView}
          sx={navSx(applicationView)}
        >
          Aplicações
        </Button>
        {access.permissions?.canManageFarmStock && (
          <Button
            startIcon={<WarehouseIcon />}
            onClick={() => navigate("stock")}
            aria-pressed={stockView}
            sx={navSx(stockView)}
          >
            Almoxarifados
          </Button>
        )}
        <Button
          startIcon={<ReceiptIcon />}
          onClick={() => navigate("receipts")}
          aria-pressed={receiptView}
          sx={navSx(receiptView)}
        >
          Recebimentos
          {receiptCount > 0 && (
            <Box
              title="Pendências de todos os almoxarifados autorizados"
              component="span"
              sx={{
                ml: "auto",
                px: 0.8,
                borderRadius: 2,
                bgcolor: "#f0b65b",
                color: "#142c48",
                fontSize: 12
              }}
            >
              {receiptCount}
            </Box>
          )}
        </Button>
      </Stack>
      <Divider sx={{ mx: 2, borderColor: "#ffffff18" }} />
      <Box sx={{ px: 2, pt: 2, pb: 1 }}>
        <Typography fontWeight={700} fontSize={13}>
          Fazendas e projetos
        </Typography>
        <TextField
          fullWidth
          size="small"
          value={farmSearch}
          onChange={(e) => setFarmSearch(e.target.value)}
          placeholder="Buscar projeto..."
          inputProps={{ "aria-label": "Buscar fazenda ou projeto" }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" sx={{ color: "#a7bbd2" }} />
              </InputAdornment>
            )
          }}
          sx={{
            mt: 1.5,
            "& input": { color: "#fff", fontSize: 12 },
            "& fieldset": { borderColor: "#ffffff35" },
            "&:hover fieldset": { borderColor: "#ffffff70 !important" }
          }}
        />
      </Box>
      <Box
        className="farm-sidebar-projects"
        sx={{ overflowY: "auto", flex: 1, p: 1.5 }}
      >
        {Object.entries(groups).map(([farm, projects]) => {
          const folded = collapsed[farm] && !farmSearch,
            farmCount = receiptFarmCount(farm);
          return (
            <Box key={farm} sx={{ mb: 1 }}>
              <Button
                fullWidth
                onClick={() =>
                  setCollapsed((v) => ({ ...v, [farm]: !v[farm] }))
                }
                aria-expanded={!folded}
                aria-label={
                  farm +
                  (farmCount
                    ? ", " + farmCount + " recebimentos pendentes"
                    : "")
                }
                startIcon={<AgricultureIcon fontSize="small" />}
                endIcon={folded ? <ChevronIcon /> : <ExpandIcon />}
                sx={{
                  justifyContent: "flex-start",
                  color: "#dbe7f6",
                  fontSize: 12,
                  textAlign: "left",
                  px: 1,
                  "& .MuiButton-endIcon": { ml: "auto", flexShrink: 0 },
                  "& .MuiButton-startIcon": { flexShrink: 0 }
                }}
              >
                <Box
                  component="span"
                  sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}
                >
                  {farm}
                </Box>
                {receiptIndicator(farmCount)}
              </Button>
              {!folded &&
                projects.map((p) => (
                  <Button
                    key={p.id}
                    fullWidth
                    onClick={() => choose(p)}
                    aria-label={p.name + (openApplicationCounts[p.id] > 0 ? ", " + applicationCountLabel(openApplicationCounts[p.id]) : "")}
                    sx={{
                      justifyContent: "flex-start",
                      textAlign: "left",
                      fontSize: 12,
                      pl: 3,
                      pr: 1,
                      py: 0.8,
                      color: p.id === project ? "#fff" : "#bacde3",
                      bgcolor: p.id === project ? "#315c8a" : "transparent",
                      "&:hover": { bgcolor: "#25486d" }
                    }}
                  >
                    <Box
                      component="span"
                      sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}
                    >
                      {p.name}
                    </Box>
                    {openApplicationCounts[p.id] > 0 && (
                      <Box
                        component="span"
                        title={applicationCountLabel(openApplicationCounts[p.id])}
                        sx={{
                          ml: 1, flexShrink: 0, minWidth: 22, px: 0.8, py: 0.15,
                          borderRadius: "999px", bgcolor: "#245e49", color: "#b5f3ce",
                          textAlign: "center", fontSize: 11, fontWeight: 750,
                          fontVariantNumeric: "tabular-nums", lineHeight: 1.5
                        }}
                      >
                        {openApplicationCounts[p.id]}
                      </Box>
                    )}
                  </Button>
                ))}
            </Box>
          );
        })}
        {!Object.keys(groups).length && (
          <Typography variant="caption" sx={{ px: 1, color: "#bacde3" }}>
            Nenhum projeto disponível.
          </Typography>
        )}
      </Box>
      <Divider sx={{ borderColor: "#ffffff18" }} />
      <Stack className="farm-sidebar-footer" sx={{ p: 1.5 }} spacing={0.5}>
        {canAccessGeneralSystem && (
          <Button
            component={RouterLink}
            to="/"
            startIcon={<ArrowBackIcon />}
            sx={{ justifyContent: "flex-start", color: "#dbe7f6" }}
          >
            Sistema geral
          </Button>
        )}
        <Button
          onClick={() => {
            setMobile(false);
            signOutUser();
          }}
          startIcon={<LogoutIcon />}
          sx={{ justifyContent: "flex-start", color: "#dbe7f6" }}
        >
          Sair
        </Button>
      </Stack>
    </Box>
  );
  return (
    <Box
      className="farm-workspace"
      sx={{
        display: "flex",
        height: "100dvh",
        overflow: "hidden",
        bgcolor: "#f3f6fa",
        color: ink
      }}
    >
      <Box sx={{ display: { xs: "none", md: "block" }, flexShrink: 0 }}>
        {rail ? (
          <Stack
            sx={{
              width: 64,
              height: "100%",
              bgcolor: "#142c48",
              color: "#fff",
              alignItems: "center",
              py: 2
            }}
            spacing={2}
          >
            <Box
              component="img"
              src={logo}
              alt="FarmApplicacoes"
              sx={{ width: 36, height: 36, borderRadius: 1 }}
            />
            <Tooltip title="Expandir menu">
              <IconButton
                aria-label="Expandir menu"
                onClick={() => setRail(false)}
                sx={{ color: "#fff" }}
              >
                <MenuIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Aplicações">
              <IconButton
                aria-label="Aplicações"
                aria-pressed={applicationView}
                onClick={() => navigate("applications")}
                sx={{
                  color: "#fff",
                  bgcolor: applicationView ? "#25486d" : "transparent",
                  "&:hover": { bgcolor: "#315c8a" }
                }}
              >
                <LayersIcon />
              </IconButton>
            </Tooltip>
            {access.permissions?.canManageFarmStock && (
              <Tooltip title="Almoxarifados">
                <IconButton
                  aria-label="Almoxarifados"
                  aria-pressed={stockView}
                  onClick={() => navigate("stock")}
                  sx={{
                    color: "#fff",
                    bgcolor: stockView ? "#25486d" : "transparent",
                    "&:hover": { bgcolor: "#315c8a" }
                  }}
                >
                  <WarehouseIcon />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip
              title={
                receiptCount
                  ? "Recebimentos (" +
                    receiptCount +
                    " pendências em todos os almoxarifados autorizados)"
                  : "Recebimentos"
              }
            >
              <IconButton
                aria-label="Recebimentos"
                aria-pressed={receiptView}
                onClick={() => navigate("receipts")}
                sx={{
                  color: "#fff",
                  bgcolor: receiptView ? "#25486d" : "transparent",
                  "&:hover": { bgcolor: "#315c8a" }
                }}
              >
                <Box sx={{ position: "relative", display: "flex" }}>
                  <ReceiptIcon />
                  {receiptCount > 0 && (
                    <Box
                      component="span"
                      sx={{
                        position: "absolute",
                        right: -9,
                        top: -7,
                        fontSize: 10,
                        minWidth: 17,
                        px: 0.3,
                        borderRadius: 2,
                        bgcolor: "#f0b65b",
                        color: "#142c48"
                      }}
                    >
                      {receiptCount}
                    </Box>
                  )}
                </Box>
              </IconButton>
            </Tooltip>
            <Tooltip title="Fazendas e projetos">
              <IconButton
                aria-label="Fazendas e projetos"
                onClick={() => setRail(false)}
                sx={{ color: "#fff" }}
              >
                <AgricultureIcon />
              </IconButton>
            </Tooltip>
            <Box flex={1} />
            {canAccessGeneralSystem && (
              <Tooltip title="Sistema geral">
                <IconButton
                  component={RouterLink}
                  to="/"
                  sx={{ color: "#fff" }}
                >
                  <ArrowBackIcon />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title="Sair">
              <IconButton onClick={signOutUser} sx={{ color: "#fff" }}>
                <LogoutIcon />
              </IconButton>
            </Tooltip>
          </Stack>
        ) : (
          sidebar
        )}
      </Box>
      <Drawer
        className="farm-project-drawer"
        open={mobile}
        onClose={() => setMobile(false)}
        sx={{ display: { xs: "block", md: "none" } }}
      >
        {sidebar}
      </Drawer>
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden"
        }}
      >
        <Stack
          className="farm-mobile-top"
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{
            px: { xs: 2, md: 3 },
            py: 1.3,
            bgcolor: "#fff",
            borderBottom: "1px solid " + border,
            minHeight: 58,
            flexShrink: 0
          }}
        >
          <IconButton
            className={
              applicationView && app ? "farm-mobile-menu-in-detail" : undefined
            }
            aria-label="Abrir menu"
            onClick={() => setMobile(true)}
            sx={{ display: { md: "none" } }}
          >
            <MenuIcon />
          </IconButton>
          {applicationView && app && (
            <IconButton
              className="farm-phone-only"
              aria-label="Voltar para aplicações"
              onClick={backToList}
            >
              <ArrowBackIcon />
            </IconButton>
          )}
          <Tooltip title={rail ? "Expandir menu" : "Recolher menu"}>
            <IconButton
              aria-label={rail ? "Expandir menu" : "Recolher menu"}
              onClick={() => setRail((v) => !v)}
              sx={{ display: { xs: "none", md: "inline-flex" } }}
            >
              <MenuIcon />
            </IconButton>
          </Tooltip>
          <Typography
            className="farm-wide-breadcrumb"
            variant="body2"
            color="text.secondary"
          >
            {receiptView
              ? "Recebimentos"
              : stockView
                ? "Almoxarifados"
                : "Aplicações"}
          </Typography>
          <ChevronIcon
            className="farm-wide-breadcrumb"
            fontSize="small"
            sx={{ color: "#8295a9" }}
          />
          <Typography
            className="farm-wide-breadcrumb"
            variant="body2"
            fontWeight={700}
            noWrap
          >
            {selectedProject?.name || "Projetos"}
          </Typography>
          <Box
            className="farm-phone-only farm-phone-title"
            sx={{ minWidth: 0, flex: 1 }}
          >
            <Typography fontWeight={750} fontSize={16} noWrap>
              {receiptView
                ? "Recebimentos"
                : stockView
                  ? "Almoxarifados"
                  : app?.code || "Aplicações"}
            </Typography>
            <Typography variant="caption" noWrap>
              {selectedProject?.name || "Selecionar projeto"}
            </Typography>
          </Box>
          <Box className="farm-top-spacer" flex={1} />
          {applicationView && (
            <Tooltip
              title={
                loading ? "Atualizando aplicações…" : "Atualizar aplicações"
              }
            >
              <span>
                <IconButton
                  aria-label="Atualizar aplicações"
                  aria-busy={loading}
                  onClick={onRefresh}
                  disabled={loading || !project}
                >
                  {loading ? (
                    <CircularProgress
                      size={24}
                      thickness={4}
                      aria-label="Atualizando aplicações"
                    />
                  ) : (
                    <RefreshIcon />
                  )}
                </IconButton>
              </span>
            </Tooltip>
          )}
          <Typography
            variant="caption"
            noWrap
            sx={{
              display: { xs: "none", lg: "block" },
              maxWidth: 200,
              color: "text.secondary"
            }}
          >
            {session.user?.email}
          </Typography>
        </Stack>
        <Box
          className="farm-main-content"
          sx={{
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            p: { xs: 1, md: 2, lg: 2.5 }
          }}
        >
          {receiptView ? (
            <Box sx={{ ...scrollPane, flex: 1 }}>
              <ReceiptsPanel
                key={String(project)}
                project={project}
                admin={access.permissions?.canAdminFiscalReceipts === true}
                receiptSummary={receiptSummary}
                receiptSyncVersion={receiptSyncVersion}
                onChanged={() => setReceiptVersion((v) => v + 1)}
              />
            </Box>
          ) : !project ? (
            <Alert severity="info">
              Nenhum projeto habilitado e autorizado para esta conta.
            </Alert>
          ) : stockView ? (
            <Fade in key="stock" timeout={200}>
              <Box
                sx={{
                  ...scrollPane,
                  flex: 1,
                  overflowY: "auto",
                  scrollbarGutter: "auto"
                }}
              >
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ px: { xs: 0, md: 0}, pt: 2, pb: 2 }}
                >
                  <Button
                    size="small"
                    variant={
                      stockMode === "individual" ? "contained" : "outlined"
                    }
                    onClick={() => setStockMode("individual")}
                  >
                    Por almoxarifado
                  </Button>
                  <Button
                    size="small"
                    variant={
                      stockMode === "consolidated" ? "contained" : "outlined"
                    }
                    onClick={() => setStockMode("consolidated")}
                  >
                    Visão consolidada
                  </Button>
                </Stack>
                {stockMode === "consolidated" ? (
                  <ConsolidatedStockPanel key={receiptKey || "stock"} />
                ) : (
                  <StockPanel
                    key={project}
                    project={project}
                    viewState={stockViewState.current[project]}
                    onViewState={(state) => {
                      stockViewState.current[project] = state;
                    }}
                  />
                )}
              </Box>
            </Fade>
          ) : (
            <Fade in key="applications" timeout={200}>
              <Box
                ref={mobileScrollRef}
                className={
                  "farm-apps-content" + (app ? " farm-has-selection" : "")
                }
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  flex: 1,
                  minHeight: 0,
                  minWidth: 0,
                  overflow: "hidden"
                }}
              >
                <Stack
                  className="farm-list-filters"
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1}
                  sx={{
                    mb: 1.5,
                    alignItems: { sm: "center" },
                    minWidth: 0,
                    flexShrink: 0
                  }}
                >
                  {" "}
                  <TextField
                    select
                    size="small"
                    label="Safra"
                    value={seasons.includes(harvest) ? harvest : "all"}
                    onChange={(e) => setHarvest(e.target.value)}
                    sx={{ minWidth: 145, bgcolor: "#fff" }}
                  >
                    <MenuItem value="all">Todas as safras</MenuItem>
                    {seasons.map((x) => (
                      <MenuItem key={x} value={x}>
                        {x}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    size="small"
                    placeholder="Buscar AP, talhão ou insumo"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    inputProps={{ "aria-label": "Buscar aplicação" }}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon fontSize="small" />
                        </InputAdornment>
                      )
                    }}
                    sx={{
                      bgcolor: "#fff",
                      maxWidth: 350,
                      minWidth: { sm: 170 },
                      flex: 1
                    }}
                  />
                  <Box
                    className="farm-header-metrics"
                    sx={{
                      display: "flex",
                      gap: 0.75,
                      minWidth: 0,
                      overflowX: "auto",
                      flex: { sm: "1 1 auto" },
                      maxWidth: "100%",
                      alignItems: "center"
                    }}
                  >
                    <HeaderMetric
                      label="APs abertas"
                      value={projectTotals.open}
                      loading={loading || !!listError}
                      color="#236b40"
                      description="Aplicações abertas no projeto e safra"
                    />
                    <HeaderMetric
                      label="Área solicitada"
                      value={fmt(projectTotals.total) + " ha"}
                      loading={loading || !!listError}
                    />
                    <HeaderMetric
                      label="Área aplicada"
                      value={fmt(projectTotals.done) + " ha"}
                      loading={loading || !!listError}
                      color="#236b40"
                    />
                    <HeaderMetric
                      label="Falta aplicar"
                      value={fmt(projectTotals.remaining) + " ha"}
                      loading={loading || !!listError}
                      color="#946314"
                    />
                    <HeaderMetric
                      label="Progresso geral"
                      value={percent(projectPct)}
                      loading={loading || !!listError}
                      description="Área aplicada ÷ área solicitada"
                    />
                  </Box>
                </Stack>
                {listError && (
                  <Alert severity="error" sx={{ mb: 2, flexShrink: 0 }}>
                    {listError}
                  </Alert>
                )}
                <Box
                  className="farm-app-panes"
                  sx={{
                    display: "grid",
                    flex: 1,
                    minHeight: 0,
                    minWidth: 0,
                    overflow: "hidden",
                    gridTemplateColumns: {
                      xs: "minmax(0,1fr)",
                      lg: "300px minmax(0,1fr)",
                      xl: "320px minmax(0,1fr)"
                    },
                    gridTemplateRows: {
                      xs: app
                        ? "minmax(0,2fr) minmax(0,3fr)"
                        : "minmax(0,3fr) minmax(0,2fr)",
                      lg: "minmax(0,1fr)"
                    },
                    border: "1px solid " + border,
                    borderRadius: "8px",
                    bgcolor: "#f7f9fc"
                  }}
                >
                  <Paper
                    className="farm-app-list"
                    component="aside"
                    aria-label="Lista de aplicações"
                    elevation={0}
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      minHeight: 0,
                      minWidth: 0,
                      overflow: "hidden",
                      borderRadius: 0,
                      bgcolor: "#edf2f7",
                      borderRight: { xs: 0, lg: "2px solid #cbd6e3" },
                      borderBottom: { xs: "2px solid #cbd6e3", lg: 0 }
                    }}
                  >
                    <Stack
                      spacing={1.2}
                      sx={{ p: 1.5, flexShrink: 0, bgcolor: "#e8eef5" }}
                    >
                      <Typography fontWeight={750} fontSize={17}>
                        Aplicações{" "}
                        <Typography
                          component="span"
                          color="text.secondary"
                          fontSize={13}
                        >
                          ({visible.length})
                        </Typography>
                      </Typography>
                      <Box
                        role="group"
                        aria-label="Filtrar aplicações por status"
                        sx={{
                          display: "grid",
                          gridTemplateColumns: "repeat(3,minmax(0,1fr))",
                          gap: 0.65
                        }}
                      >
                        {[
                          ["open", "Abertas"],
                          ["closed", "Encerradas"],
                          ["all", "Todas"]
                        ].map(([v, l]) => (
                          <Button
                            key={v}
                            size="small"
                            aria-pressed={filter === v}
                            onClick={() => setFilter(v)}
                            sx={{
                              minWidth: 0,
                              minHeight: 34,
                              fontSize: 12,
                              fontWeight: filter === v ? 750 : 600,
                              px: 0.5,
                              py: 0.65,
                              borderRadius: "4px",
                              border:
                                "1px solid " +
                                (filter === v ? blue : "#c5d2e0"),
                              bgcolor: filter === v ? blue : "#fff",
                              color: filter === v ? "#fff" : "#465b71",
                              "&:hover": {
                                bgcolor: filter === v ? "#1d496f" : "#f1f5fa",
                                borderColor: blue
                              },
                              "&:focus-visible": {
                                outline: "2px solid " + blue,
                                outlineOffset: 2
                              }
                            }}
                          >
                            {l}
                          </Button>
                        ))}
                      </Box>
                    </Stack>
                    <Divider />
                    <Stack
                      className="farm-app-list-scroll"
                      spacing={1.25}
                      sx={{
                        ...scrollPane,
                        flex: 1,
                        p: 1.5,
                        pb: 2,
                        "& > *": { flexShrink: 0 }
                      }}
                    >
                      {loading && !apps.length ? (
                        <ApplicationListSkeleton />
                      ) : (
                        visible.map((a) => {
                          const v = totals(a),
                            active = app?.id === a.id;
                          return (
                            <Box
                              component="button"
                              type="button"
                              key={a.id}
                              onClick={() => {
                                if (
                                  window.matchMedia("(max-width: 599.95px)")
                                    .matches
                                )
                                  listScrollRef.current =
                                    mobileScrollRef.current?.scrollTop || 0;
                                setSelection((previous) =>
                                  previous === a.id ? null : a.id
                                );
                                setDraft(false);
                                setMaintenance(null);
                              }}
                              aria-pressed={active}
                              sx={{
                                display: "grid",
                                gridTemplateColumns: "minmax(0,1fr) auto",
                                gap: 0.6,
                                alignItems: "center",
                                textAlign: "left",
                                font: "inherit",
                                color: ink,
                                cursor: "pointer",
                                width: "100%",
                                p: 1.1,
                                borderRadius: "6px",
                                border:
                                  "1px solid " + (active ? "#6695c5" : border),
                                bgcolor: active ? "#e7f0fb" : "#fff",
                                boxShadow: active
                                  ? "0 2px 6px rgba(36,87,131,0.18), 0 4px 12px rgba(36,87,131,0.12)"
                                  : "0 2px 4px rgba(24,44,66,0.08), 0 4px 10px rgba(24,44,66,0.09)",
                                transition:
                                  "box-shadow 150ms ease, border-color 150ms ease",
                                "&:hover": {
                                  borderColor: blue,
                                  boxShadow:
                                    "0 3px 7px rgba(24,44,66,0.12), 0 5px 13px rgba(24,44,66,0.13)"
                                },
                                "&:focus-visible": {
                                  outline: "2px solid " + blue,
                                  outlineOffset: -2
                                }
                              }}
                            >
                              <Stack spacing={0.35} minWidth={0}>
                                <Stack
                                  direction="row"
                                  spacing={0.7}
                                  alignItems="center"
                                >
                                  <ApplicationCultureIcons app={a} size={23} />
                                  <Typography fontWeight={750} noWrap>
                                    {a.code}
                                  </Typography>
                                </Stack>
                                <Typography
                                  variant="body2"
                                  noWrap
                                  title={
                                    a.inputs?.[0]?.input?.name || "Aplicação"
                                  }
                                >
                                  {a.inputs?.[0]?.input?.name || "Aplicação"}
                                </Typography>
                                <Stack
                                  direction="row"
                                  spacing={0.45}
                                  alignItems="center"
                                >
                                  <CalendarIcon
                                    sx={{
                                      fontSize: 12,
                                      color: "#71849a",
                                      flexShrink: 0
                                    }}
                                  />
                                  <Typography
                                    variant="caption"
                                    fontSize={11}
                                    color="text.secondary"
                                    lineHeight={1.35}
                                  >
                                    {date(a.date)} – {date(a.end_date)}
                                  </Typography>
                                </Stack>
                                <Typography
                                  variant="caption"
                                  fontSize={11}
                                  color="text.secondary"
                                  lineHeight={1.35}
                                >
                                  {fmt(v.done)} / {fmt(v.total)} ha ·{" "}
                                  {a.plantations?.length || 0} talhões
                                </Typography>
                              </Stack>
                              <Stack
                                spacing={0.65}
                                alignItems="center"
                                justifyContent="center"
                                sx={{ minWidth: 0, alignSelf: "stretch" }}
                              >
                                <Status app={a} />
                                <CircleProgress pct={v.pct} />
                              </Stack>
                            </Box>
                          );
                        })
                      )}
                      {!visible.length && !loading && !listError && (
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ p: 1 }}
                        >
                          Nenhuma aplicação encontrada.
                        </Typography>
                      )}
                    </Stack>
                  </Paper>
                  <Box
                    className="farm-app-detail"
                    key={app?.id ?? "empty"}
                    component="section"
                    aria-label="Detalhes da aplicação"
                    sx={{
                      ...scrollPane,
                      p: { xs: 1.5, lg: 2 },
                      pb: { xs: 2, lg: 3 },
                      bgcolor: "#f7f9fc"
                    }}
                  >
                    {app ? (
                      <Stack
                        className="farm-detail-sections"
                        spacing={2.5}
                        minWidth={0}
                      >
                        <Paper sx={{ ...sectionPanel, p: { xs: 1.5, md: 2 } }}>
                          <Stack className="farm-ap-overview" spacing={2}>
                            <Stack
                              className="farm-detail-actions"
                              direction="row"
                              spacing={1.3}
                              alignItems="center"
                              flexWrap="wrap"
                              useFlexGap
                            >
                              <Box
                                sx={{
                                  display: "flex",
                                  alignItems: "center",
                                  flexShrink: 0
                                }}
                              >
                                <ApplicationCultureIcons app={app} size={30} />
                              </Box>
                              <Typography fontSize={25} fontWeight={750}>
                                {app.code}
                              </Typography>
                              <Typography variant="body2" fontWeight={600}>
                                {inputs[0]?.input?.name || "Aplicação"}
                              </Typography>
                              <Status app={app} />
                              <Box
                                className="farm-ap-heading-spacer"
                                flex={1}
                              />
                              <Box
                                className="farm-ap-primary-actions"
                                sx={{ display: "contents" }}
                              >
                                <Button
                                  size="small"
                                  variant={showMap ? "contained" : "outlined"}
                                  startIcon={<MapIcon />}
                                  onClick={() => setShowMap((v) => !v)}
                                  aria-pressed={showMap}
                                  aria-label={
                                    showMap ? "Ocultar mapa" : "Exibir mapa"
                                  }
                                >
                                  <span className="farm-ap-label-wide">
                                    {showMap ? "Ocultar mapa" : "Exibir mapa"}
                                  </span>
                                  <span className="farm-phone-only farm-ap-label-short">
                                    {showMap ? "Ocultar" : "Mapa"}
                                  </span>
                                </Button>
                                {access.permissions
                                  ?.canExecuteFarmApplicacoes &&
                                  !finished(app) && (
                                    <Button
                                      size="small"
                                      variant="contained"
                                      startIcon={<AddIcon />}
                                      onClick={() => setDraft(true)}
                                      aria-label="Nova progressão"
                                    >
                                      <span className="farm-ap-label-wide">
                                        Nova progressão
                                      </span>
                                      <span className="farm-phone-only farm-ap-label-short">
                                        Progressão
                                      </span>
                                    </Button>
                                  )}
                                {access.permissions?.canCloseFarmApplicacoes &&
                                  [
                                    "sought",
                                    "active",
                                    "closed",
                                    "finalized"
                                  ].includes(app.status) && (
                                    <Button
                                      size="small"
                                      variant="outlined"
                                      startIcon={
                                        ["closed", "finalized"].includes(
                                          app.status
                                        ) ? (
                                          <LockOpenIcon />
                                        ) : (
                                          <LockIcon />
                                        )
                                      }
                                      onClick={() =>
                                        ask(
                                          ["closed", "finalized"].includes(
                                            app.status
                                          )
                                            ? "reopen"
                                            : "close"
                                        )
                                      }
                                      aria-label={
                                        ["closed", "finalized"].includes(
                                          app.status
                                        )
                                          ? "Reabrir AP"
                                          : "Encerrar AP"
                                      }
                                    >
                                      <span className="farm-ap-label-wide">
                                        {["closed", "finalized"].includes(
                                          app.status
                                        )
                                          ? "Reabrir AP"
                                          : "Encerrar AP"}
                                      </span>
                                      <span className="farm-phone-only farm-ap-label-short">
                                        {["closed", "finalized"].includes(
                                          app.status
                                        )
                                          ? "Reabrir"
                                          : "Encerrar"}
                                      </span>
                                    </Button>
                                  )}
                              </Box>
                              {access.permissions?.canDeleteFarmApplicacoes ===
                                true && (
                                <Button
                                  className="farm-ap-delete"
                                  color="error"
                                  variant="outlined"
                                  size="small"
                                  startIcon={<DeleteIcon />}
                                  aria-label="Excluir aplicação"
                                  onClick={() => ask("delete_application")}
                                  sx={{
                                    flexShrink: 0,
                                    whiteSpace: "nowrap",
                                    fontSize: { xs: 11, sm: 13 }
                                  }}
                                >
                                  Excluir AP
                                </Button>
                              )}
                            </Stack>
                            <Stack
                              direction="row"
                              flexWrap="wrap"
                              useFlexGap
                              spacing={1.5}
                              color="text.secondary"
                            >
                              <Typography variant="body2">
                                Safra {rows[0]?.plantation?.harvest_name || "—"}
                              </Typography>
                              <Typography variant="body2">
                                Ciclo {rows[0]?.plantation?.cycle ?? "—"}
                              </Typography>
                              <Stack
                                direction="row"
                                alignItems="center"
                                spacing={0.6}
                              >
                                <CalendarIcon sx={{ fontSize: 15 }} />
                                <Typography variant="body2">
                                  {date(app.date)} – {date(app.end_date)}
                                </Typography>
                              </Stack>
                            </Stack>
                            <Divider />
                            <Box
                              className="farm-detail-metrics"
                              sx={{
                                display: "grid",
                                gridTemplateColumns: {
                                  xs: "repeat(2,minmax(0,1fr))",
                                  md: "repeat(4,minmax(0,1fr))"
                                },
                                gap: 1
                              }}
                            >
                              <Metric
                                icon={AreaIcon}
                                label="Área solicitada"
                                value={fmt(t.total) + " ha"}
                              />
                              <Metric
                                icon={CheckIcon}
                                label="Área aplicada"
                                value={fmt(t.done) + " ha"}
                              />
                              <Metric
                                icon={PendingIcon}
                                label="Falta aplicar"
                                value={fmt(t.remaining) + " ha"}
                                color="#a87318"
                                bg="#fff2da"
                              />
                              <Paper sx={{ ...metricPanel, p: 1.5 }}>
                                <Stack
                                  direction="row"
                                  spacing={1}
                                  alignItems="center"
                                >
                                  <Box
                                    sx={{
                                      position: "relative",
                                      display: "inline-flex",
                                      flexShrink: 0
                                    }}
                                  >
                                    <CircularProgress
                                      variant="determinate"
                                      value={100}
                                      size={43}
                                      thickness={4}
                                      sx={{ color: "#e1e9f2" }}
                                    />
                                    <CircularProgress
                                      variant="determinate"
                                      value={Math.min(t.pct, 100)}
                                      size={43}
                                      thickness={4}
                                      sx={{
                                        color: blue,
                                        position: "absolute",
                                        left: 0
                                      }}
                                    />
                                  </Box>
                                  <Box>
                                    <Typography
                                      variant="caption"
                                      color="text.secondary"
                                    >
                                      Progresso
                                    </Typography>
                                    <Typography fontWeight={750} fontSize={21}>
                                      {percent(t.pct)}
                                    </Typography>
                                  </Box>
                                </Stack>
                              </Paper>
                            </Box>
                          </Stack>
                        </Paper>
                        {showMap && (
                          <ApplicationMap
                            key={"map:" + project + ":" + app.id}
                            project={project}
                            app={app}
                          />
                        )}
                        <Box
                          sx={{
                            display: "grid",
                            gridTemplateColumns: {
                              xs: "minmax(0,1fr)",
                              xl: "minmax(420px, 4fr) minmax(0, 5fr)"
                            },
                            gap: 2.5,
                            alignItems: "start"
                          }}
                        >
                          <Section
                            icon={LayersIcon}
                            title="Talhões"
                            headerBg="#edf3fa"
                            headerColor="#344c66"
                            headerBorder="#d5e0ed"
                            count={rows.length}
                            action={
                              access.permissions?.canEditFarmApplicacoes &&
                              !finished(app) && (
                                <Button
                                  size="small"
                                  startIcon={<EditIcon />}
                                  onClick={() => setMaintenance("plantations")}
                                >
                                  Editar
                                </Button>
                              )
                            }
                          >
                            <TableContainer className="farm-card-table-wrap">
                              <ResponsiveFarmTable
                                className="farm-card-table farm-plots-table"
                                size="small"
                                sx={{
                                  ...tableSx,
                                  minWidth: 420,
                                  "&& .MuiTableCell-root": {
                                    ...tableSx["&& .MuiTableCell-root"],
                                    padding: "5px 8px !important"
                                  },
                                  "&& .MuiTableBody-root .MuiTableRow-root.plot-selected:nth-of-type(n) .MuiTableCell-root":
                                    { backgroundColor: "#fff2bf !important" },
                                  "&& .MuiTableBody-root .MuiTableRow-root.plot-selected:hover .MuiTableCell-root":
                                    { backgroundColor: "#ffe7a0 !important" }
                                }}
                                aria-label="Talhões da aplicação"
                              >
                                <TableHead>
                                  <TableRow>
                                    <TableCell>Talhão</TableCell>
                                    <TableCell align="right">
                                      Solic. (ha)
                                    </TableCell>
                                    <TableCell align="right">
                                      Aplic. (ha)
                                    </TableCell>
                                    <TableCell align="right">
                                      Rest. (ha)
                                    </TableCell>
                                    <TableCell align="center">
                                      Progresso
                                    </TableCell>
                                  </TableRow>
                                </TableHead>
                                <TableBody>
                                  {visiblePlantations.map((r, i) => {
                                    const n = number(r.sought_area),
                                      p =
                                        n > 0
                                          ? Math.max(
                                              0,
                                              (number(r.applied_area) / n) * 100
                                            )
                                          : 0;
                                    const id = plotKey(r, i),
                                      marked = markedIds.includes(id);
                                    return (
                                      <TableRow
                                        key={r.id ?? i}
                                        selected={marked}
                                        aria-selected={marked}
                                        tabIndex={0}
                                        className={
                                          marked ? "plot-selected" : undefined
                                        }
                                        onClick={() => togglePlot(id)}
                                        onKeyDown={(e) => {
                                          if (
                                            e.key === "Enter" ||
                                            e.key === " "
                                          ) {
                                            e.preventDefault();
                                            togglePlot(id);
                                          }
                                        }}
                                        sx={{
                                          cursor: "pointer",
                                          "&:focus-visible": {
                                            outline: "2px solid #b78312",
                                            outlineOffset: -2
                                          }
                                        }}
                                      >
                                        <TableCell sx={{ fontWeight: 700 }}>
                                          <Stack
                                            direction="row"
                                            alignItems="center"
                                            spacing={0.7}
                                          >
                                            <CultureIcon
                                              culture={plantationCulture(r)}
                                              size={19}
                                            />
                                            <span>
                                              {r.plantation?.name || "—"}
                                            </span>
                                          </Stack>
                                        </TableCell>
                                        <TableCell align="right">
                                          {fmt(n)}
                                        </TableCell>
                                        <TableCell align="right">
                                          {fmt(r.applied_area)}
                                        </TableCell>
                                        <TableCell align="right">
                                          {fmt(
                                            Math.max(
                                              0,
                                              n - number(r.applied_area)
                                            )
                                          )}
                                        </TableCell>
                                        <TableCell
                                          align="center"
                                          sx={{
                                            width: 64,
                                            whiteSpace: "nowrap"
                                          }}
                                        >
                                          <HalfCircleProgress pct={p} />
                                        </TableCell>
                                      </TableRow>
                                    );
                                  })}
                                  <TableRow className="farm-total">
                                    <TableCell>
                                      {hasMorePlantations &&
                                      !expandedPlantations
                                        ? "Total geral (ha)"
                                        : "Total (ha)"}
                                    </TableCell>
                                    <TableCell align="right">
                                      {fmt(t.total)}
                                    </TableCell>
                                    <TableCell align="right">
                                      {fmt(t.done)}
                                    </TableCell>
                                    <TableCell align="right">
                                      {fmt(t.remaining)}
                                    </TableCell>
                                    <TableCell align="center">
                                      <HalfCircleProgress pct={t.pct} />
                                    </TableCell>
                                  </TableRow>
                                </TableBody>
                              </ResponsiveFarmTable>
                            </TableContainer>
                            {markedRows.length > 0 && (
                              <Stack
                                direction="row"
                                alignItems="center"
                                justifyContent="space-between"
                                flexWrap="wrap"
                                useFlexGap
                                spacing={1}
                                role="status"
                                sx={{
                                  px: 1.5,
                                  py: 0.75,
                                  bgcolor: "#fff8df",
                                  borderTop: "1px solid #ead28b",
                                  color: "#79530c"
                                }}
                              >
                                <Stack
                                  direction="row"
                                  alignItems="center"
                                  spacing={1}
                                >
                                  <AreaIcon sx={{ fontSize: 18 }} />
                                  <Box>
                                    <Typography fontSize={11} fontWeight={600}>
                                      {markedRows.length}{" "}
                                      {markedRows.length === 1
                                        ? "talhão selecionado"
                                        : "talhões selecionados"}
                                    </Typography>
                                    <Typography
                                      fontSize={15}
                                      fontWeight={750}
                                      sx={{
                                        fontVariantNumeric: "tabular-nums"
                                      }}
                                    >
                                      {fmt(markedArea)} ha
                                    </Typography>
                                  </Box>
                                </Stack>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  onClick={clearMarkedPlots}
                                  sx={{
                                    color: "#79530c",
                                    borderColor: "#c89b2b",
                                    minHeight: 26,
                                    fontSize: 11,
                                    px: 1,
                                    py: 0.25,
                                    "&:hover": {
                                      bgcolor: "#ffedb5",
                                      borderColor: "#a77c18"
                                    }
                                  }}
                                >
                                  Limpar seleção
                                </Button>
                              </Stack>
                            )}
                            {hasMorePlantations && (
                              <Box
                                sx={{
                                  display: "flex",
                                  justifyContent: "center",
                                  alignItems: "center",
                                  py: 0.35,
                                  bgcolor: "#f8fafd",
                                  borderTop: "1px solid #d5e0ed"
                                }}
                              >
                                <Tooltip
                                  title={
                                    expandedPlantations
                                      ? "Recolher talhões"
                                      : `Exibir todos os ${rows.length} talhões`
                                  }
                                >
                                  <IconButton
                                    size="small"
                                    aria-expanded={expandedPlantations}
                                    aria-label={
                                      expandedPlantations
                                        ? "Recolher para 10 talhões"
                                        : `Exibir todos os ${rows.length} talhões`
                                    }
                                    onClick={() =>
                                      setExpandedPlantations((v) => !v)
                                    }
                                    sx={{
                                      color: blue,
                                      borderRadius: "4px",
                                      px: 2,
                                      "&:hover": { bgcolor: "#e3edf8" }
                                    }}
                                  >
                                    <ExpandIcon
                                      sx={{
                                        transform: expandedPlantations
                                          ? "rotate(180deg)"
                                          : "none",
                                        transition: "transform 150ms ease"
                                      }}
                                    />
                                  </IconButton>
                                </Tooltip>
                              </Box>
                            )}
                          </Section>
                          <Section
                            icon={ScienceIcon}
                            title="Insumos"
                            headerBg="#f0f5f1"
                            headerColor="#36594a"
                            headerBorder="#d7e5dc"
                            count={inputs.length}
                            titleAction={
                              access.permissions?.canEditFarmApplicacoes &&
                              !finished(app) && (
                                <Button
                                  size="small"
                                  variant="text"
                                  startIcon={<EditIcon />}
                                  onClick={() => setMaintenance("inputs")}
                                  sx={{ color: "#36594a" }}
                                >
                                  Editar
                                </Button>
                              )
                            }
                            action={
                              <Stack
                                direction="row"
                                spacing={1}
                                flexWrap="wrap"
                                useFlexGap
                              >
                                {access.permissions?.canMoveFarmInputs &&
                                  (app.farm_schema_version === 2 ||
                                    (app.farm_schema_version == null &&
                                      project === 25 &&
                                      app.id === -4573 &&
                                      app.farmApplicacoes === true &&
                                      app.code === "AP1")) &&
                                  !app.farm_inputs_reconciled_at &&
                                  [
                                    "sought",
                                    "active",
                                    "closed",
                                    "finalized"
                                  ].includes(app.status) && (
                                    <Button
                                      size="small"
                                      variant="outlined"
                                      startIcon={<AddIcon />}
                                      onClick={() => setMovement(true)}
                                      sx={{
                                        borderColor: "#8eaf9a",
                                        color: "#36594a",
                                        bgcolor: "#fff",
                                        "&:hover": {
                                          borderColor: "#36594a",
                                          bgcolor: "#e4eee7"
                                        }
                                      }}
                                    >
                                      Nova movimentação
                                    </Button>
                                  )}
                              </Stack>
                            }
                          >
                            <TableContainer className="farm-card-table-wrap">
                              <ResponsiveFarmTable
                                className="farm-card-table farm-inputs-table"
                                emptyText="Nenhum insumo nesta aplicação."
                                size="small"
                                sx={{
                                  ...tableSx,
                                  minWidth: 440,
                                  "&& .MuiTableCell-root": {
                                    ...tableSx["&& .MuiTableCell-root"],
                                    padding: "5px 8px !important"
                                  },
                                  "&& .MuiTableCell-head": {
                                    ...tableSx["&& .MuiTableCell-head"],
                                    padding: "9px 10px !important",
                                    backgroundColor: "#e4eee7 !important",
                                    color: "#36594a !important",
                                    borderBottom: "1px solid #d2e2d7 !important"
                                  },
                                  "&& .MuiTableCell-alignRight": {
                                    ...tableSx["&& .MuiTableCell-alignRight"],
                                    width: "1%"
                                  }
                                }}
                                aria-label="Insumos da aplicação"
                              >
                                <TableHead>
                                  <TableRow>
                                    <TableCell sx={{ minWidth: 135 }}>
                                      Produto
                                    </TableCell>
                                    <TableCell
                                      sx={{ width: "24%", minWidth: 105 }}
                                    >
                                      Categoria
                                    </TableCell>
                                    <TableCell align="right">
                                      Dose / ha
                                    </TableCell>
                                    <TableCell align="right">
                                      Quantidade
                                    </TableCell>
                                    <TableCell align="center">
                                      Progresso
                                    </TableCell>
                                  </TableRow>
                                </TableHead>
                                <TableBody>
                                  {inputs.map((r, i) => (
                                    <TableRow key={r.id ?? i}>
                                      <TableCell>
                                        <Typography
                                          variant="body2"
                                          fontWeight={650}
                                        >
                                          {r.input?.name || "—"}
                                        </Typography>
                                      </TableCell>
                                      <TableCell>
                                        <InputCategory
                                          name={r.input?.input_type_name}
                                        />
                                      </TableCell>
                                      <TableCell
                                        align="right"
                                        sx={{ whiteSpace: "nowrap" }}
                                      >
                                        {dose(r.sought_dosage_value)}{" "}
                                        {unit(r.sought_dosage_unit)}
                                      </TableCell>
                                      <TableCell align="right">
                                        {r.sought_quantity == null
                                          ? "—"
                                          : quantity(r.sought_quantity) +
                                            " " +
                                            formatUnit(r.sought_quantity_unit)}
                                      </TableCell>
                                      <TableCell
                                        align="center"
                                        sx={{ width: 64, whiteSpace: "nowrap" }}
                                      >
                                        {!isOperation(r) &&
                                        number(r.sought_quantity) > 0 ? (
                                          <HalfCircleProgress
                                            pct={
                                              ((inputNet.get(
                                                JSON.stringify([
                                                  r.input?.id,
                                                  r.sought_quantity_unit
                                                ])
                                              ) || 0) /
                                                number(r.sought_quantity)) *
                                              100
                                            }
                                            color={
                                              (inputNet.get(
                                                JSON.stringify([
                                                  r.input?.id,
                                                  r.sought_quantity_unit
                                                ])
                                              ) || 0) >
                                              number(r.sought_quantity) + 1e-9
                                                ? "#b45309"
                                                : "#36594a"
                                            }
                                          />
                                        ) : (
                                          "—"
                                        )}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </ResponsiveFarmTable>
                            </TableContainer>
                          </Section>
                        </Box>
                        <Section
                          icon={HistoryIcon}
                          title="Histórico de progressões"
                          count={progresses.length}
                          action={
                            access.permissions?.canExecuteFarmApplicacoes &&
                            !finished(app) && (
                              <Button
                                size="small"
                                startIcon={<AddIcon />}
                                onClick={() => setDraft(true)}
                              >
                                Nova progressão
                              </Button>
                            )
                          }
                        >
                          <ProgressTimeline
                            app={app}
                            progresses={progresses}
                            canDelete={
                              access.permissions?.canEditFarmApplicacoes &&
                              !finished(app)
                            }
                            onDelete={(id) => ask("delete_progress", id)}
                          />
                        </Section>
                        <Section
                          icon={ScienceIcon}
                          title="Movimentações de insumos"
                          headerBg="#f0f5f1"
                          headerColor="#36594a"
                          headerBorder="#d7e5dc"
                          action={
                            access.permissions?.canMoveFarmInputs &&
                            (app.farm_schema_version === 2 ||
                              (app.farm_schema_version == null &&
                                project === 25 &&
                                app.id === -4573 &&
                                app.farmApplicacoes === true &&
                                app.code === "AP1")) &&
                            !app.farm_inputs_reconciled_at &&
                            [
                              "sought",
                              "active",
                              "closed",
                              "finalized"
                            ].includes(app.status) && (
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={<AddIcon />}
                                onClick={() => setMovement(true)}
                                sx={{
                                  borderColor: "#8eaf9a",
                                  color: "#36594a",
                                  bgcolor: "#fff",
                                  "&:hover": {
                                    borderColor: "#36594a",
                                    bgcolor: "#e4eee7"
                                  }
                                }}
                              >
                                Nova movimentação
                              </Button>
                            )
                          }
                          count={
                            (app.input_movimentations || []).filter(
                              (m) =>
                                ![
                                  ...(app.inputs || []),
                                  ...(app.farm_removed_inputs || [])
                                ].some(
                                  (r) =>
                                    r.input?.id === m.input_id && isOperation(r)
                                )
                            ).length
                          }
                        >
                          <MovementHistory
                            key={"movement-history:" + project + ":" + app.id}
                            app={app}
                            project={project}
                            canClose={
                              access.permissions?.canCloseFarmApplicacoes
                            }
                            canMove={access.permissions?.canMoveFarmInputs}
                            onSaved={(updated) =>
                              onApplicationUpdated(project, updated)
                            }
                          />
                        </Section>
                        {movement && (
                          <MovementDialog
                            key={"movement-dialog:" + project + ":" + app.id}
                            app={app}
                            project={project}
                            onClose={() => setMovement(false)}
                            onSaved={(updated) => {
                              setMovement(false);
                              onApplicationUpdated(project, updated);
                            }}
                          />
                        )}

                        {maintenance && (
                          <MaintenanceDialog
                            key={
                              "maintenance:" +
                              project +
                              ":" +
                              app.id +
                              ":" +
                              maintenance
                            }
                            kind={maintenance}
                            app={app}
                            project={project}
                            onClose={() => setMaintenance(null)}
                            onSaved={(updated) => {
                              setMaintenance(null);
                              onApplicationUpdated(project, updated);
                            }}
                          />
                        )}
                        {draft && (
                          <ProgressDraft
                            key={"progress-draft:" + project + ":" + app.id}
                            app={app}
                            project={project}
                            onSaved={(updated) => {
                              setDraft(false);
                              onApplicationUpdated(project, updated);
                            }}
                            onClose={() => setDraft(false)}
                          />
                        )}
                        <ObservationPanel
                          key={"observations:" + project + ":" + app.id}
                          app={app}
                          project={project}
                          canEdit={
                            access.permissions?.canEditFarmApplicacoes &&
                            [
                              "sought",
                              "active",
                              "closed",
                              "finalized"
                            ].includes(app.status)
                          }
                          onSaved={(updated) =>
                            onApplicationUpdated(project, updated)
                          }
                        />
                      </Stack>
                    ) : (
                      <EmptySelection
                        loading={loading}
                        listError={listError}
                        hasApplications={apps.length > 0}
                      />
                    )}
                  </Box>
                </Box>
              </Box>
            </Fade>
          )}
        </Box>
        {(!applicationView || !app) && (
          <Box
            component="nav"
            className="farm-phone-only farm-bottom-nav"
            aria-label="Navegação FarmAplicações"
          >
            <Button
              aria-current={applicationView ? "page" : undefined}
              onClick={() => navigate("applications")}
              startIcon={<LayersIcon />}
            >
              APs
            </Button>
            {access.permissions?.canManageFarmStock && (
              <Button
                aria-current={stockView ? "page" : undefined}
                onClick={() => navigate("stock")}
                startIcon={<WarehouseIcon />}
              >
                Estoque
              </Button>
            )}
            <Button
              aria-current={receiptView ? "page" : undefined}
              aria-label={
                receiptCount > 0
                  ? "Recebimentos, " + receiptCount + " pendências"
                  : "Recebimentos"
              }
              onClick={() => navigate("receipts")}
              startIcon={
                <Box
                  component="span"
                  sx={{
                    position: "relative",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  <ReceiptIcon
                    sx={
                      receiptCount > 0
                        ? { color: "#e58a16 !important" }
                        : undefined
                    }
                  />
                  {receiptCount > 0 && (
                    <Box
                      component="span"
                      sx={{
                        position: "absolute",
                        left: "calc(100% + 3px)",
                        top: "50%",
                        transform: "translateY(-50%)",
                        px: 0.65,
                        minWidth: 18,
                        lineHeight: "16px",
                        borderRadius: "4px",
                        bgcolor: "#f0b65b",
                        color: "#142c48",
                        fontSize: 10,
                        fontWeight: 750,
                        textAlign: "center",
                        whiteSpace: "nowrap"
                      }}
                    >
                      {receiptCount}
                    </Box>
                  )}
                </Box>
              }
            >
              <Box component="span" sx={{ whiteSpace: "nowrap" }}>
                Recebimentos
              </Box>
            </Button>
          </Box>
        )}
      </Box>
      <Dialog
        className="farm-mobile-dialog"
        open={Boolean(confirm)}
        onClose={() => {
          if (!actionBusy) setConfirm(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          {confirm?.action === "delete_application"
            ? "Excluir aplicação"
            : confirm?.action === "delete_progress"
              ? "Excluir progressão"
              : confirm?.action === "close"
                ? "Encerrar aplicação"
                : "Reabrir aplicação"}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            {deletingApplication
              ? deleteBlocked ||
                "Excluir " +
                  confirm.app.code +
                  "? A AP será removida da listagem e dos relatórios. O documento completo será preservado em auditoria. Esta ação não poderá ser desfeita pela central."
              : confirm?.action === "delete_progress"
                ? "A área desta progressão será revertida e o registro preservado na auditoria."
                : confirm?.action === "close"
                  ? "Encerrar " +
                    confirm.app.code +
                    "? Área restante: " +
                    fmt(totals(confirm.app).remaining) +
                    " ha. O saldo não será marcado como aplicado."
                  : "As progressões existentes serão preservadas."}
          </Typography>
          {actionError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {actionError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={actionBusy} onClick={() => setConfirm(null)}>
            {deleteBlocked ? "Fechar" : "Cancelar"}
          </Button>
          {!deleteBlocked && (
            <Button
              disabled={
                actionBusy ||
                (deletingApplication &&
                  access.permissions?.canDeleteFarmApplicacoes !== true)
              }
              variant="contained"
              color={
                ["delete_application", "delete_progress"].includes(
                  confirm?.action
                )
                  ? "error"
                  : "primary"
              }
              onClick={perform}
              startIcon={
                actionBusy ? (
                  <CircularProgress size={16} color="inherit" />
                ) : undefined
              }
            >
              {deletingApplication ? "Excluir aplicação" : "Confirmar"}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function ObservationPanel({ app, project, canEdit, onSaved }) {
  const [open, setOpen] = useState(false),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const operation = useRef(null),
    lock = useRef(false),
    version = useRef(null);
  const start = () => {
    setNote(app.observations || "");
    setError("");
    operation.current = crypto.randomUUID();
    version.current = app.updated_at;
    setOpen(true);
  };
  const save = async () => {
    if (lock.current || note.length > 2000) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const r = await farmRequest(
        "projects/" + project + "/applications/" + app.id + "/actions/",
        "POST",
        {
          action: "edit_observations",
          observations: note,
          version: version.current,
          operation_id: operation.current
        }
      );
      setOpen(false);
      onSaved(r.application);
    } catch (e) {
      setError(
        String(
          e.response?.data?.detail || "Não foi possível salvar a observação."
        )
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <Paper sx={{ ...sectionPanel, p: 2 }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        mb={0.5}
      >
        <Typography fontWeight={700}>Observações</Typography>
        {canEdit && (
          <Button
            variant="outlined"
            size="small"
            startIcon={<EditIcon />}
            onClick={start}
          >
            Editar
          </Button>
        )}
      </Stack>
      <Typography
        variant="body2"
        color={app.observations ? "text.primary" : "text.secondary"}
        sx={{ whiteSpace: "pre-wrap" }}
      >
        {app.observations || "Nenhuma observação registrada."}
      </Typography>
      <Dialog
        className="farm-mobile-dialog"
        open={open}
        fullWidth
        maxWidth="sm"
        onClose={() => {
          if (!busy) setOpen(false);
        }}
      >
        <DialogTitle
          sx={{
            bgcolor: "#142c48",
            color: "#fff",
            fontWeight: 750,
            fontSize: 18
          }}
        >
          Editar observações · {app.code}
        </DialogTitle>
        <DialogContent dividers sx={{ p: 2 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {error}
            </Alert>
          )}
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={4}
            maxRows={12}
            value={note}
            disabled={busy}
            inputProps={{
              maxLength: 2000,
              "aria-label": "Observações da aplicação"
            }}
            onChange={(e) => {
              setNote(e.target.value);
              operation.current = crypto.randomUUID();
            }}
            helperText={note.length + " / 2000"}
          />
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button
            disabled={busy || note.length > 2000}
            variant="contained"
            onClick={save}
          >
            Salvar
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
