import { useEffect, useRef, useState } from "react";
import { GoogleMap, PolygonF, PolylineF, MarkerF, useJsApiLoader } from "@react-google-maps/api";
import { Alert, Box, CircularProgress } from "@mui/material";
import { toPath } from "./geometry";

const mapStyle = { width: "100%", height: "100%", minHeight: 520 };
const fallbackCenter = { lat: -5, lng: -48 };
const options = { mapTypeId: "satellite", streetViewControl: false, fullscreenControl: true, clickableIcons: false };

function centerOf(row) {
  const center = row.map_centro_id;
  const lat = Number(center?.lat ?? center?.latitude);
  const lng = Number(center?.lng ?? center?.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

function EditablePolygon({ initialPath, onChange }) {
  const ref = useRef(null);
  const callback = useRef(onChange);
  const listeners = useRef([]);
  const start = useRef(initialPath);
  callback.current = onChange;
  const cleanup = () => {
    listeners.current.forEach(listener => listener.remove());
    listeners.current = [];
    ref.current = null;
  };
  const load = poly => {
    cleanup();
    ref.current = poly;
    const path = poly.getPath();
    const changed = () => callback.current(path.getArray().map(p => ({ lat: p.lat(), lng: p.lng() })));
    listeners.current = ["set_at", "insert_at", "remove_at"].map(event => path.addListener(event, changed));
  };
  return <PolygonF path={start.current} onLoad={load} onUnmount={cleanup}
    options={{ editable: true, draggable: false, strokeColor: "#fff", strokeWeight: 3, fillColor: "#45a772", fillOpacity: .45, zIndex: 30 }}
    onRightClick={e => {
      const path = ref.current?.getPath();
      if (path && Number.isInteger(e.vertex) && path.getLength() > 3) path.removeAt(e.vertex);
    }} />;
}

export default function PlannerMap({ base, plantios, projeto, mode, selection, onSelect, activePlantio, onPlantio,
  edit, onEditPath, cut, onCutPoint, preview }) {
  const { isLoaded, loadError } = useJsApiLoader({ id: "google-map-script", googleMapsApiKey: process.env.REACT_APP_GOOGLE_MAPS_KEY });
  const [map, setMap] = useState(null);
  useEffect(() => {
    if (!map || !isLoaded) return;
    const bounds = new window.google.maps.LatLngBounds();
    const rows = base.length ? base : plantios;
    rows.forEach(r => toPath(r.map_geo_points).forEach(p => bounds.extend(p)));
    if (!bounds.isEmpty()) map.fitBounds(bounds, 35);
    else {
      const center = centerOf(projeto || {});
      if (center) map.setCenter(center);
      map.setZoom(Number(projeto?.map_zoom) || 13);
    }
  }, [map, isLoaded, projeto?.id, base, plantios]); // data refresh and project changes only
  if (loadError) return <Alert severity="error">Não foi possível carregar o Google Maps.</Alert>;
  if (!isLoaded) return <Box sx={{ minHeight: 520, display: "grid", placeItems: "center" }}><CircularProgress /></Box>;
  const displayed = mode === "executado" ? plantios.filter(p => p.inicializado_plantio || p.finalizado_plantio || p.finalizado_colheita) : mode === "base" ? [] : plantios;
  return <GoogleMap mapContainerStyle={mapStyle} center={centerOf(projeto || {}) || fallbackCenter} zoom={13}
    onLoad={setMap} onUnmount={() => setMap(null)} options={{ ...options, draggableCursor: cut ? "crosshair" : undefined }}
    onClick={e => cut && e.latLng && onCutPoint({ lat: e.latLng.lat(), lng: e.latLng.lng() })}>
    {base.map(t => {
      const path = toPath(t.map_geo_points);
      if (path.length < 3) return null;
      const selected = selection.includes(t.id);
      return <PolygonF key={"base-" + t.id} path={path}
        options={{ fillColor: selected ? "#7bc8ff" : "#c0c6ce", fillOpacity: selected ? .4 : .14,
          strokeColor: selected ? "#64b5f6" : "#fff", strokeWeight: selected ? 3 : 1.5, clickable: !edit && !cut, zIndex: 1 }}
        onClick={() => onSelect(t.id)} />;
    })}
    {displayed.map(p => {
      if (edit?.id === p.id) return null;
      const path = toPath(p.map_geo_points);
      if (path.length < 3) return null;
      return <PolygonF key={"plantio-" + p.id} path={path} options={{
        fillColor: p.cor || "#50a773", fillOpacity: .46, strokeColor: activePlantio === p.id ? "#fff" : (p.cor || "#50a773"),
        strokeWeight: activePlantio === p.id ? 4 : 2, clickable: !edit && !cut, zIndex: 5,
      }} onClick={() => onPlantio(p.id)} />;
    })}
    {!cut && !edit && base.map(t => {
      const pos = centerOf(t);
      if (!pos) return null;
      return <MarkerF key={"label-"+t.id} position={pos} label={{ text: t.id_talhao, color: "#fff", fontWeight: "bold", fontSize: "12px" }}
        icon={{ path: window.google.maps.SymbolPath.CIRCLE, scale: 0 }} onClick={() => onSelect(t.id)} />;
    })}
    {edit && <EditablePolygon key={edit.key} initialPath={edit.path} onChange={onEditPath} />}
    {cut && [...cut.lines, cut.current].filter(l => l.length).map((path,i) =>
      <PolylineF key={i} path={path} options={{ strokeColor: "#fff", strokeWeight: 3, clickable: false, zIndex: 40 }} />)}
    {preview.map((p,i) => <PolygonF key={"preview-"+i} path={toPath(p.map_geo_points)}
      options={{ fillColor: ["#44a66c","#e1b84f","#4f9fc9","#ba80c7"][i%4], fillOpacity: .6, strokeColor: "#fff", strokeWeight: 2, clickable: false, zIndex: 20 }} />)}
    {preview.map((p,i) => centerOf(p) && <MarkerF key={"preview-marker-"+i} position={centerOf(p)}
      label={{ text: String(i+1), fontWeight: "bold", color: "#fff" }} icon={{ path: window.google.maps.SymbolPath.CIRCLE, scale: 11, fillColor: "#244c3a", fillOpacity: 1, strokeColor: "#fff", strokeWeight: 1 }} />)}
  </GoogleMap>;
}
