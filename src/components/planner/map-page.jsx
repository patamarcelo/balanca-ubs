import { useEffect, useMemo, useRef, useState } from "react";
import { GoogleMap, PolygonF, PolylineF, MarkerF, OverlayViewF, useJsApiLoader } from "@react-google-maps/api";
import { Alert, Box, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import { MapLoading } from "./loading";
import { toPath } from "./geometry";
import { cultureColor } from "./progress";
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
    // PolygonF reapplies the path prop after onLoad, replacing the MVCArray.
    // Initialize it here instead so the editable path and its listeners stay together.
    ref.current = poly;
    poly.setPath(start.current);
    const path = poly.getPath();
    const changed = () => {
      const next = path.getArray().map(p => ({ lat: p.lat(), lng: p.lng() }));
      setPoints(next);
      callback.current(next);
    };
    listeners.current = [
      path.addListener("set_at", index => { selectVertex(index); changed(); }),
      path.addListener("insert_at", index => { selectVertex(index); changed(); }),
      path.addListener("remove_at", () => { selectVertex(null); changed(); }),
    ];
  };
  const polygonOptions = useMemo(() => ({ editable: true, draggable: false, strokeColor: "#fff",
    strokeWeight: 3, fillColor, fillOpacity: .45, zIndex: 30 }), [fillColor]);
  return <>
    <PolygonF onLoad={load} onUnmount={cleanup}
      options={polygonOptions}
      onMouseDown={e => selectVertex(Number.isInteger(e.vertex) ? e.vertex : null)}
      onClick={e => {
        // A drag can finish with a click that has no vertex metadata.
        // Keep the selection established by the MVCArray set_at event.
        if (Number.isInteger(e.vertex)) selectVertex(e.vertex);
      }}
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

// GeoJSON uses longitude/latitude. Preserve holes and multipart intersections.
function overlapPaths(geometry) {
  if (!geometry) return [];
  if (geometry.type==="GeometryCollection") return geometry.geometries.flatMap(overlapPaths);
  const polygons = geometry.type==="Polygon"?[geometry.coordinates]:geometry.type==="MultiPolygon"?geometry.coordinates:[];
  return polygons.map(rings=>rings.map(ring=>ring.map(([lng,lat])=>({lat,lng}))));
}

