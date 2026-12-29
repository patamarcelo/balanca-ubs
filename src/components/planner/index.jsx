import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { selectSafraCiclo } from "../../store/plantio/plantio.selector";
import { ThemeProvider, useTheme } from "@mui/material/styles";
import CheckBoxOutlinedIcon from "@mui/icons-material/CheckBoxOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ContentCutOutlinedIcon from "@mui/icons-material/ContentCutOutlined";
import ClearAllRoundedIcon from "@mui/icons-material/ClearAllRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import CheckBoxOutlineBlankIcon from "@mui/icons-material/CheckBoxOutlineBlank";
import IndeterminateCheckBoxOutlinedIcon from "@mui/icons-material/IndeterminateCheckBoxOutlined";
import { createPlannerTheme } from "./theme";
import { Alert, Box, Button, ButtonBase, Collapse, CircularProgress, Divider, FormControl, InputLabel,
  Checkbox, ListItemText, MenuItem, Paper, Select, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
  Dialog, DialogTitle, DialogContent, DialogActions } from "@mui/material";
import { plannerApi, errorMessage } from "./api";
import PlannerMap from "./map-page";
import { CatalogSkeleton, MapLoading, WorkspaceLayout } from "./loading";
import { formatArea, toPath, toPoints, selectableBaseIds } from "./geometry";
import { summarize } from "./progress";
import { BasePlotCard, PlantioCard, PlotGrid } from "./plot-cards";
import { downloadKml, downloadPdf } from "./exports";
import { buildMapRows, reportTotals } from "./map-view";
import { cultureOptions, varietyOptions, filterPlantios } from "./filters";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlane, faFilePdf } from "@fortawesome/free-solid-svg-icons";
import { Tooltip } from "@mui/material";
import ConsolidatedWorkspace from "./consolidated";
import PolygonKmlImport from "../../pages/FarmSetup/PolygonKmlImport";

const empty = { projetos: [], safras: [], ciclos: [], culturas: [], variedades: [], permissions: {} };
const initialFilters = { projeto_id: "", safra_id: "", ciclo_id: "" };
const emptyCut = { lines: [], current: [] };
const plannerFiltersKey = "plannerFilters";

function readPlannerFilters() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(plannerFiltersKey));
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function persistPlannerFilters(filters) {
  try {
    window.localStorage.setItem(plannerFiltersKey, JSON.stringify(filters));
  } catch {
    // Storage may be unavailable; the current session remains usable.
  }
}

function resolvePlannerFilters(catalog, saved, defaults) {
  const findId = (rows, id) => rows.find(row => id !== "" && id != null && String(row.id) === String(id))?.id;
  const findLabel = (rows, field, label) => rows.find(row => label != null && String(row[field]) === String(label))?.id;
  return {
    projeto_id: findId(catalog.projetos, saved.projeto_id) ?? "",
    safra_id: findId(catalog.safras, saved.safra_id) ?? findLabel(catalog.safras, "safra", defaults?.safra) ?? "",
    ciclo_id: findId(catalog.ciclos, saved.ciclo_id) ?? findLabel(catalog.ciclos, "ciclo", defaults?.ciclo) ?? "",
  };
}


// Size each dropdown to the space available around its own anchor.
const SELECT_EDGE_MARGIN = 40;
const compactSelectSx = {
  height: { xs: 40, md: 34 },
  fontSize: "0.875rem",
  "& .MuiSelect-select": {
    py: { xs: 1, md: 0.75 },
    lineHeight: "20px",
  },
};
const compactLabelSx = {
  fontSize: "0.875rem",
  "&.MuiInputLabel-outlined:not(.MuiInputLabel-shrink)": {
    transform: { xs: "translate(14px, 10px) scale(1)", md: "translate(14px, 7px) scale(1)" },
  },
};

