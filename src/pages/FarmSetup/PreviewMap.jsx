import { useEffect, useMemo, useState } from "react";
import { Alert, Box, CircularProgress } from "@mui/material";
import { GoogleMap, PolygonF, MarkerF, useJsApiLoader } from "@react-google-maps/api";
import { toPath } from "../../components/planner/geometry";

const style = { width: "100%", height: "100%" };
const options = { mapTypeId: "satellite", mapTypeControl: false, streetViewControl: false, clickableIcons: false };
const center = { lat: -5, lng: -48 };
function LoadedMap({ rows, selected, onSelect }) {
  const { isLoaded, loadError } = useJsApiLoader({ id: "google-map-script", googleMapsApiKey: process.env.REACT_APP_GOOGLE_MAPS_KEY });
  const [map, setMap] = useState(null);
  const polygons = useMemo(() => rows.map(r => ({ ...r, path: toPath(r.points) })).filter(r => r.path.length >= 3), [rows]);
  useEffect(() => {
    if (!map || !isLoaded || !polygons.length) return;
    const bounds = new window.google.maps.LatLngBounds();
    polygons.forEach(r => r.path.forEach(p => bounds.extend(p)));
    map.fitBounds(bounds, 36);
  }, [map, isLoaded, polygons]);
  useEffect(() => {
    if (!map || !isLoaded || !selected) return;
    const row = polygons.find(r => r.key === selected);
    if (row) {
      const bounds = new window.google.maps.LatLngBounds();
      row.path.forEach(p => bounds.extend(p));
      map.fitBounds(bounds, 48);
    }
  }, [map, isLoaded, polygons, selected]);
  if (loadError) return <Alert severity="warning">Não foi possível carregar o mapa. A revisão dos dados permanece disponível.</Alert>;
  if (!isLoaded) return <Box p={3} textAlign="center"><CircularProgress size={28}/></Box>;
  return <GoogleMap mapContainerStyle={style} center={center} zoom={5} options={options} onLoad={setMap} onUnmount={() => setMap(null)}>
    {polygons.map(r => <PolygonF key={r.key} path={r.path} options={{ fillColor: r.key === selected ? "#ffb52e" : "#47bf79", fillOpacity: .45, strokeColor: "#fff", strokeWeight: r.key === selected ? 3 : 1.5 }} onClick={() => onSelect(r.key)}/>)}
    {polygons.map(r => <MarkerF key={r.key} position={r.geometricCenter || r.path.reduce((p, v) => ({lat: p.lat + v.lat/r.path.length, lng: p.lng + v.lng/r.path.length}), {lat:0,lng:0})} label={{text:r.plot || "Sem nome",color:"#fff",fontWeight:"bold"}} icon={{path:window.google.maps.SymbolPath.CIRCLE,scale:0}} onClick={() => onSelect(r.key)}/>)}
  </GoogleMap>;
}

export default function PreviewMap(props) {
  if (!props.rows.some(r => r.points?.length)) return <Alert severity="info">Nenhuma geometria no lote. Os talhões podem ser cadastrados e planejados sem mapa.</Alert>;
  if (!process.env.REACT_APP_GOOGLE_MAPS_KEY) return <Alert severity="warning">Chave do Google Maps não configurada. A validação das geometrias continua no backend.</Alert>;
  return <Box sx={{ height: {xs:260, md:420}, borderRadius:2, overflow:"hidden", border:"1px solid", borderColor:"divider" }}><LoadedMap {...props}/></Box>;
}