export default function PlannerMap({ base, plantios, mapRows, projeto, mode, onSelect, onPlantio,
  edit, onEditPath, cut, onCutPoint, preview, loadingPlantios = false, conflicts = [], focusConflict = null }) {
  const { isLoaded, loadError } = useJsApiLoader({ id: "google-map-script", googleMapsApiKey: process.env.REACT_APP_GOOGLE_MAPS_KEY });
  const [map, setMap] = useState(null);
  const [zoom, setZoom] = useState(13);
  const [tilesReady, setTilesReady] = useState(false);
  const [slowTiles, setSlowTiles] = useState(false);
  const viewportReady = useRef(false);
  const fittedPlantios = useRef(false);
  const focusedBaseEdit = useRef(null);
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
  useEffect(() => {
    if (!map || !isLoaded || !focusConflict) return;
    const bounds = new window.google.maps.LatLngBounds();
    overlapPaths(focusConflict.geometria).forEach(rings=>rings.forEach(ring=>ring.forEach(p=>bounds.extend(p))));
    if (!bounds.isEmpty()) map.fitBounds(bounds, 80);
  }, [map,isLoaded,focusConflict]);
  // Fit when entering a base edit or explicitly importing/restoring a KML.
  // Dragging vertices or applying a trim preview must not reset the viewport.
  useEffect(() => {
    if (!edit || (edit.kind !== "base" && !edit.fitToken)) {
      focusedBaseEdit.current = null;
      return;
    }
    if (!map || !isLoaded) return;
    if (focusedBaseEdit.current?.map === map && focusedBaseEdit.current?.id === edit.id && focusedBaseEdit.current?.fitToken === edit.fitToken) return;
    const bounds = new window.google.maps.LatLngBounds();
    edit.path.forEach(point => bounds.extend(point));
    if (bounds.isEmpty()) return;
    focusedBaseEdit.current = { map, id: edit.id, fitToken: edit.fitToken };
    const width = map.getDiv().clientWidth;
    const height = map.getDiv().clientHeight;
    // Leave space for the existing map indicators without sacrificing
    // the whole viewport on smaller screens.
    const horizontal = Math.min(70, Math.max(20, Math.floor(width * .12)));
    const vertical = Math.min(100, Math.max(20, Math.floor(height * .16)));
    map.fitBounds(bounds, {top:vertical,right:horizontal,bottom:horizontal,left:horizontal});
  }, [map, isLoaded, edit]);
  if (loadError) return <Alert severity="error">Não foi possível carregar o Google Maps.</Alert>;
  if (!isLoaded) return <MapLoading label="Carregando Google Maps..." />;
  return <Box sx={{ position:"relative", height:"100%", width:"100%" }} aria-busy={!tilesReady && !slowTiles}>
    <GoogleMap mapContainerStyle={mapStyle} center={initialCenter} zoom={13}
    onLoad={instance=>{setMap(instance);setZoom(instance.getZoom() || 13);}} onUnmount={() => setMap(null)} options={mapOptions}
    onZoomChanged={()=>{if(map) setZoom(map.getZoom() || 13);}}
    onTilesLoaded={() => { if (viewportReady.current) setTilesReady(true); }}
    onClick={e => cut && e.latLng && onCutPoint({ lat: e.latLng.lat(), lng: e.latLng.lng() })}>
    {mapRows.map(row=>{
      if(row.path.length<3 || (edit?.id===row.id && row.kind===(edit.kind==="base"?"base":"plantio")))return null;
      const canClick=!edit&&!cut&&(row.kind==="base"?mode==="base":row.filterMatch);
      return <PolygonF key={row.kind+"-"+row.id} path={row.path} options={{
        fillColor:row.color,fillOpacity:row.opacity,strokeColor:conflicts.some(c=>c.talhoes.some(t=>t.id===row.id))&&row.kind==="base"?"#ffca28":row.strokeColor,
        strokeWeight:row.selected?4:row.kind==="base"?1.5:2,clickable:canClick,zIndex:row.kind==="base"?1:5,
      }} onClick={()=>row.kind==="base"?onSelect(row.id):onPlantio(row.id)}/>;
    })}
    {!cut&&!edit&&mapRows.map(row=>{
      const position=centerOf(row.source);
      if(!position||row.path.length<3)return null;
      if(row.kind==="plantio"&&row.inScope)return <PlotLabel key={"label-plantio-"+row.id} row={row.source} position={position} zoom={zoom}/>;
      return <MarkerF key={"label-"+row.kind+"-"+row.id} position={position}
        label={{text:row.name,color:"#fff",fontWeight:"bold",fontSize:"12px"}}
        icon={{path:window.google.maps.SymbolPath.CIRCLE,scale:0}} clickable={row.kind==="base"?mode==="base":row.filterMatch}
        onClick={()=>row.kind==="base"?onSelect(row.id):onPlantio(row.id)}/>;
    })}
    {conflicts.flatMap((c,i)=>overlapPaths(c.geometria).map((paths,j)=>
      <PolygonF key={`overlap-${i}-${j}`} paths={paths} options={{fillColor:"#ff2020",fillOpacity:.8,strokeColor:"#ff4444",strokeWeight:3,clickable:false,zIndex:50}}/>))}
    {edit && edit.path.length>=3 && <EditablePolygon key={edit.key} initialPath={edit.path} onChange={onEditPath} fillColor={edit.kind==="base"?"#60a5fa":cultureColor(plantios.find(p=>p.id===edit.id)||{}).toLowerCase()==="#ffffff"?"#ffffff":"#45a772"} />}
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