function PlannerSelect({ children, ...props }) {
  const anchorRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [layout, setLayout] = useState({ maxHeight: 280, above: false });
  const measure = () => {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0;
    const bottom = top + (viewport?.height || window.innerHeight);
    const below = bottom - rect.bottom - SELECT_EDGE_MARGIN;
    const above = rect.top - top - SELECT_EDGE_MARGIN;
    // Prefer opening down; only flip when there is room for very few options.
    const openAbove = below < 120 && above > below;
    const maxHeight = Math.max(40, Math.floor(openAbove ? above : below));
    setLayout(current => current.maxHeight === maxHeight && current.above === openAbove
      ? current : { maxHeight, above: openAbove });
  };
  useEffect(() => {
    if (!menuOpen) return;
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, [menuOpen]);
  return <Select {...props} size="small" sx={compactSelectSx} ref={anchorRef}
    onOpen={() => { measure(); setMenuOpen(true); }}
    onClose={() => setMenuOpen(false)}
    MenuProps={{
      anchorOrigin: { vertical: layout.above ? "top" : "bottom", horizontal: "left" },
      transformOrigin: { vertical: layout.above ? "bottom" : "top", horizontal: "left" },
      marginThreshold: SELECT_EDGE_MARGIN,
      PaperProps: { sx: { maxHeight: layout.maxHeight, overflowY: "auto" } },
      MenuListProps: { dense: true, sx: { "& .MuiMenuItem-root": { minHeight: { xs: 40, md: 32 }, fontSize: "0.875rem" } } },
    }}>
    {children}
  </Select>;
}

function Choice({ label, value, onChange, items, name, disabled = false, formatLabel, emptyLabel = "Selecionar", showEmpty = false }) {
  return <FormControl size="small" fullWidth disabled={disabled}>
    <InputLabel sx={compactLabelSx} shrink={showEmpty || undefined}>{label}</InputLabel>
    <PlannerSelect label={label} value={value} onChange={e => onChange(e.target.value)} displayEmpty={showEmpty} notched={showEmpty || undefined}>
      <MenuItem value=""><em>{emptyLabel}</em></MenuItem>
      {items.map(i => <MenuItem key={i.id} value={i.id}>{formatLabel ? formatLabel(i[name]) : i[name]}</MenuItem>)}
    </PlannerSelect>
  </FormControl>;
}

function MultiChoice({label,value,onChange,items,disabled}) {
  return <FormControl size="small" fullWidth disabled={disabled}>
    <InputLabel sx={compactLabelSx} shrink>{label}</InputLabel>
    <PlannerSelect multiple label={label} value={value} displayEmpty notched
      onChange={e=>{const next=Array.isArray(e.target.value)?e.target.value:[];onChange(next.includes("__all__")?[]:next);}}
      renderValue={ids=>ids.length===0?"Todas":ids.length===1?(items.find(i=>i.id===ids[0])?.nome||"Todas"):`${ids.length} selecionadas`}>
      <MenuItem value="__all__"><Checkbox size="small" checked={!value.length} sx={{p:.5,mr:.5}}/><ListItemText primary="Todas / limpar filtro"/></MenuItem>
      {items.map(i=><MenuItem key={i.id} value={i.id}>
        <Checkbox size="small" checked={value.includes(i.id)} sx={{p:.5,mr:.5}}/><ListItemText primary={i.nome}/>
      </MenuItem>)}
    </PlannerSelect>
  </FormControl>;
}

export default function Planner() {
  const parentTheme = useTheme();
  const plannerTheme = useMemo(() => createPlannerTheme(parentTheme), [parentTheme]);
  return <ThemeProvider theme={plannerTheme}><PlannerModes /></ThemeProvider>;
}

// Keep the individual workspace intact. The consolidated workspace stays
// mounted while a user edits a specific project, preserving its selection.
function PlannerModes() {
  const [view,setView]=useState("individual");
  const [initial,setInitial]=useState(null);
  const [editTarget,setEditTarget]=useState(null);
  const [refreshRequest,setRefreshRequest]=useState(null);
  const showConsolidated=filters=>{
    if(!initial)setInitial(filters);
    if(initial)setRefreshRequest({projectId:editTarget&&String(filters.projeto_id)===String(editTarget.projeto_id)?editTarget.projeto_id:null});
    setEditTarget(null);setView("consolidated");
  };
  return <>
    {view==="individual"&&<PlannerWorkspace key={editTarget?JSON.stringify(editTarget):"individual"} initialTarget={editTarget} onConsolidated={showConsolidated}/>}
    {initial&&<ConsolidatedWorkspace active={view==="consolidated"} initial={initial} refreshRequest={refreshRequest}
      onIndividual={()=>{setEditTarget(null);setView("individual");}}
      onEdit={target=>{setEditTarget(target);setView("individual");}}/>}
  </>;
}

function PlannerWorkspace({initialTarget,onConsolidated}) {
  const [catalog, setCatalog] = useState(empty);
  const [filters, setFilters] = useState(initialFilters);
  const mainSafraCiclo = useSelector(selectSafraCiclo);
  const defaultsRef = useRef(mainSafraCiclo);
  defaultsRef.current = mainSafraCiclo;
  const filtersInitialized = useRef(false);
  const [base, setBase] = useState([]);
  const [plantios, setPlantios] = useState([]);
  const [cultureFilter, setCultureFilter] = useState([]);
  const [varietyFilter, setVarietyFilter] = useState([]);
  const [selected, setSelected] = useState([]);
  const [selectedPlantioIds, setSelectedPlantioIds] = useState([]);
  const [mode, setMode] = useState(initialTarget?.mode || "planejamento");
  const pendingTarget=useRef(initialTarget);
  const [controlsExpanded, setControlsExpanded] = useState(true);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingBase, setLoadingBase] = useState(false);
  const [loadingPlantios, setLoadingPlantios] = useState(false);
  const [baseFailed, setBaseFailed] = useState(false);
  const [plantiosFailed, setPlantiosFailed] = useState(false);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState(false);
  const [culture, setCulture] = useState("");
  const [variety, setVariety] = useState("");
  const [entries, setEntries] = useState([]);
  const [edit, setEdit] = useState(null);
  const [editPath, setEditPath] = useState([]);
  const [diagnostic, setDiagnostic] = useState(null);
  const [diagnosing, setDiagnosing] = useState(false);
  const [focusConflict, setFocusConflict] = useState(null);
  const [basePreview, setBasePreview] = useState(null);
  const diagnosticSeq = useRef(0);
  const previewSeq = useRef(0);
  const [areaMode, setAreaMode] = useState("none");
  const [editArea, setEditArea] = useState("");
  const [cut, setCut] = useState(null);
  const [preview, setPreview] = useState([]);
  const [parts, setParts] = useState([]);
  const [retained, setRetained] = useState(0);
  const [splitInfo, setSplitInfo] = useState(null);
  const [keptActual, setKeptActual] = useState("");
  const [splitReason, setSplitReason] = useState("Replantio");
  const [revision, setRevision] = useState(0);
  const [baseRevision, setBaseRevision] = useState(0);
  const baseGeneration = useRef(0);
  const plantiosGeneration = useRef(0);
  const { projeto_id, safra_id, ciclo_id } = filters;
  const ready = Boolean(projeto_id && safra_id && ciclo_id);
  const projeto = catalog.projetos.find(p => p.id === projeto_id);
  const availableCultures = useMemo(()=>cultureOptions(plantios),[plantios]);
  const effectiveCulture = useMemo(()=>cultureFilter.filter(id=>availableCultures.some(x=>x.id===id)),[cultureFilter,availableCultures]);
  const availableVarieties = useMemo(()=>varietyOptions(plantios,effectiveCulture),[plantios,effectiveCulture]);
  const effectiveVariety = useMemo(()=>varietyFilter.filter(id=>availableVarieties.some(x=>x.id===id)),[varietyFilter,availableVarieties]);
  const hasFilters = mode !== "base" && Boolean(effectiveCulture.length || effectiveVariety.length);
  const filteredPlantios = useMemo(()=>mode==="base"?plantios:filterPlantios(plantios,effectiveCulture,effectiveVariety),[plantios,mode,effectiveCulture,effectiveVariety]);
  const visiblePlantios = useMemo(() => mode === "base" ? [] : [...filteredPlantios].sort((a,b)=>String(a.id_talhao).localeCompare(String(b.id_talhao),"pt-BR",{numeric:true})), [filteredPlantios, mode]);
  const selectedPlantioSet = useMemo(()=>new Set(selectedPlantioIds),[selectedPlantioIds]);
  const selectedPlantios = useMemo(()=>visiblePlantios.filter(p=>selectedPlantioSet.has(p.id)),[visiblePlantios,selectedPlantioSet]);
  const active = selectedPlantios.length===1 ? selectedPlantios[0] : null;
  const selectedProgress = useMemo(()=>summarize(selectedPlantios),[selectedPlantios]);
  const occupied = useMemo(() => new Set(plantios.flatMap(p => [p.talhao_id, p.talhao_origem_id].filter(Boolean))), [plantios]);
  const selectableIds = useMemo(() => selectableBaseIds(base, occupied), [base, occupied]);
  const selectableSet = useMemo(() => new Set(selectableIds), [selectableIds]);
  const selectedRows = base.filter(t => selected.includes(t.id) && selectableSet.has(t.id));
  const allSelected = selectableIds.length > 0 && selectedRows.length === selectableIds.length;
  const selectedArea = selectedRows.reduce((sum, t) => sum + Number(t.area_total || 0), 0);
  const isWorking = Boolean(edit || cut || dialog || saving || exporting || diagnosing);
  const originalEditArea = edit?.kind === "base" ? edit.row.area_total :
    areaMode === "planted" ? edit?.row?.area_colheita : edit?.row?.area_planejamento_plantio;
  const areaText = editArea.trim().replace(",", ".");
  const updateArea = Boolean(edit && (edit.kind === "base" || areaMode !== "none") && areaText !== "" && Number(areaText) !== Number(originalEditArea));
  const areaValid = !edit || (edit.kind !== "base" && areaMode === "none") ||
    (/^\d+(?:\.\d{1,2})?$/.test(areaText) && Number(areaText) > 0 &&
      Number(areaText) <= (edit.kind === "base" ? 9999.99 : 999999.99));
  const suggestedArea = basePreview?.geometria?.area_ha;
  const canSplitPlantio = Boolean(active && catalog.permissions.split_plantio && !active.finalizado_colheita && !(Number(active.area_parcial)>0) && !(Number(active.veiculos_carregados)>0) && toPath(active.map_geo_points).length>=3 && Number(active.area_planejamento_plantio)>0);

  useEffect(() => {
    let alive = true;
    setLoadingCatalog(true); setCatalogFailed(false); setError("");
    plannerApi.options().then(data => {
      if (alive) {
        setCatalog(data);
        const firstLoad = !filtersInitialized.current;
        const saved = firstLoad ? (initialTarget || readPlannerFilters()) : null;
        const defaults = defaultsRef.current;
        setFilters(current => resolvePlannerFilters(data, firstLoad ? saved : current, defaults));
        filtersInitialized.current = true;
      }
    }).catch(e => {
      if (alive) { setCatalogFailed(true); setError(errorMessage(e)); }
    }).finally(() => { if (alive) setLoadingCatalog(false); });
    return () => { alive = false; };
  }, [catalogRevision, initialTarget]);
  useEffect(() => {
    if (!initialTarget && !loadingCatalog && !catalogFailed && filtersInitialized.current) persistPlannerFilters(filters);
  }, [filters, loadingCatalog, catalogFailed, initialTarget]);
  useEffect(() => {
    const seq = ++baseGeneration.current;
    diagnosticSeq.current++; setDiagnostic(null); setFocusConflict(null); setDiagnosing(false);
    setBase([]); setBaseFailed(false);
    if (!projeto_id) { setLoadingBase(false); return; }
    setLoadingBase(true);
    plannerApi.base(projeto_id)
      .then(b => { if (seq === baseGeneration.current) setBase(b.talhoes); })
      .catch(e => { if (seq === baseGeneration.current) { setBaseFailed(true); setError(errorMessage(e)); } })
      .finally(() => { if (seq === baseGeneration.current) setLoadingBase(false); });
    return () => { baseGeneration.current++; };
  }, [projeto_id, baseRevision]);

  useEffect(() => {
    const seq = ++plantiosGeneration.current;
    setPlantios([]); setSelected([]); setSelectedPlantioIds([]); setPlantiosFailed(false);
    if (!ready) { setLoadingPlantios(false); return; }
    setLoadingPlantios(true);
    plannerApi.plantios({ projeto_id, safra_id, ciclo_id })
      .then(p => { if (seq === plantiosGeneration.current) setPlantios(p.plantios); })
      .catch(e => { if (seq === plantiosGeneration.current) { setPlantiosFailed(true); setError(errorMessage(e)); } })
      .finally(() => { if (seq === plantiosGeneration.current) setLoadingPlantios(false); });
    return () => { plantiosGeneration.current++; };
  }, [projeto_id, safra_id, ciclo_id, ready, revision]);

  const chooseFilter = (key, value) => {
    if (filters[key] === value) return;
    pendingTarget.current=null;
    setError(""); setNotice("");
    setCultureFilter([]); setVarietyFilter([]);
    const next = { ...filters, [key]: value };
    if (key === "projeto_id") {
      baseGeneration.current++;
      setBase([]); setBaseFailed(false); setLoadingBase(Boolean(value));
    }
    plantiosGeneration.current++;
    setPlantios([]); setSelected([]); setSelectedPlantioIds([]); setPlantiosFailed(false);
    setLoadingPlantios(Boolean(next.projeto_id && next.safra_id && next.ciclo_id));
    setFilters(next);
  };
  const changeCultureFilter = value => { setCultureFilter(value); const allowed=new Set(varietyOptions(plantios,value).map(x=>x.id)); setVarietyFilter(old=>old.filter(id=>allowed.has(id))); setSelectedPlantioIds([]); setSelected([]); };
  const changeVarietyFilter = value => { setVarietyFilter(value); setSelectedPlantioIds([]); setSelected([]); };
  const select = id => {
    if (hasFilters || isWorking || loadingPlantios || plantiosFailed || mode !== "base") return;
    if (occupied.has(id)) { setNotice("Talhão com plantio ou subdivisão neste ciclo. Consulte os plantios na lista."); return; }
    if (!selectableSet.has(id)) return;
    setSelected(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
    setSelectedPlantioIds([]);
  };
  const toggleAll = () => {
    if (hasFilters || isWorking || loadingPlantios || plantiosFailed || mode !== "base") return;
    setSelected(allSelected ? [] : [...selectableIds]);
    setSelectedPlantioIds([]);
  };
  const selectPlantio = id => {
    if (mode==="base" || isWorking || loadingPlantios || plantiosFailed) return;
    if (!visiblePlantios.some(row=>row.id===id)) return;
    setSelectedPlantioIds(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id]);
    setSelected([]);
  };
  const refreshPlantios = () => { setLoadingPlantios(ready); setRevision(v => v+1); };
  const refresh = () => {
    setError("");
    if (baseFailed || !ready) { setLoadingBase(true); setBaseRevision(v => v+1); }
    if (ready) refreshPlantios();
  };
  const run = async (operation, success, close) => {
    setSaving(true); setError(""); setNotice("");
    try {
      await operation(); if (close) close(); setNotice(success); refreshPlantios();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const startCreate = () => {
    setCulture(""); setVariety("");
    setEntries(selectedRows.map(t => ({ talhao_id: t.id, name: t.id_talhao, area_planejamento_plantio: String(t.area_total), cultura_id: "", variedade_id: "" })));
    setDialog(true);
  };
  const setEntry = (id, patch) => setEntries(old => old.map(e => e.talhao_id === id ? { ...e, ...patch } : e));
  const applyVariety = () => setEntries(old => old.map(e => ({ ...e, cultura_id: culture, variedade_id: variety })));
  const create = () => run(() => plannerApi.create({ ...filters, plantios: entries.map(({ talhao_id, variedade_id, area_planejamento_plantio }) => ({ talhao_id, variedade_id: variedade_id || null, area_planejamento_plantio })) }), "Plantios cadastrados com sucesso.", () => { setDialog(false); setMode("planejamento"); });

  const beginPlantioEdit = row => {
    if (!row || isWorking || !catalog.permissions.edit || row.finalizado_colheita || loadingPlantios || plantiosFailed) return;
    const path = toPath(row.map_geo_points);
    if (path.length < 3) { setError("Plantio sem contorno válido."); return; }
    setError(""); setBasePreview(null);
    const mode = row.inicializado_plantio ? "planted" : "planned";
    setAreaMode(mode);
    setEditArea(String(mode === "planted" ? row.area_colheita ?? "" : row.area_planejamento_plantio ?? ""));
    setEditPath(path); setEdit({ id: row.id, row, path, key: Date.now() });
  };
  const beginEdit = () => beginPlantioEdit(active);
  const beginBaseEdit = row => {
    if (!row || row.talhao_origem_id || isWorking || !catalog.permissions.edit_base) return;
    const path = toPath(row.map_geo_points);
    setError(""); setBasePreview(null); setFocusConflict(null);
    setEditArea(String(row.area_total ?? ""));
    setEditPath(path); setEdit({ id: row.id, kind: "base", row, path, key: Date.now() });
  };
  // Open the existing editor only once the exact requested record has
  // loaded in the correct project; no mutation is performed automatically.
  useEffect(()=>{
    const target=pendingTarget.current;
    if(!target||loadingCatalog||catalogFailed||String(projeto_id)!==String(target.projeto_id)||loadingBase||baseFailed||isWorking)return;
    if(target.kind==="base"){
      const row=base.find(t=>String(t.id)===String(target.id));
      if(!row)return;
      pendingTarget.current=null;
      beginBaseEdit(row);
    }else{
      if(!ready||loadingPlantios||plantiosFailed)return;
      const row=plantios.find(p=>String(p.id)===String(target.id));
      if(!row)return;
      pendingTarget.current=null;
      setSelectedPlantioIds([row.id]);
      beginPlantioEdit(row);
    }
  });
  const diagnoseBase = async () => {
    const seq = ++diagnosticSeq.current;
    setDiagnosing(true); setError(""); setFocusConflict(null); setDiagnostic(null);
    try {
      const data = await plannerApi.baseOverlaps(projeto_id);
      if (seq === diagnosticSeq.current) setDiagnostic(data);
    } catch (e) { if (seq === diagnosticSeq.current) setError(errorMessage(e)); }
    finally { if (seq === diagnosticSeq.current) setDiagnosing(false); }
  };
  const basePayload = (recortar=false) => ({map_geo_points:toPoints(editPath),modificado:edit.row.modificado,recortar});
  // Debounced authoritative preview; ignore late responses after any edit/cancel.
  useEffect(() => {
    if (!edit || editPath.length < 3 || saving) return;
    const seq = ++previewSeq.current;
    const timer = setTimeout(() => {
      const previewOperation = edit.kind === "base" ? plannerApi.previewBase : plannerApi.previewEdit;
      previewOperation(edit.id, {map_geo_points:toPoints(editPath),modificado:edit.row.modificado})
        .then(data => { if (seq === previewSeq.current) setBasePreview(data); })
        .catch(e => { if (seq === previewSeq.current) setBasePreview({error:errorMessage(e)}); });
    }, 400);
    return () => { clearTimeout(timer); previewSeq.current++; };
  }, [edit, editPath, saving]);
  const changeEditPath = path => { previewSeq.current++; setBasePreview(null); setEditPath(path); };
  const trimBase = async () => {
    if (!window.confirm("Remover do talhão selecionado todas as áreas sobrepostas? O recorte será apenas uma prévia até salvar.")) return;
    setSaving(true); setError("");
    try {
      const data = await plannerApi.previewBase(edit.id, basePayload(true));
      const path = toPath(data.geometria.map_geo_points);
      setEditPath(path); setEdit(old => ({...old,path,key:Date.now()})); setBasePreview(data);
    } catch (e) { setError(errorMessage(e)); } finally { setSaving(false); }
  };
  const saveBase = async () => {
    if (!basePreview || basePreview.error || basePreview.conflitos.length || saving || !areaValid) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const data = await plannerApi.editBase(edit.id, {...basePayload(), ...(updateArea ? {area_ha:areaText} : {})});
      setBase(old => old.map(t => t.id === data.talhao.id ? data.talhao : t));
      setEdit(null); setBasePreview(null); setFocusConflict(null);
      setNotice(updateArea ? "Contorno e área oficial atualizados. Plantios preservados." : "Contorno base atualizado. Área oficial e plantios preservados.");
      await diagnoseBase();
    } catch(e) { setError(errorMessage(e)); } finally { setSaving(false); }
  };
  const applyImportedPolygon = polygon => {
    const path = toPath(polygon.points);
    changeEditPath(path);
    setFocusConflict(null);
    setEdit(old => ({...old,path,key:Date.now(),imported:true,fitToken:Date.now()}));
    if (edit.kind !== "base" && areaMode === "none") setAreaMode(edit.row.inicializado_plantio ? "planted" : "planned");
    setEditArea(Number(polygon.area).toFixed(2));
  };
  const restoreEdit = () => {
    if (edit.imported) {
      setEditArea(String(originalEditArea ?? ""));
    }
    if (edit?.kind === "base") {
      const path = toPath(edit.row.map_geo_points);
      changeEditPath(path); setEdit(e => ({...e,path,key:Date.now(),imported:false,fitToken:e.imported?Date.now():e.fitToken})); return;
    }
    const original = base.find(t => t.id === active?.talhao_id);
    const path = toPath(original?.map_geo_points || active?.map_geo_points);
    changeEditPath(path); setEdit(e => ({ ...e, path, key: Date.now(), imported:false,fitToken:e.imported?Date.now():e.fitToken }));
  };
  const changeAreaMode = mode => {
    setAreaMode(mode);
    setEditArea(mode === "none" ? "" : String((mode === "planted" ? edit.row.area_colheita : edit.row.area_planejamento_plantio) ?? ""));
  };
  const saveEdit = () => {
    if (!areaValid || !basePreview || basePreview.error || saving) return;
    return run(() => plannerApi.edit(edit.id, {
      map_geo_points: toPoints(editPath), modificado: edit.row.modificado,
      area_mode: updateArea ? areaMode : "none", ...(updateArea ? {area_ha:areaText} : {}),
    }), updateArea ? "Desenho e área atualizados. Proteção da geometria marcada." : "Desenho atualizado. Proteção da geometria marcada.", () => setEdit(null));
  };
  const invalidatePreview = () => { setPreview([]); setParts([]); setSplitInfo(null); setRetained(0); setKeptActual(""); };
  const startCut = (source = null) => {
    const row=source || selectedRows[0];
    if(!row || isWorking || !ready || plantiosFailed || loadingPlantios ||
      (source ? !canSplitPlantio : selectedRows.length!==1 || !catalog.permissions.split || toPath(row.map_geo_points).length<3)) return;
    setCut({...emptyCut,talhao_id:source?source.talhao_id:row.id,plantio_id:source?source.id:null,
      modificado:row.modificado,originName:row.id_talhao});
    setSplitReason(source?.inicializado_plantio||source?.finalizado_plantio?"Replantio":"Revisão do planejamento");
    invalidatePreview();
  };
  const clearCut = () => { setCut(null); invalidatePreview(); };
  const lines = cut ? [...cut.lines, ...(cut.current.length >= 2 ? [cut.current] : [])] : [];
  const cutPayload = () => ({ ...filters, talhao_id: cut.talhao_id,
    ...(cut.plantio_id?{plantio_id:cut.plantio_id}:{}),
    modificado:cut.modificado, linhas:lines.map(toPoints) });
  const assignNames = (rows, info, keep) => {
    let index=0;
    return rows.map((p,i)=>({...p,id_talhao:i===keep?info.origem.id_talhao:info.nomes_sugeridos[index++]}));
  };
  const simulateCut = async () => {
    setSaving(true); setError(""); invalidatePreview();
    try {
      const data=await plannerApi.split(cutPayload());
      const keep=data.partes.reduce((best,p,i)=>Number(p.area_planejada)>Number(data.partes[best].area_planejada)?i:best,0);
      const source=data.plantio_origem;
      setCut(old=>({...old,modificado:source?.modificado||data.origem.modificado}));
      setPreview(data.partes);setSplitInfo(data);setRetained(keep);
      setParts(assignNames(data.partes.map((p,i)=>({id_talhao:"",cultura_id:source?.cultura_id||"",
        variedade_id:source?.variedade_id||"",area:p.area_planejada,geoArea:p.area_ha,suggestedActual:p.area_plantada_sugerida})),data,keep));
      setKeptActual(source?.finalizado_plantio?data.partes[keep].area_plantada_sugerida:"");
    } catch(e){setError(errorMessage(e));}finally{setSaving(false);}
  };
  const chooseRetained = index => {
    if(!splitInfo||saving)return;
    setRetained(index);
    setParts(old=>assignNames(old,splitInfo,index));
    setKeptActual(splitInfo.plantio_origem?.finalizado_plantio?splitInfo.partes[index].area_plantada_sugerida:"");
  };
  const setPart = (index, patch) => setParts(old => old.map((p,i) => i === index ? {...p,...patch} : p));
  const sourcePlantio=splitInfo?.plantio_origem;
  const actualInputRequired=Boolean(sourcePlantio?.inicializado_plantio&&!sourcePlantio?.finalizado_plantio);
  const originalActual=Number(sourcePlantio?.area_colheita||0);
  const keptPlanned=Number(parts[retained]?.area||0);
  const totalSplitPlanned=parts.reduce((sum,p)=>sum+Number(p.area||0),0);
  const validActual=!actualInputRequired||(keptActual!==""&&Number.isFinite(Number(keptActual))&&Number(keptActual)>=0&&
    Math.round(Number(keptActual)*100)<=Math.round(Math.min(originalActual,keptPlanned)*100)&&
    Math.round((originalActual-Number(keptActual))*100)<=Math.round((totalSplitPlanned-keptPlanned)*100));
  const validParts=Boolean(splitInfo&&parts.length>1&&validActual&&(!sourcePlantio||splitReason.trim())&&parts.every((p,i)=>
    p.id_talhao&&String(projeto?.id_d).length+p.id_talhao.length<=10&&(i===retained&&sourcePlantio||p.variedade_id)));
  const confirmSplit = () => {
    if(!validParts||saving)return;
    return run(()=>plannerApi.confirmSplit({...cutPayload(),manter_indice:retained,motivo:cut.plantio_id?splitReason:"",
      ...(actualInputRequired?{area_plantada_mantida:keptActual}:{}),
      partes:parts.map(({id_talhao,variedade_id})=>({id_talhao,variedade_id}))}),
      "Divisão concluída. Talhão original preservado.",()=>{
        const fromPlantio=Boolean(cut.plantio_id);
        clearCut();setSelected([]);setSelectedPlantioIds([]);
        setCultureFilter([]);setVarietyFilter([]);
        if(!fromPlantio)setMode("planejamento");
      });
  };
  const areaTotal = base.reduce((s,t) => s+Number(t.area_total || 0),0);
  const progress = useMemo(()=>summarize(filteredPlantios),[filteredPlantios]);
  const {planned,executed:actual,remaining} = progress;
  const exportData = useMemo(()=>buildMapRows(base,plantios,mode,{matchingIds:filteredPlantios.map(p=>p.id),selectedBaseIds:selectedRows.map(t=>t.id),selectedPlantioIds}),[base,plantios,mode,filteredPlantios,selectedRows,selectedPlantioIds]);
  const exportTotals = useMemo(()=>reportTotals(exportData),[exportData]);
  const canExport = !isWorking && !loadingBase && !loadingPlantios && !baseFailed && (mode==="base" || (ready && !plantiosFailed)) && exportData.some(row=>row.path.length>=3);
  const exportFile = async kind => {
    if (!canExport) return;
    setExporting(kind);setError("");setNotice("");
    try {
      await new Promise(resolve=>window.requestAnimationFrame(()=>window.setTimeout(resolve,0)));
      const name=String(projeto?.nome || "Mapa").replace(/^Projeto\s+/i,"");
      const safra=catalog.safras.find(row=>row.id===safra_id)?.safra || "";
      const ciclo=catalog.ciclos.find(row=>row.id===ciclo_id)?.ciclo || "";
      const isBase=mode==="base";
      const filterLabel=hasFilters?[availableCultures.filter(x=>effectiveCulture.includes(x.id)).map(x=>x.nome).join(", "),availableVarieties.filter(x=>effectiveVariety.includes(x.id)).map(x=>x.nome).join(", ")].filter(Boolean).join(" / "):"";
      const manualCount=isBase?selectedRows.length:selectedPlantios.length;
      const scopeLabel=[filterLabel,manualCount?manualCount+" parcelas selecionadas":""].filter(Boolean).join(" | ");
      const meta={title:name,subtitle:[isBase?"Mapa base":`Safra ${safra} | Ciclo ${ciclo} | ${mode==="planejamento"?"Planejamento":"Executado"}`,scopeLabel].filter(Boolean).join(" | "),mode,
        summary:isBase?"Área oficial da seleção: "+formatArea(exportTotals.planned):`Planejado: ${formatArea(exportTotals.planned)} | Executado: ${formatArea(exportTotals.executed)} | Falta plantar: ${formatArea(exportTotals.remaining)}`,
        filename:[name,isBase?"base":safra,isBase?"":"ciclo-"+ciclo,isBase?"":mode,scopeLabel].filter(Boolean).join("_").replace(/[^\w.-]+/g,"_"),isBase};
      const missing=kind==="kml"?downloadKml(exportData,meta):downloadPdf(exportData,meta,kind==="table");
      if(missing) setNotice(`Exportado. ${missing} talhão(ões) sem geometria não aparecem no mapa.`);
    }catch(e){setError(errorMessage(e));}finally{setExporting("");}
  };
  const validSelected = !hasFilters && selectedRows.length > 0;
  const canSplitBase = validSelected && selectedRows.length===1 && toPath(selectedRows[0].map_geo_points).length>=3;

  const variants = id => catalog.variedades.filter(v => v.cultura_id === id);
  const varietyFields = (row, patch, optional = false) => <Stack direction="row" spacing={1}>
    <Choice label="Cultura" name="cultura" emptyLabel={optional ? "Sem Cultura" : "Selecionar"} showEmpty={optional} items={catalog.culturas} value={row.cultura_id} onChange={v => patch({ cultura_id:v, variedade_id:"" })} disabled={saving} />
    <Choice label="Variedade" name="variedade" emptyLabel={optional ? "Sem Variedade" : "Selecionar"} showEmpty={optional} items={variants(row.cultura_id)} value={row.variedade_id} onChange={v => patch({variedade_id:v})} disabled={saving || !row.cultura_id} />
  </Stack>;
  return <Box sx={{ p: { xs: 1, md: 1 }, minWidth: 0, bgcolor: theme=>theme.palette.mode==="dark"?"#102536":theme.palette.background.default, color: "text.primary", border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1} gap={1}>
      <Typography variant="h4" fontWeight="bold">Planejamento de Safra</Typography>
      <Stack direction="row" spacing={.75} flexWrap="wrap">
        <Button size="small" variant="outlined" disabled={isWorking || loadingCatalog} onClick={()=>onConsolidated(filters)}>{initialTarget?"Voltar ao consolidado":"Múltiplos projetos"}</Button>
        <Button size="small" variant="outlined" disabled={isWorking || loadingCatalog || loadingBase || loadingPlantios || (!projeto_id && !catalogFailed)}
          onClick={catalogFailed ? () => setCatalogRevision(v => v+1) : refresh}>{catalogFailed ? "Tentar novamente" : "Atualizar"}</Button>
      </Stack>
    </Stack>
    <WorkspaceLayout>
      <Paper variant="outlined" sx={{gridArea:"controls",minWidth:0,minHeight:0,overflow:"hidden",display:"flex",flexDirection:"column",
        maxHeight:{lg:"calc(var(--planner-map-height) * .65)"},backgroundColor:theme=>theme.palette.mode==="dark"?"#29465c":"#e5edf4",backgroundImage:"none"}}>
        <ButtonBase onClick={()=>setControlsExpanded(open=>!open)} aria-expanded={controlsExpanded} aria-controls="planner-filter-panel"
          sx={{width:"100%",px:1.25,py:.75,display:"flex",justifyContent:"space-between",gap:1,textAlign:"left",flexShrink:0,
            "&:hover":{bgcolor:"action.hover"},"&.Mui-focusVisible":{outline:"2px solid",outlineColor:"primary.main",outlineOffset:-2}}}>
          <Box sx={{minWidth:0,flex:1}}>
            <Typography variant="body2" fontWeight="bold">Filtros e indicadores</Typography>
            {!controlsExpanded && <Typography variant="caption" color="text.secondary" display="block" noWrap>
              {[projeto?.nome?.replace(/^Projeto\s+/i,""),catalog.safras.find(row=>row.id===safra_id)?.safra,
                ciclo_id ? "Ciclo "+(catalog.ciclos.find(row=>row.id===ciclo_id)?.ciclo || "") : "",
                {base:"Mapa base",planejamento:"Planejamento",executado:"Executado"}[mode],
                hasFilters ? "Filtro ativo" : ""].filter(Boolean).join(" · ")}
            </Typography>}
          </Box>
          <ExpandMoreRoundedIcon sx={{flexShrink:0,transform:controlsExpanded?"rotate(180deg)":"rotate(0deg)",transition:"transform 180ms"}} />
        </ButtonBase>
        <Collapse in={controlsExpanded} timeout={180} sx={{minHeight:0,flexShrink:1,"&.MuiCollapse-entered":{overflowY:"auto"}}}>
          <Stack id="planner-filter-panel" spacing={1} sx={{px:1.25,pb:1.25,pt:.5}}>
    {loadingCatalog ? <CatalogSkeleton /> : <Box sx={{ display:"grid", gridTemplateColumns:"repeat(2,minmax(0,1fr))", gap: 1, pt:.5 }}>
      <Box sx={{gridColumn:"1 / -1"}}><Choice label="Projeto" name="nome" formatLabel={value => String(value || "").replace(/^Projeto\s+/i, "").trim() || value} items={catalog.projetos} value={projeto_id} onChange={v => chooseFilter("projeto_id",v)} disabled={isWorking} /></Box>
      <Choice label="Safra" name="safra" items={catalog.safras} value={safra_id} onChange={v => chooseFilter("safra_id",v)} disabled={isWorking} />
      <Choice label="Ciclo" name="ciclo" items={catalog.ciclos} value={ciclo_id} onChange={v => chooseFilter("ciclo_id",v)} disabled={isWorking} />
      {mode!=="base" && <>
        <MultiChoice label="Cultura" items={availableCultures} value={effectiveCulture} onChange={changeCultureFilter} disabled={isWorking||!ready||loadingPlantios||plantiosFailed||!availableCultures.length}/>
        <MultiChoice label="Variedade" items={availableVarieties} value={effectiveVariety} onChange={changeVarietyFilter} disabled={isWorking||!ready||loadingPlantios||plantiosFailed||!availableVarieties.length}/>
      </>}
    </Box>}
        {!loadingCatalog && !catalogFailed && projeto_id && !baseFailed && <>
          <ToggleButtonGroup exclusive fullWidth size="small" value={mode} disabled={isWorking} onChange={(_,v) => {if(v) {pendingTarget.current=null;setMode(v); if(v==="base"||mode==="base"){setSelected([]);setSelectedPlantioIds([]);}if(v==="base"){setCultureFilter([]);setVarietyFilter([]);}}}}>
            <ToggleButton value="base">Mapa base</ToggleButton><ToggleButton value="planejamento">Planejamento</ToggleButton><ToggleButton value="executado">Executado</ToggleButton>
          </ToggleButtonGroup>
          <Box sx={{display:"grid",gridTemplateColumns:"1fr 1fr 1.4fr",gap:.75}}>
          {[["kml","Exportar KML conforme mapa e seleção",faPlane],["pdf","Exportar PDF do mapa",faFilePdf],["table","Exportar PDF com tabela dos talhões",faFilePdf]].map(([kind,label,icon])=>
            <Tooltip key={kind} title={label}><span style={{display:"flex",minWidth:0}}><Button fullWidth size="small" variant="outlined" disabled={!canExport} onClick={()=>exportFile(kind)}
              sx={{minWidth:0,px:.5,whiteSpace:"nowrap",fontSize:12}} startIcon={exporting===kind?<CircularProgress size={15}/>:<FontAwesomeIcon icon={icon}/>}>{kind==="kml"?"KML":kind==="table"?"PDF + tabela":"PDF"}</Button></span></Tooltip>)}
          </Box>
          <Typography variant="caption" color="text.secondary">{!ready?"Selecione safra e ciclo para consultar plantios.":mode==="executado"?"Branco: a plantar ou sem cultura/variedade. Tom claro: em plantio. Cor original: concluído.":mode==="base"?"Contornos e áreas oficiais dos talhões.":"Plantios da safra e ciclo selecionados."}{hasFilters && ` ${visiblePlantios.length} de ${plantios.length} plantios. Demais parcelas em branco. Totais filtrados; seleção manual restringe o relatório.`}</Typography>
        </>}
          </Stack>
        </Collapse>
        {(error || notice) && <Stack spacing={.5} sx={{px:1.25,pb:1,minHeight:0,overflowY:"auto"}}>
          {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
          {notice && <Alert severity="info" onClose={() => setNotice("")}>{notice}</Alert>}
        </Stack>}
      </Paper>
          <Paper variant="outlined" sx={{gridArea:"map",position:"relative",overflow:"hidden",height:{xs:"var(--planner-map-height)",lg:"100%"},minHeight:0,minWidth:0}}>
            {loadingCatalog || loadingBase ? <MapLoading label={loadingCatalog?"Carregando opções...":"Carregando talhões do projeto..."} /> : catalogFailed || baseFailed || !projeto_id ? <Box sx={{height:"100%",display:"grid",placeItems:"center",p:2}}><Typography color="text.secondary" textAlign="center">{catalogFailed?"Não foi possível carregar as opções.":baseFailed?"Não foi possível consultar o mapa base. Clique em Atualizar.":"Selecione um projeto para visualizar o mapa."}</Typography></Box> : <>
            <PlannerMap key={projeto_id} base={base} plantios={plantios} mapRows={exportData} projeto={projeto} mode={mode} loadingPlantios={loadingPlantios} onSelect={select}
              onPlantio={selectPlantio} edit={edit} onEditPath={changeEditPath}
              conflicts={mode==="base"?(edit?.kind==="base"?(basePreview?.conflitos||[]):(diagnostic?.conflitos||[])):[]}
              focusConflict={mode==="base"?focusConflict:null}
              cut={cut} onCutPoint={p => { if (!saving) {invalidatePreview();setCut(old => ({...old,current:[...old.current,p]}));} }} preview={preview} />
            <Stack spacing={.5} sx={{position:"absolute",top:8,left:8,zIndex:5,width:360,
              maxWidth:"calc(100% - 16px)",pointerEvents:"none"}}>
              <Paper elevation={4} sx={{p:.5,border:"1px solid",borderColor:"divider",borderRadius:1,
                bgcolor:"background.paper",backgroundImage:"none"}}>
                <Box sx={{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:.5}}>
            {[
              ["Área base",formatArea(areaTotal),"text.primary"],
              ["Planejada",loadingPlantios?"...":plantiosFailed?"—":formatArea(planned),"primary.main"],
              ["Executado",loadingPlantios?"...":plantiosFailed?"—":formatArea(actual),"success.main"],
              ["Falta plantar",loadingPlantios?"...":plantiosFailed?"—":formatArea(remaining),"text.primary"],
            ].map(([label,value,color])=><Box key={label} title={label+": "+(value==="..."?"Consultando":value==="—"?"Indisponível":value)}
              sx={{minWidth:0,border:"1px solid",borderColor:"divider",borderRadius:0,px:.4,py:.5,textAlign:"center",bgcolor:"background.default"}}>
              <Typography component="div" sx={{fontSize:10,lineHeight:1.25,color:"text.secondary",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{label}</Typography>
              <Typography component="div" sx={{fontSize:"clamp(9px,.7vw,11px)",lineHeight:1.5,fontWeight:700,color,fontVariantNumeric:"tabular-nums",
                overflowWrap:"anywhere"}}>{value}</Typography>
            </Box>)}
          </Box>
              </Paper>
              {!isWorking&&!loadingPlantios&&!plantiosFailed&&(mode==="base"?selectedRows.length>0:selectedPlantios.length>0)&&
                <Paper elevation={4} sx={{p:.65,border:"1px solid",borderColor:"divider",borderRadius:1,
                  bgcolor:"background.paper",backgroundImage:"none"}}>
                  <Stack spacing={.5}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={.5}>
                      <Typography role="status" variant="caption" fontWeight={700} sx={{minWidth:0}}>
                        {mode==="base"?
                          (selectedRows.length===1?selectedRows[0].id_talhao:selectedRows.length+" talhões selecionados"):
                          (active?active.id_talhao:selectedPlantios.length+" talhões selecionados")}
                      </Typography>
                      <Button color="error" variant="outlined" size="small" startIcon={<ClearAllRoundedIcon sx={{fontSize:"15px !important"}}/>}
                        onClick={()=>mode==="base"?setSelected([]):setSelectedPlantioIds([])}
                        sx={{pointerEvents:"auto",minHeight:25,py:0,px:.65,fontSize:10,whiteSpace:"nowrap",flexShrink:0,
                          "& .MuiButton-startIcon":{mr:.4,ml:0}}}>Limpar seleção</Button>
                    </Stack>
                    <Box sx={{display:"grid",gridTemplateColumns:mode==="executado"?"repeat(3,minmax(0,1fr))":"minmax(0,1fr)",gap:.5}}>
                      {[
                        [mode==="base"?"Área selecionada":"Área planejada",mode==="base"?selectedArea:selectedProgress.planned,"primary.main"],
                        ...(mode==="executado"?[["Executada",selectedProgress.executed,"success.main"],["Falta plantar",selectedProgress.remaining,"text.primary"]]:[]),
                      ].map(([label,value,color])=><Box key={label} title={label+": "+formatArea(value)}
                        sx={{border:"1px solid",borderColor:"divider",bgcolor:"background.default",px:.4,py:.3,textAlign:"center",minWidth:0}}>
                        <Typography component="div" sx={{fontSize:10,lineHeight:1.25,color:"text.secondary"}}>{label}</Typography>
                        <Typography component="div" fontWeight={700} color={color} sx={{fontSize:11,lineHeight:1.4,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere"}}>{formatArea(value)}</Typography>
                      </Box>)}
                    </Box>
                    {active&&(canSplitPlantio||(catalog.permissions.edit&&!active.finalizado_colheita&&toPath(active.map_geo_points).length>=3))&&
                      <Stack direction="row" gap={.5} flexWrap="wrap" sx={{pointerEvents:"auto"}}>
                        {catalog.permissions.edit&&!active.finalizado_colheita&&toPath(active.map_geo_points).length>=3&&
                          <Button variant="contained" size="small" onClick={beginEdit} startIcon={<EditOutlinedIcon/>}
                            sx={{flex:1,minHeight:28,py:.25,px:.75,fontSize:11,whiteSpace:"nowrap"}}>Editar desenho</Button>}
                        {canSplitPlantio&&<Button variant="contained" color="secondary" size="small" onClick={()=>startCut(active)} startIcon={<ContentCutOutlinedIcon/>}
                          sx={{flex:1,minHeight:28,py:.25,px:.75,fontSize:11,whiteSpace:"nowrap"}}>Subdividir</Button>}
                      </Stack>}
                  </Stack>
                </Paper>}
            </Stack>
            </>}
          </Paper>
      <Paper variant="outlined" sx={{gridArea:"list",p:1.25,minWidth:0,minHeight:0,height:{lg:"100%"},maxHeight:{xs:640,lg:"none"},boxSizing:"border-box",overflowY:"auto",backgroundColor:theme=>theme.palette.mode==="dark"?"#132b3d":"#f3f7fa",backgroundImage:"none"}}>
        {loadingCatalog || loadingBase ? <Stack spacing={1} alignItems="center" py={3}><CircularProgress size={24}/><Typography color="text.secondary">Carregando talhões...</Typography></Stack> : catalogFailed || baseFailed || !projeto_id ? <Typography color="text.secondary" textAlign="center" py={2}>A listagem será exibida após carregar o projeto.</Typography> : <>
            {loadingPlantios && mode!=="base" ? <Stack role="status" spacing={2} alignItems="center" py={3}><CircularProgress size={26} /><Typography color="text.secondary">Consultando plantios da safra e ciclo...</Typography></Stack> : edit ? <Stack spacing={1}>
              <Typography variant="h5">Editar {edit.kind==="base"?edit.row.id_talhao:active?.id_talhao}</Typography>
              <Alert severity="info">Arraste os vértices para mover e os pontos intermediários para adicionar. Para excluir, dê duplo clique no vértice ou selecione-o com um clique e pressione Delete/Backspace. O botão direito também funciona.</Alert>
              <PolygonKmlImport key={edit.kind+":"+edit.id} plotName={edit.row.id_talhao}
                upload={file=>plannerApi.importKml(file,edit.kind==="base"?"base":"plantio")}
                onApply={applyImportedPolygon} errorMessage={errorMessage} disabled={saving}/>
              {edit.imported&&<Alert severity="info">Novo contorno importado. Revise a área sugerida e salve para confirmar.</Alert>}
              <Typography>{editPath.length} vértices</Typography>
              {edit.kind==="base"?<>
                <Alert severity="info">O contorno e a área oficial do talhão base podem ser atualizados. Os plantios existentes não serão alterados.</Alert>
                {basePreview?.error?<Alert severity="error">{basePreview.error}</Alert>:basePreview?<>
                  <Typography variant="body2">Geometria anterior: {basePreview.area_anterior_m2==null?"Sem geometria válida":formatArea(basePreview.area_anterior_m2/10000)} · Nova: {formatArea(basePreview.area_nova_m2/10000)}</Typography>
                  <Alert severity={basePreview.conflitos.length?"error":"success"}>{basePreview.conflitos.length?basePreview.conflitos.map(c=>c.talhoes[1].nome+" ("+c.area_m2.toLocaleString("pt-BR")+" m²)").join(" · "):"Sem sobreposição no contorno."}</Alert>
                  {!!basePreview.invalidos.length&&<Alert severity="warning">Talhões sem geometria válida não foram verificados.</Alert>}
                  <Button color="warning" variant="outlined" disabled={saving||!basePreview.conflitos.length} onClick={trimBase}>Remover sobreposições (prévia)</Button>
                </>:<Typography variant="caption">{editPath.length<3?"Importe um KML para cadastrar o contorno.":"Validando contorno..."}</Typography>}
              </>:<FormControl size="small"><InputLabel sx={compactLabelSx}>Atualizar área</InputLabel>
                <PlannerSelect label="Atualizar área" value={areaMode} onChange={e=>changeAreaMode(e.target.value)} disabled={saving}>
                  <MenuItem value="none">Somente geometria</MenuItem><MenuItem value="planned">Área planejada</MenuItem>
                  {active?.inicializado_plantio && <MenuItem value="planted">Área plantada</MenuItem>}
                </PlannerSelect>
              </FormControl>}
              {edit.kind!=="base" && (basePreview?.error ? <Alert severity="error">{basePreview.error}</Alert> :
                !basePreview ? <Typography variant="caption">Calculando área do contorno...</Typography> : null)}
              {(edit.kind==="base" || areaMode!=="none") && <Stack spacing={.75}>
                <Typography variant="body2" color="text.secondary">Área cadastrada: {formatArea(originalEditArea)}</Typography>
                <TextField size="small" fullWidth label={edit.kind==="base"?"Área oficial (ha)":areaMode==="planned"?"Área planejada (ha)":"Área plantada (ha)"}
                  value={editArea} onChange={e=>setEditArea(e.target.value)} disabled={saving}
                  inputProps={{inputMode:"decimal"}} error={!areaValid}
                  helperText={!areaValid?"Informe uma área positiva com até duas casas decimais.":"Informe a área que será salva."}/>
                <Typography variant="body2" color="text.secondary">Área sugerida pelo desenho: {suggestedArea==null?"Calculando...":formatArea(suggestedArea)}</Typography>
                <Button size="small" variant="outlined" disabled={saving||suggestedArea==null||suggestedArea<=0||suggestedArea>(edit.kind==="base"?9999.99:999999.99)}
                  onClick={()=>setEditArea(Number(suggestedArea).toFixed(2))}>Usar área sugerida</Button>
              </Stack>}
              <Button onClick={restoreEdit} disabled={saving}>Restaurar desenho de referência</Button>
              <Button variant="contained" onClick={edit.kind==="base"?saveBase:saveEdit} disabled={saving || !areaValid || editPath.length<3 || !basePreview || basePreview.error || (edit.kind==="base"&&basePreview.conflitos.length>0)}>Salvar desenho</Button>
              <Button onClick={()=>setEdit(null)} disabled={saving}>Cancelar</Button>
            </Stack> : cut ? <Stack spacing={1}>
              <Typography variant="h5">{cut.plantio_id?"Subdividir plantio":"Dividir talhão"} · {cut.originName}</Typography>
              <Alert severity="info">Clique no mapa para marcar os pontos numerados. Comece e termine fora do contorno, atravessando o talhão. Adicione outras linhas para gerar mais partes.</Alert>
              <Typography>{cut.lines.length} linhas concluídas · {cut.current.length} pontos na linha atual</Typography>
              <Button disabled={saving || cut.current.length<2} onClick={()=>{invalidatePreview();setCut(old=>({...old,lines:[...old.lines,old.current],current:[]}));}}>Concluir linha / novo corte</Button>
              <Button disabled={saving || (!cut.current.length && !cut.lines.length)} onClick={()=>{invalidatePreview();setCut(old=>old.current.length ? {...old,current:old.current.slice(0,-1)} : {...old,lines:old.lines.slice(0,-1),current:old.lines[old.lines.length-1].slice(0,-1)});}}>Desfazer último ponto</Button>
              <Button disabled={saving || (!cut.current.length && !cut.lines.length)} onClick={()=>{invalidatePreview();setCut(old=>({...old,current:[],lines:[]}));}}>Limpar linhas</Button>
              <Button variant="outlined" disabled={saving || !lines.length || cut.current.length===1} onClick={simulateCut}>Simular divisão</Button>
              {splitInfo&&<>
                <Alert severity="info">Selecione a parte que continuará com o nome {splitInfo.origem.id_talhao}. A área oficial planejada será distribuída proporcionalmente, sem alterar o mapa base.{sourcePlantio&&" O plantio original mantém o histórico; as novas partes começam com área plantada zero."}</Alert>
                {sourcePlantio&&<TextField label="Motivo da subdivisão" size="small" value={splitReason} disabled={saving}
                  onChange={e=>setSplitReason(e.target.value)} inputProps={{maxLength:250}}/>}
                {parts.map((p,i)=><Box key={i} sx={{border:"1px solid",borderColor:i===retained?"primary.main":"divider",borderRadius:1,p:1}}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} mb={1}>
                    <Typography fontWeight={700}>Parte {i+1} · {p.id_talhao}</Typography>
                    <Button size="small" variant={i===retained?"contained":"outlined"} disabled={saving} onClick={()=>chooseRetained(i)}>{i===retained?"Original":"Manter original"}</Button>
                  </Stack>
                  <Box sx={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:.5,mb:1}}>
                    {[["Planejada",p.area],["Geométrica",p.geoArea]].map(([label,value])=><Box key={label} sx={{border:"1px solid",borderColor:"divider",p:.5,textAlign:"center"}}>
                      <Typography variant="caption" color="text.secondary">{label}</Typography><Typography fontWeight={700} variant="body2">{formatArea(value)}</Typography>
                    </Box>)}
                  </Box>
                  <Typography variant="caption" display="block" mb={1}>ID único: {projeto?.id_d}{p.id_talhao}</Typography>
                  {i===retained&&sourcePlantio?<Typography variant="body2" color="text.secondary">{sourcePlantio.cultura||"Sem cultura"} · {sourcePlantio.variedade||"Sem variedade"} (preservadas)</Typography>:varietyFields(p,patch=>setPart(i,patch))}
                  {i===retained&&sourcePlantio&&(actualInputRequired?
                    <TextField fullWidth size="small" label="Área plantada mantida (ha)" type="number" value={keptActual}
                      onChange={e=>setKeptActual(e.target.value)} disabled={saving} error={!validActual}
                      helperText={"Original: "+formatArea(originalActual)+". Informe a área efetivamente plantada que permanece."}
                      inputProps={{min:0,max:Math.min(originalActual,keptPlanned),step:.01}} sx={{mt:1}}/>:
                    <Typography variant="caption" display="block" mt={1}>Área plantada mantida: {formatArea(sourcePlantio.finalizado_plantio?p.suggestedActual:0)}</Typography>)}
                </Box>)}
                <Typography fontWeight={700}>Área planejada total: {formatArea(totalSplitPlanned)}</Typography>
                {sourcePlantio&&<Typography variant="caption" color="text.secondary">Área plantada anterior: {formatArea(originalActual)}. As ramificações iniciam em zero.</Typography>}
              </>}
              <Button variant="contained" disabled={saving||!validParts} onClick={confirmSplit}>Confirmar divisão</Button>
              <Button disabled={saving} onClick={clearCut}>Cancelar</Button>
            </Stack> : <Stack spacing={1}>
              {mode === "base" && <>
              <Typography variant="h5" fontWeight="bold">Talhões do projeto ({base.length})</Typography>
              <Button variant="outlined" color={diagnostic?.conflitos.length?"error":"primary"} disabled={isWorking} onClick={diagnoseBase}>{diagnosing?"Verificando...":"Verificar sobreposições"}</Button>
              {diagnostic&&<Stack spacing={.5}>
                <Alert severity={diagnostic.conflitos.length?"error":diagnostic.invalidos.length?"warning":"success"}>{diagnostic.conflitos.length} conflito(s) acima de {diagnostic.tolerancia_m2} m².</Alert>
                {!!diagnostic.invalidos.length&&<Alert severity="warning">Não verificados: {diagnostic.invalidos.map(t=>t.nome).join(", ")}</Alert>}
                {diagnostic.conflitos.map((c,i)=><Box key={i} sx={{border:"1px solid",borderColor:"error.main",borderRadius:1,p:.75}}>
                  <Typography fontWeight={700} variant="body2">{c.talhoes.map(t=>t.nome).join(" × ")}</Typography>
                  <Typography variant="caption">{c.area_m2.toLocaleString("pt-BR")} m² · {formatArea(c.area_m2/10000)}</Typography>
                  <Stack direction="row" flexWrap="wrap" gap={.5}>
                    <Button size="small" onClick={()=>setFocusConflict({...c})}>Localizar</Button>
                    {catalog.permissions.edit_base&&c.talhoes.map(t=><Button key={t.id} size="small" onClick={()=>beginBaseEdit(base.find(b=>b.id===t.id))}>Editar {t.nome}</Button>)}
                  </Stack>
                </Box>)}
                <Button size="small" onClick={()=>{setDiagnostic(null);setFocusConflict(null);}}>Ocultar conflitos</Button>
              </Stack>}
              <Typography color="text.secondary" sx={{fontWeight:600}}>{selectedRows.length} selecionados · {formatArea(selectedArea)}</Typography>
              <Button variant="outlined" fullWidth onClick={toggleAll}
                disabled={plantiosFailed || loadingPlantios || !ready || isWorking || !selectableIds.length}
                startIcon={allSelected ? <CheckBoxOutlinedIcon /> : selectedRows.length ? <IndeterminateCheckBoxOutlinedIcon /> : <CheckBoxOutlineBlankIcon />}>
                {allSelected ? "Desmarcar todos" : `Selecionar todos (${selectableIds.length})`}
              </Button>
              <Box sx={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:1}}>
              <Button variant="contained" onClick={startCreate} disabled={plantiosFailed || loadingPlantios || !ready || !validSelected || !catalog.permissions.create || mode==="executado"}>Novo plantio</Button>
              <Button variant="outlined" onClick={()=>startCut()} disabled={plantiosFailed || loadingPlantios || !ready || !canSplitBase || !catalog.permissions.split || mode==="executado"}>Dividir talhão</Button>
              </Box>
              {base.length>0 && <Typography variant="caption" color="text.secondary">{selectableIds.length} disponíveis para seleção. Talhões sem polígono podem ser planejados, mas não divididos. Talhões ocupados ficam de fora.</Typography>}
              <Divider />
              {!base.length && <Typography variant="caption" color="text.secondary">Nenhum talhão base cadastrado neste projeto.</Typography>}
              <PlotGrid minCardWidth={148}>
              {base.map(t => <BasePlotCard key={t.id} row={t} selected={selected.includes(t.id)} occupied={occupied.has(t.id)}
                disabled={isWorking || loadingPlantios || plantiosFailed || !ready || !selectableSet.has(t.id) || mode==="executado"}
                onChange={()=>select(t.id)} onEdit={catalog.permissions.edit_base&&!isWorking&&!t.talhao_origem_id?()=>beginBaseEdit(t):null} />)}
              </PlotGrid>
              </>}
              {mode !== "base" && <>
              <Typography variant="h5" fontWeight="bold">{mode === "executado" ? "Acompanhamento de plantios" : "Plantios"} ({visiblePlantios.length})</Typography>
              {!plantiosFailed && visiblePlantios.length === 0 && <Alert severity="info">{!ready ? "Selecione a safra e o ciclo." : hasFilters ? "Nenhum plantio corresponde aos filtros." : mode === "executado" ? "Nenhum plantio cadastrado nesta safra e ciclo." : "Nenhum plantio cadastrado nesta safra e ciclo. Acesse Mapa base para criar plantios."}</Alert>}
              {mode === "planejamento" && <Typography variant="caption" color="text.secondary">Para criar plantios ou dividir talhões disponíveis, acesse Mapa base.</Typography>}
              {mode === "executado" && <Stack spacing={.5}><Typography variant="body2" color="text.secondary">{progress.done} concluídos · {progress.doing} em plantio · {progress.pending} a plantar</Typography><Box sx={{height:6,borderRadius:2,bgcolor:"action.disabledBackground",overflow:"hidden"}}><Box sx={{height:"100%",width:Math.min(100,progress.percent)+"%",bgcolor:"success.main"}}/></Box><Typography variant="caption" color="text.secondary">{progress.percent.toLocaleString("pt-BR",{maximumFractionDigits:1})}% da área planejada registrada como executada</Typography></Stack>}
              <PlotGrid minCardWidth={174}>
              {visiblePlantios.map(p=><PlantioCard key={p.id} row={p} mode={mode} selected={selectedPlantioSet.has(p.id)}
                disabled={isWorking || loadingPlantios || plantiosFailed} onClick={()=>selectPlantio(p.id)} />)}
              </PlotGrid>
              </>}
            </Stack>}
            {saving && <CircularProgress size={24} sx={{mt:2}}/>}
        </>}
      </Paper>
    </WorkspaceLayout>
    <Dialog open={dialog} onClose={()=>!saving&&setDialog(false)} maxWidth="md" fullWidth>
      <DialogTitle>Novo planejamento · {entries.length} talhões</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{mb:2}}>{error}</Alert>}
        <Stack spacing={2} pt={1}>
          <Stack direction={{xs:"column",md:"row"}} spacing={1}>
            <Choice label="Cultura em lote" name="cultura" emptyLabel="Sem Cultura" showEmpty items={catalog.culturas} value={culture} onChange={v=>{setCulture(v);setVariety("");}} disabled={saving}/>
            <Choice label="Variedade em lote" name="variedade" emptyLabel="Sem Variedade" showEmpty items={variants(culture)} value={variety} onChange={setVariety} disabled={saving || !culture}/>
            <Button onClick={applyVariety} disabled={saving || (!!culture && !variety)}>Aplicar a todos</Button>
          </Stack>
          {entries.map(e=><Box key={e.talhao_id} sx={{display:"grid",gridTemplateColumns:{xs:"1fr",md:"80px 1fr 140px"},alignItems:"center",gap:1}}>
            <Typography fontWeight="bold">{e.name}</Typography>{varietyFields(e,patch=>setEntry(e.talhao_id,patch),true)}
            <TextField label="Área (ha)" size="small" type="number" inputProps={{min:0.01,step:0.01}} value={e.area_planejamento_plantio} disabled={saving}
              onChange={event=>setEntry(e.talhao_id,{area_planejamento_plantio:event.target.value})}/>
          </Box>)}
          <Typography fontWeight="bold">Área planejada: {formatArea(entries.reduce((s,e)=>s+Number(e.area_planejamento_plantio || 0),0))}</Typography>
        </Stack>
      </DialogContent>
      <DialogActions><Button disabled={saving} onClick={()=>setDialog(false)}>Cancelar</Button>
        <Button variant="contained" disabled={saving || !entries.length || entries.some(e=>(!!e.cultura_id && !e.variedade_id) || !(Number(e.area_planejamento_plantio)>0))} onClick={create}>Criar plantios</Button></DialogActions>
    </Dialog>
  </Box>;
}
