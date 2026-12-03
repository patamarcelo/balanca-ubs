import { useEffect, useMemo, useRef, useState } from "react";
import { GoogleMap, PolygonF, PolylineF, MarkerF, OverlayViewF, useJsApiLoader } from "@react-google-maps/api";
import { Alert, Box, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import { MapLoading } from "./loading";
import { toPath } from "./geometry";
import { isExecuted, isInProgress, executionColor, cultureColor, hasCulture, hasVariety } from "./progress";
import { PlotLabel } from "./plot-label";

const mapStyle = { width: "100%", height: "100%" };
const fallbackCenter = { lat: -5, lng: -48 };
const options = { mapTypeId: "satellite", mapTypeControl: false, streetViewControl: false, fullscreenControl: true, clickableIcons: false };

function centerOf(row) {
  const center = row.map_centro_id;
  const lat = Number(center?.lat ?? center?.latitude);
  const lng = Number(center?.lng ?? center?.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

function EditablePolygon({ initialPath, onChange, fillColor = "#45a772" }) {
  const ref = useRef(null);
  const callback = useRef(onChange);
  const listeners = useRef([]);
  const start = useRef(initialPath);
  const selectedRef = useRef(null);
  const [selected, setSelected] = useState(null);
  const [points, setPoints] = useState(initialPath);
  const [message, setMessage] = useState("");
  const selectVertex = index => {
    selectedRef.current = index;
    setSelected(index);
    setMessage("");
  };
  callback.current = onChange;
  const cleanup = () => {
    listeners.current.forEach(listener => listener.remove());
    listeners.current = [];
    ref.current = null;
  };
  const removeVertex = index => {
    const path = ref.current?.getPath();
    if (!path || !Number.isInteger(index) || index < 0 || index >= path.getLength()) return;
    if (path.getLength() <= 3) {
      setMessage("O polígono precisa manter pelo menos três vértices.");
      return;
    }
    path.removeAt(index);
    selectVertex(null);
  };
  const removeRef = useRef(removeVertex);
  removeRef.current = removeVertex;
  useEffect(() => {
    const handleKey = event => {
      const target = event.target;
      if (target?.closest?.("input, textarea, select, [contenteditable=true], [role=combobox]")) return;
      if (!["Delete", "Backspace"].includes(event.key) || selectedRef.current === null) return;
      event.preventDefault();
      if (!event.repeat) removeRef.current(selectedRef.current);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);
  const load = poly => {
    cleanup();
    ref.current = poly;
    const path = poly.getPath();
    const changed = () => {
      const next = path.getArray().map(p => ({ lat: p.lat(), lng: p.lng() }));
      setPoints(next);
      callback.current(next);
    };
    listeners.current = [
      path.addListener("set_at", changed),
      path.addListener("insert_at", index => { selectVertex(index); changed(); }),
      path.addListener("remove_at", () => { selectVertex(null); changed(); }),
    ];
  };
  const polygonOptions = useMemo(() => ({ editable: true, draggable: false, strokeColor: "#fff",
    strokeWeight: 3, fillColor, fillOpacity: .45, zIndex: 30 }), [fillColor]);
  return <>
    <PolygonF path={start.current} onLoad={load} onUnmount={cleanup}
      options={polygonOptions}
      onClick={e => selectVertex(Number.isInteger(e.vertex) ? e.vertex : null)}
      onDblClick={e => {
        if (Number.isInteger(e.vertex)) { e.stop?.(); removeVertex(e.vertex); }
      }}
      onRightClick={e => { if (Number.isInteger(e.vertex)) removeVertex(e.vertex); }} />
    {selected !== null && points[selected] && <OverlayViewF position={points[selected]} mapPaneName="floatPane">
      <Box sx={{transform:"translate(-50%,-50%)",width:20,height:20,border:"3px solid #ffca28",
        borderRadius:"50%",boxShadow:"0 0 4px #000",pointerEvents:"none",boxSizing:"border-box"}} />
    </OverlayViewF>}
    {message && points[selected] && <OverlayViewF position={points[selected]} mapPaneName="floatPane">
      <Box role="status" sx={{transform:"translate(-50%,12px)",whiteSpace:"nowrap",bgcolor:"#132b3d",color:"#fff",
        px:1,py:.5,borderRadius:1,fontSize:12,pointerEvents:"none"}}>{message}</Box>
    </OverlayViewF>}
  </>;
}

export default function PlannerMap({ base, plantios, visiblePlantios, filterActive = false, projeto, mode, selection, onSelect, selectedPlantioIds = [], onPlantio,
  edit, onEditPath, cut, onCutPoint, preview, loadingPlantios = false }) {
  const { isLoaded, loadError } = useJsApiLoader({ id: "google-map-script", googleMapsApiKey: process.env.REACT_APP_GOOGLE_MAPS_KEY });
  const [map, setMap] = useState(null);
  const [zoom, setZoom] = useState(13);
  const [tilesReady, setTilesReady] = useState(false);
  const [slowTiles, setSlowTiles] = useState(false);
  const viewportReady = useRef(false);
  const fittedPlantios = useRef(false);
  const initialCenter = useMemo(() => centerOf(projeto || {}) || fallbackCenter, [projeto]);
  const cutting = Boolean(cut);
  const editing = Boolean(edit);
  const mapOptions = useMemo(() => ({ ...options, draggableCursor: cutting ? "crosshair" : undefined, disableDoubleClickZoom: editing || cutting }), [cutting, editing]);
  useEffect(() => {
    if (!map || !isLoaded) return;
    viewportReady.current = false;
    setTilesReady(false);
    setSlowTiles(false);
    const bounds = new window.google.maps.LatLngBounds();
    const rows = base;
    rows.forEach(r => toPath(r.map_geo_points).forEach(p => bounds.extend(p)));
    if (!bounds.isEmpty()) map.fitBounds(bounds, 35);
    else {
      const center = centerOf(projeto || {});
      if (center) map.setCenter(center);
      map.setZoom(Number(projeto?.map_zoom) || 13);
    }
    viewportReady.current = true;
    // Avoid leaving a loader over an otherwise usable map indefinitely.
    const timer = window.setTimeout(() => setSlowTiles(true), 15000);
    return () => { viewportReady.current = false; window.clearTimeout(timer); };
  }, [map, isLoaded, projeto, base]);
  useEffect(() => {
    if (!map || !isLoaded || fittedPlantios.current || base.some(t => toPath(t.map_geo_points).length >= 3)) return;
    const bounds = new window.google.maps.LatLngBounds();
    plantios.forEach(row => toPath(row.map_geo_points).forEach(point => bounds.extend(point)));
    if (!bounds.isEmpty()) { fittedPlantios.current = true; map.fitBounds(bounds, 35); }
  }, [map, isLoaded, base, plantios]);
  if (loadError) return <Alert severity="error">Não foi possível carregar o Google Maps.</Alert>;
  if (!isLoaded) return <MapLoading label="Carregando Google Maps..." />;
  const displayed = mode === "base" ? [] : (visiblePlantios || plantios);
  const selectedPlantioSet = new Set(selectedPlantioIds);
  const coveredBase = new Set((mode==="base"?[]:plantios).flatMap(row => [row.talhao_id, row.talhao_origem_id].filter(Boolean)));
  return <Box sx={{ position:"relative", height:"100%", width:"100%" }} aria-busy={!tilesReady && !slowTiles}>
    <GoogleMap mapContainerStyle={mapStyle} center={initialCenter} zoom={13}
    onLoad={instance=>{setMap(instance);setZoom(instance.getZoom() || 13);}} onUnmount={() => setMap(null)} options={mapOptions}
    onZoomChanged={()=>{if(map) setZoom(map.getZoom() || 13);}}
    onTilesLoaded={() => { if (viewportReady.current) setTilesReady(true); }}
    onClick={e => cut && e.latLng && onCutPoint({ lat: e.latLng.lat(), lng: e.latLng.lng() })}>
    {!filterActive && base.map(t => {
      const path = toPath(t.map_geo_points);
      if (path.length < 3) return null;
      const selected = selection.includes(t.id);
      return <PolygonF key={"base-" + t.id} path={path}
        options={{ fillColor: selected ? "#7bc8ff" : "#c0c6ce", fillOpacity: selected ? .4 : mode === "base" ? .14 : mode === "planejamento" ? .06 : 0,
          strokeColor: selected ? "#64b5f6" : mode === "base" ? "#fff" : "#cbd5e1", strokeOpacity: mode === "executado" ? .35 : 1,
          strokeWeight: selected ? 3 : mode === "base" ? 1.5 : 1, clickable: mode === "base" && !edit && !cut, zIndex: 1 }}
        onClick={() => onSelect(t.id)} />;
    })}
    {displayed.map(p => {
      if (edit?.id === p.id) return null;
      const path = toPath(p.map_geo_points);
      if (path.length < 3) return null;
      const color=mode==="executado"?executionColor(p):cultureColor(p);
      const opacity=(!hasCulture(p)||!hasVariety(p)) ? .3 :mode==="executado"?(!isExecuted(p) ? .24 : isInProgress(p) ? .48 : .7):.46;
      return <PolygonF key={"plantio-" + p.id} path={path} options={{
        fillColor: color, fillOpacity: opacity, strokeColor: selectedPlantioSet.has(p.id) ? "#64b5f6" : color,
        strokeWeight: selectedPlantioSet.has(p.id) ? 4 : 2, clickable: !edit && !cut, zIndex: 5,
      }} onClick={() => onPlantio(p.id)} />;
    })}
    {!cut && !edit && !filterActive && mode !== "executado" && base.map(t => {
      if (coveredBase.has(t.id) || toPath(t.map_geo_points).length < 3) return null;
      const pos = centerOf(t);
      if (!pos) return null;
      return <MarkerF key={"label-"+t.id} position={pos} label={{ text: t.id_talhao, color: "#fff", fontWeight: "bold", fontSize: "12px" }}
        icon={{ path: window.google.maps.SymbolPath.CIRCLE, scale: 0 }} clickable={mode==="base"} onClick={() => onSelect(t.id)} />;
    })}
    {!cut && !edit && displayed.map(row => {
      const position = centerOf(row);
      if (!position || toPath(row.map_geo_points).length < 3) return null;
      return <PlotLabel key={"plantio-label-"+row.id} row={row} position={position} zoom={zoom} />;
    })}
    {edit && <EditablePolygon key={edit.key} initialPath={edit.path} onChange={onEditPath} fillColor={cultureColor(plantios.find(p=>p.id===edit.id)||{}).toLowerCase()==="#ffffff"?"#ffffff":"#45a772"} />}
    {cut && [...cut.lines, cut.current].filter(l => l.length).map((path,i) =>
      <PolylineF key={i} path={path} options={{ strokeColor: "#fff", strokeWeight: 3, clickable: false, zIndex: 40 }} />)}
    {cut && [...cut.lines, cut.current].flatMap((path,lineIndex) => path.map((position,pointIndex) =>
      <OverlayViewF key={`cut-point-${lineIndex}-${pointIndex}`} position={position} mapPaneName="floatPane">
        <Box sx={{transform:"translate(-50%, -50%)",width:23,height:23,display:"grid",placeItems:"center",borderRadius:"50%",
          bgcolor:"#94e2cd",color:"#102b27",border:"2px solid #fff",boxShadow:"0 1px 5px #000",fontSize:12,fontWeight:800,pointerEvents:"none"}}>
          {cut.lines.slice(0,lineIndex).reduce((sum,line)=>sum+line.length,0)+pointIndex+1}
        </Box>
      </OverlayViewF>))}
    {preview.map((p,i) => <PolygonF key={"preview-"+i} path={toPath(p.map_geo_points)}
      options={{ fillColor: ["#44a66c","#e1b84f","#4f9fc9","#ba80c7"][i%4], fillOpacity: .6, strokeColor: "#fff", strokeWeight: 2, clickable: false, zIndex: 20 }} />)}
    {preview.map((p,i) => centerOf(p) && <MarkerF key={"preview-marker-"+i} position={centerOf(p)}
      label={{ text: String(i+1), fontWeight: "bold", color: "#fff" }} icon={{ path: window.google.maps.SymbolPath.CIRCLE, scale: 11, fillColor: "#244c3a", fillOpacity: 1, strokeColor: "#fff", strokeWeight: 1 }} />)}
    </GoogleMap>
    {!tilesReady && !slowTiles && <MapLoading overlay label="Plotando talhões e carregando imagem de satélite..." />}
    {loadingPlantios && <Paper role="status" variant="outlined" sx={{position:"absolute",top:12,left:"50%",transform:"translateX(-50%)",zIndex:4,p:1,pointerEvents:"none",maxWidth:"90%"}}><Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={18}/><Typography variant="body2">Atualizando plantios...</Typography></Stack></Paper>}
    {!tilesReady && slowTiles && <Alert severity="info" sx={{position:"absolute", bottom:40, left:12, right:12, zIndex:2, pointerEvents:"none"}}>
      A imagem de satélite está demorando para carregar. O mapa continua disponível.
    </Alert>}
  </Box>;
}
