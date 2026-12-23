import { useEffect, useMemo, useState } from "react";
import {
    Alert,
    Autocomplete,
    Box,
    Button,
    Chip,
    Checkbox,
    FormControlLabel,
    LinearProgress,
    MenuItem,
    Paper,
    Stack,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TablePagination,
    TextField,
    Typography
} from "@mui/material";
import FileDownloadIcon from "@mui/icons-material/FileDownloadOutlined";
import InputCategory from "./InputCategory";
import ResponsiveFarmTable from "./ResponsiveFarmTable";
import StockMovementFilter from "./StockMovementFilter";
import {
    filterStockMovements,
    uniqueStockMovements,
    loadStockMovementPages
} from "./stockMovementDirection";
import {
    tableSx,
    tablePanelSx,
    stockTableScrollSx,
    compactButtonSx,
    sectionHeadingSx,
    sectionTitleSx
} from "./stockTableStyles";
import { formatUnit } from "./units";
import { farmRequest } from "../../services/farmApplicacoesApi";
import { overviewParams, selectedOptions } from "./stockOverviewUtils";
const fmt = (n) =>
    Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 6 });
const dateLabel = (d) => (d ? d.split("-").reverse().join("/") : "—");
const labels = {
    opening: "Saldo inicial",
    entry: "Entrada",
    exit: "Saída",
    adjustment_in: "Ajuste positivo",
    adjustment_out: "Ajuste negativo",
    transfer_in: "Entrada · transferência",
    transfer_out: "Saída · transferência",
    ap_exit: "Retirada AP",
    ap_return: "Devolução AP",
    ap_reverse_in: "Estorno retirada AP",
    ap_reverse_out: "Estorno devolução AP",
    manual_reverse_in: "Estorno de saída",
    manual_reverse_out: "Estorno de entrada"
};
const errorText = (e) =>
    typeof e?.response?.data?.detail === "string"
        ? e.response.data.detail
        : "Não foi possível consultar o estoque consolidado.";
