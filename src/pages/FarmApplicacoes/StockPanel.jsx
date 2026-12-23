import TransferDialog from "./TransferDialog";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import ResponsiveFarmTable from "./ResponsiveFarmTable";
import StockMovementFilter from "./StockMovementFilter";
import {
    filterStockMovements,
    filterStockPeriod
} from "./stockMovementDirection";
import { formatUnit } from "./units";
import { useEffect, useState, useRef, useMemo } from "react";
import SearchIcon from "@mui/icons-material/Search";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    MenuItem,
    Paper,
    Stack,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
    Autocomplete,
    InputAdornment,
    IconButton,
    Skeleton
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import FileDownloadIcon from "@mui/icons-material/FileDownloadOutlined";
import Tooltip from "@mui/material/Tooltip";
import InventoryIcon from "@mui/icons-material/Inventory2Outlined";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import RemoveIcon from "@mui/icons-material/Remove";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import CloseIcon from "@mui/icons-material/Close";
import WarehouseIcon from "@mui/icons-material/WarehouseOutlined";
import { farmRequest } from "../../services/farmApplicacoesApi";
import {
    cachedFarmRequest,
    peekFarm,
    writeFarm,
    staleWarehouseStock,
    PRODUCT_CATALOG_PATH,
    stockProducts
} from "../../store/farmApplicacoes/cache";
import InputCategory from "./InputCategory";
import {
    tableSx,
    panelSx,
    tablePanelSx,
    stockTableScrollSx,
    compactButtonSx,
    compactInputSx,
    sectionHeadingSx,
    sectionTitleSx,
    filterSx
} from "./stockTableStyles";
const types = {
    opening: "Saldo inicial",
    entry: "Entrada",
    exit: "Saída",
    adjustment_in: "Ajuste positivo",
    adjustment_out: "Ajuste negativo"
};
const operationStyles = {
    opening: {
        icon: InventoryIcon,
        color: "#245783",
        tint: "#eaf2fb",
        description: "Inventário inicial"
    },
    entry: {
        icon: ArrowDownwardIcon,
        color: "#278449",
        tint: "#e8f5e9",
        description: "Recebimento de insumos"
    },
    exit: {
        icon: ArrowUpwardIcon,
        color: "#b83232",
        tint: "#fcecec",
        description: "Saída do almoxarifado"
    },
    adjustment_in: {
        icon: AddIcon,
        color: "#087f78",
        tint: "#e4f5f2",
        description: "Correção para maior"
    },
    adjustment_out: {
        icon: RemoveIcon,
        color: "#a87318",
        tint: "#fff2da",
        description: "Correção para menor"
    }
};
const historyTypes = {
    ...types,
    transfer_in: "Entrada · transferência",
    transfer_out: "Saída · transferência",
    ap_exit: "Retirada AP",
    ap_return: "Devolução AP",
    ap_reverse_in: "Estorno retirada AP",
    ap_reverse_out: "Estorno devolução AP",
    manual_reverse_in: "Estorno de saída",
    manual_reverse_out: "Estorno de entrada"
};
const outgoing = (k) => ["exit", "adjustment_out"].includes(k);
const localDay = (value) =>
    new Intl.DateTimeFormat("sv-SE", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date(value));
const today = () => dayjs(localDay(new Date()));
const movementDay = (m) => m.movement_date || localDay(m.created_at);
const movementDateLabel = (m) => dayjs(movementDay(m)).format("DD/MM/YYYY");
const compareHistory = (a, b) =>
    movementDay(b).localeCompare(movementDay(a)) ||
    new Date(b.created_at) - new Date(a.created_at);
const fmt = (n) =>
    Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 6 });
const searchKey = (value) =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("pt-BR")
        .replace(/\s+/g, " ")
        .trim();
const searchFields = (values) =>
    values.map(searchKey).filter(Boolean).join(" ");
const errorText = (e) => {
    const d = e.response?.data;
    return Array.isArray(d)
        ? d.join(" ")
        : d?.detail || e.message || "Não foi possível concluir a operação.";
};
function stockSkeletonRows(columns) {
    return Array.from({ length: 4 }, (_, i) => (
        <TableRow key={"skeleton-" + i}>
            {Array.from({ length: columns }, (_, j) => (
                <TableCell key={j}>
                    <Skeleton
                        animation="wave"
                        variant="rounded"
                        height={18}
                        width={j === 0 ? "85%" : j === columns - 1 ? "65%" : "75%"}
                        sx={{ bgcolor: "#e5ecf4", ml: j === columns - 1 ? "auto" : 0 }}
                    />
                </TableCell>
            ))}
        </TableRow>
    ));
}

const warehousePath = (project) => "projects/" + project + "/warehouses/";
const defaultWarehouse = (list) =>
    list.find((w) => w.active && w.is_default)?.id ??
    list.find((w) => w.active)?.id ??
    list[0]?.id ??
    "";
const stockPath = (project, warehouse) =>
    warehousePath(project) + Math.abs(warehouse) + "/stock/";
export default function StockPanel({ project, viewState, onViewState }) {
    const initialWarehouses = peekFarm(warehousePath(project))?.warehouses || [];
    const initialWarehouse =
        viewState?.warehouse ?? defaultWarehouse(initialWarehouses);
    const [warehouses, setWarehouses] = useState(initialWarehouses),
        [warehouse, setWarehouse] = useState(initialWarehouse),
        [data, setData] = useState(() =>
            initialWarehouse !== ""
                ? peekFarm(stockPath(project, initialWarehouse)) || null
                : null
        ),
        [catalog, setCatalog] = useState([]),
        [search, setSearch] = useState(viewState?.search || ""),
        [selected, setSelected] = useState(null),
        [kind, setKind] = useState("entry"),
        [amount, setAmount] = useState(""),
        [note, setNote] = useState(""),
        [open, setOpen] = useState(false),
        [busy, setBusy] = useState(false),
        [loading, setLoading] = useState(
            () =>
                initialWarehouse === "" ||
                !peekFarm(stockPath(project, initialWarehouse))
        ),
        [error, setError] = useState(""),
        [modalError, setModalError] = useState(""),
        [refresh, setRefresh] = useState(0);
    const [transferProduct,setTransferProduct]=useState(null);
    const [direction, setDirection] = useState("all"),
        [start, setStart] = useState(""),
        [end, setEnd] = useState("");
    const invalidPeriod = !!start && !!end && start > end;
    const [movementDate, setMovementDate] = useState(today),
        [editing, setEditing] = useState(null);
    const lock = useRef(false),
        op = useRef(null),
        catalogGeneration = useRef(0);
    const [catalogLoading, setCatalogLoading] = useState(false),
        [controlBusy, setControlBusy] = useState(false),
        [controlError, setControlError] = useState("");
    const controlLock = useRef(false),
        reverseLock = useRef(false),
        reverseOp = useRef(null);
    const [target, setTarget] = useState(null),
        [reverseBusy, setReverseBusy] = useState(false),
        [reverseError, setReverseError] = useState("");
    const base = stockPath(project, warehouse);
    const lastRefresh = useRef(0);
    const warehouseRef = useRef(warehouse);
    warehouseRef.current = warehouse;
    useEffect(() => {
        let live = true;
        cachedFarmRequest(warehousePath(project))
            .then((r) => {
                if (!live) return;
                const list = r.warehouses || [];
                setWarehouses(list);
                const current = warehouseRef.current;
                if (!list.some((w) => w.id === current)) {
                    const next = defaultWarehouse(list);
                    setWarehouse(next);
                    if (next === "") setLoading(false);
                }
            })
            .catch((e) => {
                if (live) {
                    setError(errorText(e));
                    setLoading(false);
                }
            });
        return () => {
            live = false;
        };
    }, [project]);
    useEffect(() => {
        if (warehouse === "") return;
        let live = true;
        const cached = peekFarm(base);
        setData(cached || null);
        setLoading(!cached);
        setError("");
        const force = refresh !== lastRefresh.current;
        lastRefresh.current = refresh;
        cachedFarmRequest(base, { force })
            .then((r) => {
                if (live) setData(r);
            })
            .catch((e) => {
                if (live) setError(errorText(e));
            })
            .finally(() => {
                if (live) setLoading(false);
            });
        return () => {
            live = false;
        };
    }, [base, warehouse, refresh]);
    const loadCatalog = async () => {
        const generation = ++catalogGeneration.current;
        const cached = peekFarm(PRODUCT_CATALOG_PATH);
        if (cached) setCatalog(stockProducts(cached.products));
        setCatalogLoading(!cached);
        setModalError("");
        try {
            const r = await cachedFarmRequest(PRODUCT_CATALOG_PATH, {
                force: !!modalError
            });
            if (generation === catalogGeneration.current)
                setCatalog(stockProducts(r.products));
        } catch (e) {
            if (generation === catalogGeneration.current) setModalError(errorText(e));
        } finally {
            if (generation === catalogGeneration.current) setCatalogLoading(false);
        }
    };
    const close = () => {
        if (!lock.current) {
            catalogGeneration.current++;
            setCatalogLoading(false);
            setOpen(false);
        }
    };
    const begin = () => {
        setEditing(null);
        setMovementDate(today());
        setSelected(null);
        setKind("entry");
        setAmount("");
        setNote("");
        setCatalog(stockProducts(peekFarm(PRODUCT_CATALOG_PATH)?.products));
        op.current = crypto.randomUUID();
        setOpen(true);
        loadCatalog();
    };
    const beginEdit = (m) => {
        setEditing(m);
        setMovementDate(dayjs(movementDay(m)));
        setSelected({
            id: m.product_id,
            name: m.product,
            category: m.category,
            unit: m.unit
        });
        setKind(m.kind);
        setAmount(String(m.quantity).replace(".", ","));
        setNote(m.note || "");
        setCatalog(stockProducts(peekFarm(PRODUCT_CATALOG_PATH)?.products));
        op.current = crypto.randomUUID();
        setOpen(true);
        loadCatalog();
    };
    const control = async (action) => {
        if (controlLock.current) return;
        controlLock.current = true;
        setControlBusy(true);
        setControlError("");
        try {
            await farmRequest(base + action + "/", "POST", {});
        } catch (e) {
            setControlError(errorText(e));
        } finally {
            staleWarehouseStock(warehouse);
            controlLock.current = false;
            setControlBusy(false);
            setRefresh((n) => n + 1);
        }
    };
    const applyMutation = (result) => {
        if (
            !result?.movement ||
            result.warehouse_id !== Math.abs(warehouse) ||
            !Object.prototype.hasOwnProperty.call(result, "balance")
        )
            throw new Error(
                "Resposta de movimentação incompatível. Atualize o almoxarifado para conferir o lançamento."
            );
        const m = result.movement,
            b = result.balance;
        const previous = peekFarm(base) || data;
        if (previous) {
            if (previous.warehouse.id !== result.warehouse_id) return;
            const balances = previous.balances.filter(
                (item) => item.product_id !== m.product_id
            );
            if (b) balances.push(b);
            balances.sort((a, b) => a.product.localeCompare(b.product, "pt-BR"));
            const movements = previous.movements
                .filter((item) => item.id !== m.id)
                .map((item) =>
                    m.reverses_id === item.id
                        ? { ...item, reversed: true, can_delete: false }
                        : item
                );
            movements.unshift(m);
            movements.sort(compareHistory);
            const updated = {
                ...previous,
                balances,
                movements: movements.slice(0, previous.movement_limit || 200)
            };
            staleWarehouseStock(warehouse);
            writeFarm(base, updated);
            setData(updated);
        }
    };
    const reverse = async () => {
        if (!target || reverseLock.current) return;
        reverseLock.current = true;
        setReverseBusy(true);
        setReverseError("");
        try {
            const result = await farmRequest(
                base + "movements/" + target.id + "/reverse/",
                "POST",
                { confirm_delete: true, operation_id: reverseOp.current }
            );
            applyMutation(result);
            setTarget(null);
        } catch (e) {
            setReverseError(errorText(e));
        } finally {
            reverseLock.current = false;
            setReverseBusy(false);
        }
    };
    const existing = (data?.balances || []).find(
        (b) => b.product_id === selected?.id
    );
    const current = Number(existing?.quantity || 0);
    const numeric = Number(amount.replace(",", "."));
    const amountValid =
        /^\d+(?:,\d{1,6})?$/.test(amount) &&
        Number.isFinite(numeric) &&
        numeric > 0 &&
        numeric < 1e12;
    const sameProduct = editing?.product_id === selected?.id;
    const originalEffect = editing
        ? (outgoing(editing.kind) ? -1 : 1) * Number(editing.quantity)
        : 0;
    const projected =
        current -
        (sameProduct ? originalEffect : 0) +
        (outgoing(kind) ? -numeric : numeric);
    const invalidOpening =
        kind === "opening" &&
        !!existing?.has_opening &&
        !(sameProduct && editing?.kind === "opening");
    const dateValid =
        !!movementDate?.isValid() && !movementDate.isAfter(today(), "day");
    const negativeBalance = amountValid && projected < -1e-9;
    const unit = formatUnit(selected?.unit);
    const style = operationStyles[kind];
    const valid =
        dateValid &&
        amountValid &&
        !!selected &&
        !invalidOpening &&
        !catalogLoading &&
        Math.abs(projected) < 1e12 &&
        (!existing || existing.unit === selected.unit);
    const save = async () => {
        if (lock.current || !valid) return;
        lock.current = true;
        setBusy(true);
        setModalError("");
        try {
            await farmRequest(
                editing ? base + "movements/" + editing.id + "/edit/" : base,
                "POST",
                {
                    product_id: selected.id,
                    kind,
                    quantity: amount.replace(",", "."),
                    note,
                    movement_date: movementDate.format("YYYY-MM-DD"),
                    operation_id: op.current
                }
            );
            staleWarehouseStock(warehouse);
            setData(null);
            setLoading(true);
            setRefresh((n) => n + 1);
            setOpen(false);
        } catch (e) {
            setModalError(errorText(e));
        } finally {
            lock.current = false;
            setBusy(false);
        }
    };
    const change = (fn) => (v) => {
        op.current = crypto.randomUUID();
        fn(v);
    };
    const searchIndex = useMemo(() => {
        const warehouseName = data?.warehouse?.name;
        const balanceRows = (data?.balances || [])
            .filter((b) => Number(b.quantity) !== 0)
            .map((b) => ({
                row: b,
                key: searchFields([
                    b.product,
                    b.product_id,
                    b.category,
                    b.unit,
                    formatUnit(b.unit),
                    b.quantity,
                    fmt(b.quantity),
                    fmt(b.quantity) + " " + formatUnit(b.unit),
                    warehouseName,
                    Number(b.quantity) < 0
                        ? "Saldo negativo"
                        : Number(b.quantity) === 0
                            ? "Saldo zerado"
                            : "Saldo positivo"
                ])
            }));
        const movementRows = (data?.movements || []).map((m) => ({
            row: m,
            key: searchFields([
                m.product,
                m.product_id,
                m.category,
                m.project,
                m.project_id,
                m.restricted_project ? "Projeto restrito" : "",
                m.application,
                m.application_id,
                m.note,
                historyTypes[m.kind],
                m.kind,
                m.quantity,
                fmt(m.quantity),
                m.unit,
                formatUnit(m.unit),
                fmt(m.quantity) + " " + formatUnit(m.unit),
                m.balance_after,
                m.created_at,
                m.movement_date,
                m.created_at ? movementDateLabel(m) : "",
                m.actor_uid,
                m.id,
                warehouseName,
                m.reversed ? "Estornado" : "",
                m.reverses_id ? "Estorno" : "",
                m.affects_stock === false
                    ? m.stock_status === "historical"
                        ? "Anterior ao controle Movimentação histórica"
                        : "Pendente"
                    : "Baixa física"
            ])
        }));
        return { balanceRows, movementRows };
    }, [data]);
    const { balances, history: unfilteredHistory } = useMemo(() => {
        const terms = searchKey(search).split(" ").filter(Boolean);
        const matches = (entry) => terms.every((term) => entry.key.includes(term));
        const balanceMatches = searchIndex.balanceRows.filter(matches);
        const movementMatches = searchIndex.movementRows.filter(matches);
        const matchingProducts = new Set(
            movementMatches
                .map((entry) => entry.row.product_id)
                .filter((id) => id != null)
        );
        const matchingNames = new Set(
            movementMatches
                .filter((entry) => entry.row.product_id == null)
                .map((entry) => searchKey(entry.row.product))
        );
        return {
            balances: searchIndex.balanceRows
                .filter(
                    (entry) =>
                        balanceMatches.includes(entry) ||
                        matchingProducts.has(entry.row.product_id) ||
                        matchingNames.has(searchKey(entry.row.product))
                )
                .map((entry) => entry.row),
            history: movementMatches.map((entry) => entry.row)
        };
    }, [searchIndex, search]);
    const history = useMemo(
        () =>
            filterStockPeriod(
                filterStockMovements(unfilteredHistory, direction),
                start,
                end,
                movementDay
            ),
        [unfilteredHistory, direction, start, end]
    );
    const exportBalances = async () => {
        try {
            const XLSX = await import("xlsx");
            const rows = balances.map((b) => ({
                Fazenda: data?.warehouse?.farm || "",
                Almoxarifado: data?.warehouse?.name || "",
                "ID do produto": b.product_id,
                Produto: b.product,
                Categoria: b.category || "",
                "Saldo físico": Number(b.quantity),
                Unidade: formatUnit(b.unit)
            }));
            const sheet = XLSX.utils.json_to_sheet(rows);
            sheet["!cols"] = [30, 24, 16, 38, 24, 18, 12].map((wch) => ({ wch }));
            sheet["!autofilter"] = { ref: sheet["!ref"] };
            const book = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(book, sheet, "Saldo físico");
            const name = (data?.warehouse?.name || "almoxarifado")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-zA-Z0-9_-]/g, "_");
            const date = new Intl.DateTimeFormat("sv-SE", {
                timeZone: "America/Sao_Paulo",
                year: "numeric",
                month: "2-digit",
                day: "2-digit"
            }).format(new Date());
            XLSX.writeFile(book, "Saldo_Fisico_" + name + "_" + date + ".xlsx");
        } catch (e) {
            setError("Não foi possível exportar o saldo físico.");
        }
    };
    const exportHistory = async () => {
        try {
            const XLSX = await import("xlsx");
            const rows = history.map((m) => ({
                Data: movementDateLabel(m),
                Almoxarifado: data?.warehouse?.name || "",
                Produto: m.product,
                Categoria: m.category || "",
                Tipo: historyTypes[m.kind] || m.kind,
                Status: m.reversed ? "Estornado" : m.reverses_id ? "Estorno" : "",
                Projeto: m.restricted_project ? "Projeto restrito" : m.project || "",
                AP: m.application || "",
                Quantidade: Number(m.quantity),
                Unidade: formatUnit(m.unit),
                "Baixa física": m.affects_stock === false ? "Não" : "Sim",
                Observação: m.note || ""
            }));
            const sheet = XLSX.utils.json_to_sheet(rows);
            sheet["!cols"] = [22, 22, 36, 22, 22, 16, 28, 12, 16, 12, 16, 48].map(
                (wch) => ({ wch })
            );
            const book = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(book, sheet, "Extrato");
            XLSX.writeFile(
                book,
                "Extrato_" +
                (data?.warehouse?.name || "almoxarifado").replace(
                    /[^a-zA-Z0-9_-]/g,
                    "_"
                ) +
                "_" +
                new Date().toISOString().slice(0, 10) +
                ".xlsx"
            );
        } catch (e) {
            setError("Não foi possível exportar o extrato.");
        }
    };
    return (
        <Stack className="farm-stock-panel" spacing={2} sx={{ minWidth: 0, pb: 2 }}>
            <Stack
                direction={{ xs: "column", sm: "row" }}
                alignItems={{ sm: "center" }}
                spacing={1}
            >
                <Typography fontSize={21} fontWeight={750} color="#182c42" flex={1}>
                    Gestão de almoxarifados
                </Typography>
                {data && (
                    <Chip
                        size="small"
                        variant="outlined"
                        color={data.warehouse.stock_enabled_at ? "success" : "default"}
                        label={
                            data.warehouse.stock_enabled_at
                                ? "Controle físico ativo"
                                : "Controle físico em implantação"
                        }
                    />
                )}{" "}
            </Stack>
            {error && <Alert severity="error">{error}</Alert>}
            {controlError && (
                <Alert severity="error" onClose={() => setControlError("")}>
                    {controlError}
                </Alert>
            )}
            {data?.pending && (
                <Alert
                    severity="warning"
                    action={
                        data.pending.can_recover !== false ? (
                            <Button
                                color="inherit"
                                size="small"
                                sx={compactButtonSx}
                                disabled={controlBusy}
                                startIcon={
                                    controlBusy ? <CircularProgress size={14} /> : undefined
                                }
                                onClick={() => control("recover")}
                            >
                                Recuperar
                            </Button>
                        ) : undefined
                    }
                >
                    Operação pendente{" "}
                    {data.pending.application
                        ? "na " + data.pending.application
                        : "neste almoxarifado"}
                    . Recupere antes de registrar novas movimentações.
                </Alert>
            )}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                    select
                    size="small"
                    label="Almoxarifado"
                    value={warehouse}
                    disabled={busy || open || controlBusy || !!target}
                    onChange={(e) => {
                        setControlError("");
                        setWarehouse(e.target.value);
                        onViewState?.({ warehouse: e.target.value, search });
                    }}
                    sx={{ ...filterSx, minWidth: { xs: 0, sm: 220 } }}
                >
                    {warehouses.map((w) => (
                        <MenuItem
                            key={w.id}
                            value={w.id}
                            sx={{ fontSize: 12, minHeight: 32 }}
                        >
                            {w.name}
                            {w.is_default ? " (padrão)" : ""}
                            {w.active ? "" : " (inativo)"}
                        </MenuItem>
                    ))}
                </TextField>
                <TextField
                    size="small"
                    label="Busca global"
                    placeholder="Produto, AP, projeto, observação..."
                    sx={{ ...filterSx, flex: { sm: 1 }, maxWidth: { sm: 460 } }}
                    value={search}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <SearchIcon sx={{ fontSize: 17 }} />
                            </InputAdornment>
                        ),
                        endAdornment: search ? (
                            <InputAdornment position="end">
                                <IconButton
                                    size="small"
                                    aria-label="Limpar busca"
                                    onClick={() => {
                                        setSearch("");
                                        onViewState?.({ warehouse, search: "" });
                                    }}
                                >
                                    <CloseIcon sx={{ fontSize: 16 }} />
                                </IconButton>
                            </InputAdornment>
                        ) : undefined
                    }}
                    onChange={(e) => {
                        setSearch(e.target.value);
                        onViewState?.({ warehouse, search: e.target.value });
                    }}
                />
                <Box flex={1} />
                <Button
                    size="small"
                    sx={{
                        ...compactButtonSx,
                        alignSelf: { xs: "stretch", sm: "center" }
                    }}
                    variant="outlined"
                    onClick={() => setRefresh((n) => n + 1)}
                    disabled={loading || !warehouse || open || !!target || controlBusy}
                >
                    Atualizar
                </Button>
                <Button
                    size="small"
                    sx={{
                        ...compactButtonSx,
                        alignSelf: { xs: "stretch", sm: "center" }
                    }}
                    variant="contained"
                    startIcon={<AddIcon />}
                    disabled={
                        loading ||
                        !data?.warehouse?.active ||
                        open ||
                        !!data?.pending ||
                        controlBusy ||
                        !!target
                    }
                    onClick={begin}
                >
                    Nova movimentação
                </Button>
            </Stack>
            {data?.warehouse?.farm && (
                <Paper elevation={0} sx={{ ...panelSx, px: 1.5, py: 1 }}>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                        <WarehouseIcon sx={{ color: "#36594a", flexShrink: 0 }} />
                        <Box flex={1} minWidth={0}>
                            <Typography fontWeight={700} fontSize={14}>
                                {data.warehouse.farm} · {data.warehouse.name}
                            </Typography>
                            {data.warehouse.filial && data.warehouse.armazem && (
                                <Typography variant="caption" color="text.secondary">
                                    {"Filial " +
                                        data.warehouse.filial +
                                        " / Armazém " +
                                        data.warehouse.armazem}
                                </Typography>
                            )}
                        </Box>
                        <Stack
                            direction="row"
                            alignItems="center"
                            justifyContent="flex-end"
                            flexWrap="wrap"
                            gap={0.75}
                            sx={{ minWidth: 0, maxWidth: { xs: "55%", sm: "65%" } }}
                        >
                            <Chip
                                size="small"
                                variant="outlined"
                                label={data.warehouse.shared ? "Compartilhado" : "Exclusivo"}
                            />
                            {(data.warehouse.projects || []).map((p) => (
                                <Chip
                                    key={p.id}
                                    size="small"
                                    label={p.name}
                                    sx={{ maxWidth: "100%" }}
                                />
                            ))}
                        </Stack>
                    </Stack>
                </Paper>
            )}
            <Box component="section" aria-label="Saldo físico" sx={{ minWidth: 0 }}>
                <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    spacing={1}
                    className="farm-stock-section-heading"
                    sx={sectionHeadingSx}
                >
                    <Box minWidth={0}>
                        <Typography component="h2" sx={sectionTitleSx}>
                            Saldo físico
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            {balances.length} {balances.length === 1 ? "produto" : "produtos"}
                        </Typography>
                    </Box>
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<FileDownloadIcon />}
                        disabled={loading || !balances.length}
                        onClick={exportBalances}
                        sx={{
                            ...compactButtonSx,
                            color: "#36594a",
                            borderColor: "#8eaf9a"
                        }}
                    >
                        Excel
                    </Button>
                </Stack>
                <Paper elevation={0} sx={tablePanelSx}>
                    <TableContainer
                        className="farm-card-table-wrap"
                        key={warehouse}
                        sx={stockTableScrollSx}
                    >
                        <ResponsiveFarmTable
                            className="farm-card-table farm-stock-balances"
                            stickyHeader
                            size="small"
                            sx={{ ...tableSx, minWidth: 420 }}
                        >
                            <TableHead>
                                <TableRow>
                                    <TableCell>Produto</TableCell>
                                    <TableCell>Categoria</TableCell>
                                    <TableCell align="right">Saldo físico</TableCell>
                                    <TableCell align="center" sx={{width:90}}>Transferir</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody aria-busy={loading}>
                                {loading
                                    ? stockSkeletonRows(4)
                                    : balances.map((b) => (
                                        <TableRow key={b.product_id}>
                                            <TableCell>{b.product}</TableCell>
                                            <TableCell>
                                                <InputCategory name={b.category} />
                                            </TableCell>
                                            <TableCell align="right">
                                                <Typography
                                                    component="span"
                                                    fontSize={13}
                                                    fontWeight={Number(b.quantity) < 0 ? 750 : 600}
                                                    color={
                                                        Number(b.quantity) < 0 ? "#b83232" : "#24384d"
                                                    }
                                                >
                                                    {fmt(b.quantity)} {formatUnit(b.unit)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="center">
                                                <Tooltip title={Number(b.quantity)>0?"Transferir para outro almoxarifado":"Sem saldo disponível"}>
                                                    <span><IconButton size="small" color="primary" aria-label={"Transferir "+b.product} disabled={Number(b.quantity)<=0||!!data?.pending||!data?.warehouse?.active||busy} onClick={()=>setTransferProduct(b)}><SwapHorizIcon fontSize="small"/></IconButton></span>
                                                </Tooltip>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                            </TableBody>
                        </ResponsiveFarmTable>
                    </TableContainer>
                    {!loading && !balances.length && (
                        <Typography
                            sx={{ px: 2, py: 2.5, textAlign: "center" }}
                            variant="body2"
                            color="text.secondary"
                        >
                            {search.trim()
                                ? "Nenhum saldo encontrado para a busca."
                                : "Nenhum saldo cadastrado."}
                        </Typography>
                    )}
                </Paper>
            </Box>
            <Box
                component="section"
                aria-label="Extrato de movimentações"
                sx={{ minWidth: 0 }}
            >
                <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    spacing={1}
                    className="farm-stock-section-heading"
                    sx={sectionHeadingSx}
                >
                    <Box minWidth={0}>
                        <Typography component="h2" sx={sectionTitleSx}>
                            Extrato de movimentações
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            Últimas 200 movimentações · {history.length}{" "}
                            {history.length === 1 ? "resultado" : "resultados"}
                        </Typography>
                    </Box>
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<FileDownloadIcon />}
                        disabled={loading || !history.length}
                        onClick={exportHistory}
                        sx={{
                            ...compactButtonSx,
                            color: "#36594a",
                            borderColor: "#8eaf9a"
                        }}
                    >
                        Excel
                    </Button>
                </Stack>
                <StockMovementFilter
                    value={direction}
                    onChange={setDirection}
                    start={start}
                    end={end}
                    onStartChange={setStart}
                    onEndChange={setEnd}
                    onClear={() => {
                        setStart("");
                        setEnd("");
                    }}
                />
                {invalidPeriod && (
                    <Alert severity="warning" sx={{ mb: 1 }}>
                        A data inicial deve ser anterior ou igual à final.
                    </Alert>
                )}
                <Paper elevation={0} sx={tablePanelSx}>
                    {data?.application_history_error && (
                        <Alert severity="warning">
                            Não foi possível consultar as movimentações das APs. Atualize para
                            tentar novamente.
                        </Alert>
                    )}
                    <TableContainer
                        className="farm-card-table-wrap"
                        key={warehouse}
                        sx={stockTableScrollSx}
                    >
                        <ResponsiveFarmTable
                            className="farm-card-table farm-stock-history"
                            stickyHeader
                            size="small"
                            sx={{ ...tableSx, minWidth: 720 }}
                        >
                            <TableHead>
                                <TableRow>
                                    <TableCell>Data</TableCell>
                                    <TableCell>Produto</TableCell>
                                    <TableCell>Categoria</TableCell>
                                    <TableCell>Tipo</TableCell>
                                    <TableCell>Projeto</TableCell>
                                    <TableCell>AP</TableCell>
                                    <TableCell align="right">Quantidade</TableCell>
                                    <TableCell>Observação</TableCell>
                                    <TableCell align="right">Ação</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody aria-busy={loading}>
                                {loading
                                    ? stockSkeletonRows(9)
                                    : history.map((m) => (
                                        <TableRow key={m.id}>
                                            <TableCell>
                                                {m.movement_date ? (
                                                    <Tooltip
                                                        title={
                                                            "Registrado em " +
                                                            new Date(m.created_at).toLocaleString("pt-BR", {
                                                                timeZone: "America/Sao_Paulo"
                                                            })
                                                        }
                                                    >
                                                        <span>{movementDateLabel(m)}</span>
                                                    </Tooltip>
                                                ) : (
                                                    movementDateLabel(m)
                                                )}
                                            </TableCell>
                                            <TableCell>{m.product}</TableCell>
                                            <TableCell>
                                                <InputCategory name={m.category} />
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    size="small"
                                                    label={historyTypes[m.kind] || m.kind}
                                                    color={
                                                        [
                                                            "exit",
                                                            "adjustment_out",
                                                            "ap_exit",
                                                            "ap_reverse_out",
                                                            "manual_reverse_out", "transfer_out"
                                                        ].includes(m.kind)
                                                            ? "error"
                                                            : m.kind === "opening"
                                                                ? "primary"
                                                                : "success"
                                                    }
                                                    variant="outlined"
                                                />
                                                {m.reversed && (
                                                    <Chip
                                                        size="small"
                                                        label="Estornado"
                                                        variant="outlined"
                                                        sx={{ ml: 0.75 }}
                                                    />
                                                )}
                                                {m.affects_stock === false && (
                                                    <Tooltip
                                                        title={
                                                            m.stock_status === "historical"
                                                                ? "Movimentação registrada antes da ativação do controle físico"
                                                                : "Ainda não contabilizada no estoque físico"
                                                        }
                                                    >
                                                        <Chip
                                                            size="small"
                                                            label={
                                                                m.stock_status === "historical"
                                                                    ? "Anterior ao controle"
                                                                    : "Pendente"
                                                            }
                                                            color={
                                                                m.stock_status === "historical"
                                                                    ? "default"
                                                                    : "warning"
                                                            }
                                                            variant="outlined"
                                                            sx={{ ml: 0.75 }}
                                                        />
                                                    </Tooltip>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {m.restricted_project
                                                    ? "Projeto restrito"
                                                    : m.project || "—"}
                                            </TableCell>
                                            <TableCell>{m.application || "—"}</TableCell>
                                            <TableCell align="right">
                                                {fmt(m.quantity)} {formatUnit(m.unit)}
                                            </TableCell>
                                            <TableCell>{m.note || "—"}</TableCell>
                                            <TableCell align="right">
                                                {m.can_edit && (
                                                    <Tooltip title="Editar lançamento manual">
                                                        <span>
                                                            <IconButton
                                                                size="small"
                                                                color="primary"
                                                                disabled={
                                                                    !!data?.pending ||
                                                                    reverseBusy ||
                                                                    controlBusy ||
                                                                    open ||
                                                                    !!target
                                                                }
                                                                aria-label="Editar lançamento manual"
                                                                onClick={() => beginEdit(m)}
                                                            >
                                                                <EditOutlinedIcon fontSize="small" />
                                                            </IconButton>
                                                        </span>
                                                    </Tooltip>
                                                )}
                                                {m.can_delete && (
                                                    <Tooltip title="Excluir lançamento manual">
                                                        <span>
                                                            <IconButton
                                                                size="small"
                                                                color="error"
                                                                disabled={
                                                                    !!data?.pending ||
                                                                    reverseBusy ||
                                                                    controlBusy ||
                                                                    open ||
                                                                    !!target
                                                                }
                                                                aria-label="Excluir lançamento manual"
                                                                onClick={() => {
                                                                    reverseOp.current = crypto.randomUUID();
                                                                    setReverseError("");
                                                                    setTarget(m);
                                                                }}
                                                            >
                                                                <DeleteOutlineIcon fontSize="small" />
                                                            </IconButton>
                                                        </span>
                                                    </Tooltip>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                            </TableBody>
                        </ResponsiveFarmTable>
                    </TableContainer>
                    {!loading && !history.length && (
                        <Typography
                            sx={{ px: 2, py: 2.5, textAlign: "center" }}
                            variant="body2"
                            color="text.secondary"
                        >
                            {search.trim() || direction !== "all" || start || end
                                ? "Nenhuma movimentação encontrada para os filtros."
                                : "Nenhuma movimentação registrada."}
                        </Typography>
                    )}
                </Paper>
            </Box>
            <Dialog
                className="farm-mobile-dialog"
                open={!!target}
                fullWidth
                maxWidth="xs"
                onClose={() => {
                    if (!reverseLock.current) setTarget(null);
                }}
                disableEscapeKeyDown={reverseBusy}
            >
                <DialogTitle>Excluir lançamento</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">
                        Excluir {historyTypes[target?.kind]?.toLowerCase()} de{" "}
                        {fmt(target?.quantity || 0)} {formatUnit(target?.unit)} de{" "}
                        {target?.product}? O saldo físico será corrigido e o lançamento
                        original ficará no extrato como estornado.
                    </Typography>
                    {reverseError && (
                        <Alert severity="error" sx={{ mt: 1.5 }}>
                            {reverseError}
                        </Alert>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button
                        size="small"
                        sx={compactButtonSx}
                        disabled={reverseBusy}
                        onClick={() => setTarget(null)}
                    >
                        Cancelar
                    </Button>
                    <Button
                        size="small"
                        sx={compactButtonSx}
                        variant="contained"
                        color="error"
                        disabled={reverseBusy}
                        onClick={reverse}
                        startIcon={
                            reverseBusy ? (
                                <CircularProgress size={16} color="inherit" />
                            ) : undefined
                        }
                    >
                        {reverseBusy ? "Excluindo…" : "Excluir"}
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                className="farm-mobile-dialog farm-full-dialog"
                open={open}
                fullWidth
                maxWidth="md"
                onClose={close}
                disableEscapeKeyDown={busy}
                PaperProps={{
                    sx: {
                        borderRadius: "6px",
                        m: { xs: 1, sm: 3 },
                        width: { xs: "calc(100% - 16px)", sm: "100%" }
                    }
                }}
            >
                <DialogTitle
                    sx={{ bgcolor: "#142c48", color: "#fff", px: 2.5, py: 1.5 }}
                >
                    <Stack direction="row" alignItems="center" spacing={1.3}>
                        <WarehouseIcon />
                        <Box flex={1}>
                            <Typography fontSize={19} fontWeight={750}>
                                {editing
                                    ? "Editar movimentação de estoque"
                                    : "Nova movimentação de estoque"}
                            </Typography>
                            <Typography variant="caption" sx={{ color: "#c3d3e4" }}>
                                {warehouses.find((w) => w.id === warehouse)?.name ||
                                    "Almoxarifado"}
                            </Typography>
                        </Box>
                        <IconButton
                            aria-label="Fechar"
                            onClick={close}
                            disabled={busy}
                            sx={{ color: "#fff" }}
                        >
                            <CloseIcon />
                        </IconButton>
                    </Stack>
                </DialogTitle>
                <DialogContent
                    dividers
                    sx={{ p: { xs: 1.5, sm: 2.5 }, bgcolor: "#f3f6fa" }}
                >
                    <Stack spacing={2}>
                        {modalError && (
                            <Alert
                                severity="error"
                                action={
                                    !catalog.length && !catalogLoading ? (
                                        <Button
                                            color="inherit"
                                            size="small"
                                            sx={compactButtonSx}
                                            onClick={loadCatalog}
                                        >
                                            Tentar novamente
                                        </Button>
                                    ) : undefined
                                }
                            >
                                {modalError}
                            </Alert>
                        )}
                        <Paper elevation={0} sx={{ ...panelSx, p: 2 }}>
                            <Typography fontWeight={700} fontSize={14} mb={1.25}>
                                Tipo de movimentação
                            </Typography>
                            <Box
                                role="group"
                                aria-label="Tipo de movimentação"
                                sx={{
                                    display: "grid",
                                    gridTemplateColumns: {
                                        xs: "repeat(2,minmax(0,1fr))",
                                        sm: "repeat(5,minmax(116px,1fr))"
                                    },
                                    overflowX: "auto",
                                    gap: 0.75,
                                    pb: 0.5
                                }}
                            >
                                {Object.entries(operationStyles).map(([value, s]) => {
                                    const Icon = s.icon,
                                        active = kind === value;
                                    return (
                                        <Tooltip key={value} title={s.description}>
                                            <span>
                                                <Button
                                                    fullWidth
                                                    type="button"
                                                    variant="outlined"
                                                    disabled={busy}
                                                    aria-pressed={active}
                                                    onClick={() => {
                                                        if (!active) change(setKind)(value);
                                                    }}
                                                    startIcon={<Icon sx={{ fontSize: 16 }} />}
                                                    sx={{
                                                        justifyContent: "center",
                                                        textAlign: "center",
                                                        alignItems: "center",
                                                        minHeight: 30,
                                                        px: 0.75,
                                                        py: 0.35,
                                                        whiteSpace: "nowrap",
                                                        fontSize: 12,
                                                        "& .MuiButton-startIcon": { mr: 0.5, ml: 0 },
                                                        color: s.color,
                                                        borderColor: active ? s.color : s.color + "80",
                                                        bgcolor: active ? s.tint : "#fff",
                                                        boxShadow: active
                                                            ? "inset 0 0 0 1px " + s.color
                                                            : "none",
                                                        "&:hover": {
                                                            borderColor: s.color,
                                                            bgcolor: s.tint
                                                        },
                                                        "&.Mui-disabled": {
                                                            borderColor: "#dce4ed",
                                                            color: "#94a3b8"
                                                        }
                                                    }}
                                                >
                                                    {types[value]}
                                                </Button>
                                            </span>
                                        </Tooltip>
                                    );
                                })}
                            </Box>
                        </Paper>
                        <Paper elevation={0} sx={{ ...panelSx, p: 2 }}>
                            <Typography fontWeight={700} fontSize={14} mb={1.25}>
                                Data da movimentação
                            </Typography>
                            <LocalizationProvider
                                dateAdapter={AdapterDayjs}
                                adapterLocale="pt-br"
                            >
                                <DatePicker
                                    label="Data efetiva"
                                    inputFormat="DD/MM/YYYY"
                                    value={movementDate}
                                    maxDate={today()}
                                    disabled={busy}
                                    onChange={change(setMovementDate)}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            required
                                            fullWidth
                                            size="small"
                                            sx={{ ...compactInputSx, maxWidth: { sm: 250 } }}
                                            helperText="Dia em que o insumo efetivamente entrou ou saiu."
                                        />
                                    )}
                                />
                            </LocalizationProvider>
                        </Paper>
                        {editing && (
                            <Alert severity="info">
                                O lançamento original será estornado e substituído pelo
                                corrigido, preservando o histórico.{" "}
                                {editing.product_id !== selected?.id
                                    ? "O saldo do produto original também será corrigido."
                                    : ""}
                            </Alert>
                        )}
                        <Paper elevation={0} sx={{ ...panelSx, p: 2 }}>
                            <Typography fontWeight={700} fontSize={14} mb={1.5}>
                                Produto e quantidade
                            </Typography>
                            <Box
                                sx={{
                                    display: "grid",
                                    gridTemplateColumns: {
                                        xs: "1fr",
                                        sm: "minmax(0,2fr) minmax(140px,1fr)"
                                    },
                                    gap: 1.5
                                }}
                            >
                                <Autocomplete
                                    options={catalog}
                                    value={selected}
                                    loading={catalogLoading}
                                    loadingText="Consultando defensivos…"
                                    noOptionsText="Nenhum defensivo encontrado"
                                    getOptionLabel={(p) => p.name}
                                    isOptionEqualToValue={(a, b) => a.id === b.id}
                                    disabled={busy}
                                    onChange={(_, v) => change(setSelected)(v)}
                                    renderOption={(props, p) => (
                                        <Box component="li" {...props} key={p.id}>
                                            <Stack
                                                direction="row"
                                                alignItems="center"
                                                spacing={1}
                                                width="100%"
                                            >
                                                <Typography fontSize={13} flex={1}>
                                                    {p.name}
                                                </Typography>
                                                <InputCategory name={p.category} />
                                                <Typography variant="caption" color="text.secondary">
                                                    {formatUnit(p.unit)}
                                                </Typography>
                                            </Stack>
                                        </Box>
                                    )}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            size="small"
                                            sx={{
                                                ...compactInputSx,
                                                "& .MuiOutlinedInput-root.MuiAutocomplete-inputRoot": {
                                                    fontSize: 12,
                                                    minHeight: 32,
                                                    py: 0.25
                                                },
                                                "& .MuiAutocomplete-inputRoot .MuiAutocomplete-input": {
                                                    py: 0.25
                                                }
                                            }}
                                            label="Buscar defensivo"
                                            placeholder="Digite o nome do produto"
                                            InputProps={{
                                                ...params.InputProps,
                                                endAdornment: (
                                                    <>
                                                        {catalogLoading && <CircularProgress size={16} />}
                                                        {params.InputProps.endAdornment}
                                                    </>
                                                )
                                            }}
                                        />
                                    )}
                                />
                                <TextField
                                    size="small"
                                    sx={compactInputSx}
                                    label="Quantidade"
                                    value={amount}
                                    disabled={busy}
                                    error={!!amount && !amountValid}
                                    inputProps={{ inputMode: "decimal" }}
                                    InputProps={{
                                        endAdornment: unit ? (
                                            <InputAdornment position="end">{unit}</InputAdornment>
                                        ) : undefined
                                    }}
                                    onChange={(e) =>
                                        change(setAmount)(e.target.value.replace(/\./g, ","))
                                    }
                                />
                            </Box>
                            {selected && (
                                <Stack
                                    direction="row"
                                    alignItems="center"
                                    spacing={1}
                                    sx={{ mt: 1.5 }}
                                >
                                    <InputCategory name={selected.category} />
                                    <Typography variant="caption" color="text.secondary">
                                        Unidade: {unit}
                                    </Typography>
                                </Stack>
                            )}
                            {selected && (
                                <Box
                                    sx={{
                                        mt: 1.5,
                                        p: 1.5,
                                        bgcolor: "#f7f9fc",
                                        border: "1px solid #dce4ed",
                                        borderRadius: "4px",
                                        display: "grid",
                                        gridTemplateColumns: "repeat(3,minmax(0,1fr))",
                                        gap: 1
                                    }}
                                >
                                    {[
                                        ["Saldo atual", fmt(current)],
                                        [
                                            editing && sameProduct
                                                ? "Correção líquida"
                                                : "Movimentação",
                                            amountValid
                                                ? fmt(
                                                    (outgoing(kind) ? -numeric : numeric) -
                                                    (sameProduct ? originalEffect : 0)
                                                )
                                                : "—"
                                        ],
                                        ["Saldo após", amountValid ? fmt(projected) : "—"]
                                    ].map(([label, value], i) => (
                                        <Box key={label}>
                                            <Typography variant="caption" color="text.secondary">
                                                {label}
                                            </Typography>
                                            <Typography
                                                fontWeight={750}
                                                fontSize={17}
                                                color={
                                                    i === 2 && negativeBalance
                                                        ? "#b83232"
                                                        : i === 1
                                                            ? style.color
                                                            : "#24384d"
                                                }
                                                sx={{ overflowWrap: "anywhere" }}
                                            >
                                                {value}
                                                {value !== "—" ? " " + unit : ""}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Box>
                            )}
                            {invalidOpening && (
                                <Alert severity="warning" sx={{ mt: 1.5 }}>
                                    Este produto já tem saldo cadastrado. Utilize entrada ou
                                    ajuste.
                                </Alert>
                            )}
                            {negativeBalance && (
                                <Alert severity="warning" sx={{ mt: 1.5 }}>
                                    O saldo ficará negativo. Registre a entrada pendente
                                    posteriormente para regularizá-lo.
                                </Alert>
                            )}
                            {existing && selected && existing.unit !== selected.unit && (
                                <Alert severity="error" sx={{ mt: 1.5 }}>
                                    A unidade do cadastro diverge da unidade do saldo.
                                </Alert>
                            )}
                        </Paper>
                        <Paper elevation={0} sx={{ ...panelSx, p: 2 }}>
                            <Typography fontWeight={700} fontSize={14} mb={1.25}>
                                Observação (opcional)
                            </Typography>
                            <TextField
                                fullWidth
                                size="small"
                                sx={{
                                    ...compactInputSx,
                                    "& .MuiOutlinedInput-inputMultiline": { py: 0 }
                                }}
                                label="Observação"
                                placeholder="Ex.: inventário inicial, recebimento ou correção de estoque"
                                multiline
                                minRows={2}
                                value={note}
                                disabled={busy}
                                inputProps={{ maxLength: 2000 }}
                                onChange={(e) => change(setNote)(e.target.value)}
                            />
                        </Paper>
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 2.5, py: 1.5 }}>
                    <Button
                        size="small"
                        sx={compactButtonSx}
                        type="button"
                        disabled={busy}
                        onClick={close}
                    >
                        Cancelar
                    </Button>
                    <Button
                        size="small"
                        type="button"
                        variant="contained"
                        disabled={busy || !valid}
                        startIcon={
                            busy ? <CircularProgress size={16} color="inherit" /> : undefined
                        }
                        onClick={save}
                        sx={{
                            ...compactButtonSx,
                            bgcolor: style.color,
                            "&:hover": { bgcolor: style.color, filter: "brightness(.9)" }
                        }}
                    >
                        {busy
                            ? editing
                                ? "Salvando…"
                                : "Registrando…"
                            : editing
                                ? "Salvar alterações"
                                : "Confirmar " + types[kind].toLowerCase()}
                    </Button>
                </DialogActions>
            </Dialog>
            {transferProduct&&<TransferDialog product={transferProduct} source={data?.warehouse} base={base} onClose={()=>setTransferProduct(null)} onSaved={result=>{staleWarehouseStock(result.source_id);staleWarehouseStock(result.destination_id);setTransferProduct(null);setRefresh(n=>n+1)}}/>}
        </Stack>
    );
}