export default function ConsolidatedStockPanel() {
    const [farmIds, setFarmIds] = useState(null),
        [warehouseIds, setWarehouseIds] = useState(null),
        [q, setQ] = useState(""),
        [query, setQuery] = useState(""),
        [category, setCategory] = useState(""),
        [start, setStart] = useState(""),
        [end, setEnd] = useState(""),
        [page, setPage] = useState(1),
        [data, setData] = useState(null),
        [loading, setLoading] = useState(true),
        [error, setError] = useState(""),
        [exportError, setExportError] = useState(""),
        [exporting, setExporting] = useState(false),
        [detail, setDetail] = useState(false),
        [refresh, setRefresh] = useState(0);
    const [direction, setDirection] = useState("all");
    const filtered = direction !== "all",
        serverPage = filtered ? 1 : page;
    const invalid = !!start && !!end && start > end;
    const params = useMemo(
        () =>
            overviewParams({
                farmIds,
                warehouseIds,
                q: query,
                category,
                start,
                end,
                page: serverPage
            }),
        [farmIds, warehouseIds, query, category, start, end, serverPage]
    );
    const responseKey = params + "|" + filtered + "|" + refresh;
    useEffect(() => {
        const timer = setTimeout(() => {
            setQuery(q);
            setPage(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [q]);
    useEffect(() => {
        if (invalid) return;
        let live = true;
        setLoading(true);
        setError("");
        const read = async () => {
            const value = await farmRequest("stock/consolidated/?" + params);
            if (!live) return;
            if (filtered) {
                if (value.movement_count > 10000) {
                    setData({
                        ...value,
                        responseKey,
                        allMovements: [],
                        filterError:
                            "Mais de 10.000 movimentações. Selecione um período menor para filtrar."
                    });
                    return;
                }
                const rows = await loadStockMovementPages(
                    value,
                    (p) => {
                        const next = new URLSearchParams(params);
                        next.set("page", String(p));
                        return farmRequest("stock/consolidated/?" + next.toString());
                    },
                    () => live
                );
                if (live) setData({ ...value, responseKey, allMovements: rows });
            } else setData({ ...value, responseKey });
        };
        read()
            .catch((e) => {
                if (live) {
                    setError(errorText(e));
                    if ([401, 403].includes(e?.response?.status)) setData(null);
                }
            })
            .finally(() => {
                if (live) setLoading(false);
            });
        return () => {
            live = false;
        };
    }, [params, invalid, refresh, filtered, responseKey]);
    const farms = data?.farms || [],
        warehouses = data?.warehouses || [],
        chosenFarms = selectedOptions(farms, farmIds),
        eligible = warehouses.filter((w) =>
            chosenFarms.some((f) => f.id === w.farm_id)
        ),
        chosenWarehouses = selectedOptions(eligible, warehouseIds);
    const byWarehouse = new Map(warehouses.map((w) => [w.id, w]));
    const name = (id) => byWarehouse.get(id)?.name || "—",
        farm = (id) => byWarehouse.get(id)?.farm || "—";
    const balances = data?.balances || [];
    const filteredRows = useMemo(
        () => filterStockMovements(data?.allMovements || [], direction),
        [data, direction]
    );
    const pageSize = data?.page_size || 100,
        historyCount = filtered ? filteredRows.length : data?.movement_count || 0;
    const historyPage = filtered
        ? Math.min(page, Math.max(1, Math.ceil(historyCount / pageSize)))
        : data?.page || 1;
    const movements = filtered
        ? filteredRows.slice((historyPage - 1) * pageSize, historyPage * pageSize)
        : (data?.movements || []).filter((m) => !m.restricted_project);
    const ready =
        !!data &&
        data.responseKey === responseKey &&
        !loading &&
        !error &&
        !invalid &&
        q === query;
    const sheet = (XLSX, book, rows, label) => {
        const s = XLSX.utils.json_to_sheet(rows);
        if (s["!ref"]) s["!autofilter"] = { ref: s["!ref"] };
        XLSX.utils.book_append_sheet(book, s, label);
    };
    async function exportFile(history) {
        setExporting(true);
        setExportError("");
        try {
            const XLSX = await import("xlsx"),
                book = XLSX.utils.book_new();
            if (history) {
                if (data.movement_count > 10000)
                    throw new Error(
                        "Mais de 10.000 movimentações. Selecione um período menor para exportar."
                    );
                const all = [];
                if (!filtered) {
                    for (
                        let p = 1;
                        p <= Math.ceil(data.movement_count / data.page_size);
                        p++
                    ) {
                        const d = await farmRequest(
                            "stock/consolidated/?" +
                            overviewParams({
                                farmIds,
                                warehouseIds,
                                q: query,
                                category,
                                start,
                                end,
                                page: p
                            })
                        );
                        all.push(...d.movements.filter((m) => !m.restricted_project));
                    }
                }
                const unique = filtered ? filteredRows : uniqueStockMovements(all);
                sheet(
                    XLSX,
                    book,
                    unique.map((m) => ({
                        Data: dateLabel(m.effective_date),
                        Fazenda: farm(m.warehouse_id),
                        Almoxarifado: name(m.warehouse_id),
                        Produto: m.product,
                        Categoria: m.category,
                        Tipo: labels[m.kind] || m.kind,
                        Quantidade: Number(m.quantity),
                        Unidade: formatUnit(m.unit),
                        Projeto: m.restricted_project
                            ? "Projeto restrito"
                            : m.project || "",
                        AP: m.application || "",
                        Status: m.reversed ? "Estornado" : m.reverses_id ? "Estorno" : "",
                        Observação: m.note || ""
                    })),
                    "Extrato"
                );
            } else {
                sheet(
                    XLSX,
                    book,
                    balances.map((b) => ({
                        Produto: b.product,
                        Categoria: b.category,
                        Saldo: Number(b.quantity),
                        Unidade: formatUnit(b.unit)
                    })),
                    "Consolidado"
                );
                sheet(
                    XLSX,
                    book,
                    balances.flatMap((b) =>
                        b.locations.map((l) => ({
                            Fazenda: farm(l.warehouse_id),
                            Almoxarifado: name(l.warehouse_id),
                            Produto: b.product,
                            Categoria: b.category,
                            Saldo: Number(l.quantity),
                            Unidade: formatUnit(b.unit)
                        }))
                    ),
                    "Por almoxarifado"
                );
            }
            XLSX.writeFile(
                book,
                (history ? "Extrato" : "Saldo") +
                "_Consolidado_" +
                new Date().toISOString().slice(0, 10) +
                ".xlsx"
            );
        } catch (e) {
            setExportError(e.message || "Erro ao gerar Excel.");
        } finally {
            setExporting(false);
        }
    }
    const multi = (label, options, value, change, getLabel) => (
        <Autocomplete
            multiple
            disableCloseOnSelect
            limitTags={2}
            size="small"
            options={options}
            value={value}
            onChange={(_, v) => change(v.map((o) => o.id))}
            getOptionLabel={getLabel}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderOption={(props, option, { selected }) => (
                <li {...props} key={option.id}>
                    <Checkbox size="small" checked={selected} />
                    {getLabel(option)}
                </li>
            )}
            renderInput={(params) => <TextField {...params} label={label} />}
            sx={{ flex: 1, minWidth: 0 }}
        />
    );
    return (
        <Stack
            className="farm-stock-panel"
            spacing={2}
            sx={{ p: { xs: 0, md: 0 }, minWidth: 0 }}
        >
            <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                    <Typography fontSize={22} fontWeight={750}>
                        Estoque consolidado
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Saldo físico atual dos almoxarifados autorizados selecionados.
                    </Typography>
                </Box>
                <Button
                    size="small"
                    variant="outlined"
                    disabled={loading}
                    onClick={() => setRefresh((v) => v + 1)}
                >
                    Atualizar
                </Button>
            </Stack>
            <Paper sx={{ p: 2 }}>
                <Stack spacing={1.5}>
                    <Stack direction={{ xs: "column", md: "row" }} spacing={1}>
                        {multi(
                            "Fazendas",
                            farms,
                            chosenFarms,
                            (ids) => {
                                setFarmIds(ids);
                                setWarehouseIds(null);
                                setPage(1);
                            },
                            (f) => f.name
                        )}
                        {multi(
                            "Almoxarifados",
                            eligible,
                            chosenWarehouses,
                            (ids) => {
                                setWarehouseIds(ids);
                                setPage(1);
                            },
                            (w) => w.farm + " · " + w.name + (w.active ? "" : " (inativo)")
                        )}
                    </Stack>
                    <Stack direction="row" spacing={1}>
                        <Button
                            size="small"
                            variant="outlined"
                            color="success"
                            onClick={() => {
                                setFarmIds(null);
                                setWarehouseIds(null);
                                setPage(1);
                            }}
                        >
                            Selecionar todos
                        </Button>
                        <Button
                            size="small"
                            variant="outlined"
                            color="warning"
                            onClick={() => {
                                setFarmIds([]);
                                setWarehouseIds(null);
                                setPage(1);
                            }}
                        >
                            Limpar seleção
                        </Button>
                    </Stack>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                        <TextField
                            size="small"
                            label="Buscar produto"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            sx={{ flex: 1 }}
                        />
                        <TextField
                            size="small"
                            select
                            label="Categoria"
                            value={category}
                            onChange={(e) => {
                                setCategory(e.target.value);
                                setPage(1);
                            }}
                            sx={{ minWidth: 200 }}
                        >
                            <MenuItem value="">Todas</MenuItem>
                            {(data?.categories || []).map((c) => (
                                <MenuItem key={c.id} value={c.id}>
                                    {c.name}
                                </MenuItem>
                            ))}
                        </TextField>
                    </Stack>
                </Stack>
            </Paper>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                {[
                    ["Fazendas", chosenFarms.length],
                    ["Almoxarifados", chosenWarehouses.length],
                    ["Produtos / unidades", ready ? balances.length : "—"],
                    [
                        "Saldos negativos por local",
                        ready
                            ? balances.reduce(
                                (n, b) =>
                                    n +
                                    b.locations.filter((l) => Number(l.quantity) < 0).length,
                                0
                            )
                            : "—"
                    ]
                ].map(([label, value]) => (
                    <Paper key={label} sx={{ p: 1.5, flex: 1 }}>
                        <Typography variant="caption" color="text.secondary">
                            {label}
                        </Typography>
                        <Typography fontSize={24} fontWeight={750}>
                            {value}
                        </Typography>
                    </Paper>
                ))}
            </Stack>
            {invalid && (
                <Alert severity="warning">
                    A data inicial deve ser anterior ou igual à final.
                </Alert>
            )}
            {error && <Alert severity="error">{error}</Alert>}
            {exportError && (
                <Alert severity="error" onClose={() => setExportError("")}>
                    {exportError}
                </Alert>
            )}
            {(loading || q !== query || exporting) && <LinearProgress />}
            <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                flexWrap="wrap"
                className="farm-stock-section-heading"
                sx={sectionHeadingSx}
            >
                <Box>
                    <Typography component="h2" sx={sectionTitleSx}>
                        Saldo físico
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        {ready ? balances.length : 0} produtos / unidades
                    </Typography>
                </Box>
                <Stack direction="row" alignItems="center">
                    <FormControlLabel
                        control={
                            <Checkbox
                                size="small"
                                checked={detail}
                                onChange={(e) => setDetail(e.target.checked)}
                            />
                        }
                        label={
                            <Typography fontSize={12}>Detalhar por almoxarifado</Typography>
                        }
                    />
                    <Button
                        size="small"
                        variant="outlined"
                        sx={{
                            ...compactButtonSx,
                            color: "#36594a",
                            borderColor: "#8eaf9a"
                        }}
                        startIcon={<FileDownloadIcon />}
                        disabled={!ready || exporting || !balances.length}
                        onClick={() => exportFile(false)}
                    >
                        Excel
                    </Button>
                </Stack>
            </Stack>
            {ready && (
                <Paper elevation={0} sx={tablePanelSx}>
                    <TableContainer
                        className="farm-card-table-wrap"
                        sx={stockTableScrollSx}
                    >
                        <ResponsiveFarmTable
                            className="farm-card-table farm-stock-balances"
                            stickyHeader
                            size="small"
                            sx={{ ...tableSx, minWidth: 550 }}
                        >
                            <TableHead>
                                <TableRow>
                                    <TableCell>Produto</TableCell>
                                    <TableCell>Categoria</TableCell>
                                    <TableCell>Almoxarifados</TableCell>
                                    <TableCell align="right">Saldo físico</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {balances.map((b) => (
                                    <TableRow key={b.product_id + ":" + b.unit}>
                                        <TableCell>{b.product}</TableCell>
                                        <TableCell>
                                            <InputCategory name={b.category} />
                                        </TableCell>
                                        <TableCell>
                                            {detail
                                                ? b.locations.map((l) => (
                                                    <Typography
                                                        key={l.warehouse_id}
                                                        variant="caption"
                                                        display="block"
                                                        color={
                                                            Number(l.quantity) < 0
                                                                ? "error"
                                                                : "text.secondary"
                                                        }
                                                    >
                                                        {farm(l.warehouse_id)} · {name(l.warehouse_id)}:{" "}
                                                        {fmt(l.quantity)} {formatUnit(b.unit)}
                                                    </Typography>
                                                ))
                                                : b.locations.length}
                                        </TableCell>
                                        <TableCell align="right">
                                            <Typography
                                                component="span"
                                                fontSize={13}
                                                fontWeight={Number(b.quantity) < 0 ? 750 : 600}
                                                color={Number(b.quantity) < 0 ? "#b83232" : "#24384d"}
                                            >
                                                {fmt(b.quantity)} {formatUnit(b.unit)}
                                            </Typography>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </ResponsiveFarmTable>
                    </TableContainer>
                    {!balances.length && (
                        <Typography p={2} variant="body2" color="text.secondary">
                            Nenhum saldo na seleção.
                        </Typography>
                    )}
                </Paper>
            )}
            <Stack
                direction={{ xs: "column", sm: "row" }}
                alignItems={{ sm: "center" }}
                justifyContent="space-between"
                spacing={1}
                className="farm-stock-section-heading"
                sx={sectionHeadingSx}
            >
                <Box>
                    <Typography component="h2" sx={sectionTitleSx}>
                        Extrato de movimentações
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        Lançamentos físicos dos projetos autorizados e do almoxarifado ·
                        período não altera o saldo atual
                    </Typography>
                </Box>
                <Button
                    size="small"
                    variant="outlined"
                    sx={{ ...compactButtonSx, color: "#36594a", borderColor: "#8eaf9a" }}
                    startIcon={<FileDownloadIcon />}
                    disabled={
                        !ready ||
                        exporting ||
                        !historyCount ||
                        (filtered && !!data?.filterError)
                    }
                    onClick={() => exportFile(true)}
                >
                    Excel do extrato
                </Button>
            </Stack>
            <StockMovementFilter
                value={direction}
                onChange={(value) => {
                    setDirection(value);
                    setPage(1);
                }}
                start={start}
                end={end}
                onStartChange={(value) => {
                    setStart(value);
                    setPage(1);
                }}
                onEndChange={(value) => {
                    setEnd(value);
                    setPage(1);
                }}
                onClear={() => {
                    setStart("");
                    setEnd("");
                    setPage(1);
                }}
            />
            {ready && data.filterError && filtered && (
                <Alert severity="warning">{data.filterError}</Alert>
            )}
            {ready && !(filtered && data.filterError) && (
                <Paper elevation={0} sx={tablePanelSx}>
                    <TableContainer
                        className="farm-card-table-wrap"
                        sx={stockTableScrollSx}
                    >
                        <ResponsiveFarmTable
                            className="farm-card-table farm-stock-consolidated-history farm-stock-history"
                            stickyHeader
                            size="small"
                            sx={{ ...tableSx, minWidth: 1050 }}
                        >
                            <TableHead>
                                <TableRow>
                                    {[
                                        "Data",
                                        "Fazenda / Almoxarifado",
                                        "Produto",
                                        "Categoria",
                                        "Tipo",
                                        "Projeto / AP",
                                        "Quantidade",
                                        "Observação"
                                    ].map((h) => (
                                        <TableCell
                                            key={h}
                                            align={h === "Quantidade" ? "right" : "left"}
                                        >
                                            {h}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {movements.map((m) => (
                                    <TableRow key={m.id}>
                                        <TableCell>{dateLabel(m.effective_date)}</TableCell>
                                        <TableCell>
                                            {farm(m.warehouse_id)} · {name(m.warehouse_id)}
                                        </TableCell>
                                        <TableCell>{m.product}</TableCell>
                                        <TableCell>
                                            <InputCategory name={m.category} />
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                size="small"
                                                variant="outlined"
                                                color={
                                                    [
                                                        "exit",
                                                        "adjustment_out",
                                                        "ap_exit",
                                                        "ap_reverse_out",
                                                        "manual_reverse_out", "transfer_out"
                                                    ].includes(m.kind)
                                                        ? "error"
                                                        : "success"
                                                }
                                                label={labels[m.kind] || m.kind}
                                            />
                                            {m.reversed && <Chip size="small" label="Estornado" />}
                                        </TableCell>
                                        <TableCell>
                                            {m.restricted_project
                                                ? "Projeto restrito"
                                                : [m.project, m.application]
                                                    .filter(Boolean)
                                                    .join(" · ") || "—"}
                                        </TableCell>
                                        <TableCell align="right">
                                            {fmt(m.quantity)} {formatUnit(m.unit)}
                                        </TableCell>
                                        <TableCell sx={{ minWidth: 220, overflowWrap: "anywhere" }}>
                                            {m.note || "—"}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </ResponsiveFarmTable>
                    </TableContainer>
                    {!movements.length && (
                        <Typography p={2} variant="body2" color="text.secondary">
                            Nenhuma movimentação encontrada.
                        </Typography>
                    )}
                    <TablePagination
                        component="div"
                        count={historyCount}
                        page={historyPage - 1}
                        rowsPerPage={pageSize}
                        rowsPerPageOptions={[pageSize]}
                        onPageChange={(_, p) => setPage(p + 1)}
                        labelDisplayedRows={({ from, to, count }) =>
                            from + "–" + to + " de " + count
                        }
                    />
                </Paper>
            )}
        </Stack>
    );
}
