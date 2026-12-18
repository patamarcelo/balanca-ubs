import { useEffect, useMemo, useState } from "react";
import { GoogleMap, PolygonF, MarkerF, useJsApiLoader } from "@react-google-maps/api";
import { Alert, Box } from "@mui/material";
import { MapLoading } from "../loading";
import { validPolygon } from "./rows";

const style={width:"100%",height:"100%"};
const center={lat:-5,lng:-48};
const options={mapTypeId:"satellite",mapTypeControl:false,streetViewControl:false,fullscreenControl:true,clickableIcons:false};
function fit(map, rows){
  if(!map||!rows.length)return;
  const bounds=new window.google.maps.LatLngBounds();
  rows.forEach(row=>row.path.forEach(p=>bounds.extend(p)));
  if(!bounds.isEmpty())map.fitBounds(bounds,35);
}
function labelCenter(row){
  const lat=Number(row.center?.lat??row.center?.latitude),lng=Number(row.center?.lng??row.center?.longitude);
  if(row.center&&Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180)return {lat,lng};
  return row.path.reduce((a,p)=>({lat:a.lat+p.lat/row.path.length,lng:a.lng+p.lng/row.path.length}),{lat:0,lng:0});
}
export default function ConsolidatedMap({rows,excluded,focus,onToggle}){
  const {isLoaded,loadError}=useJsApiLoader({id:"google-map-script",googleMapsApiKey:process.env.REACT_APP_GOOGLE_MAPS_KEY});
  const [map,setMap]=useState(null),[zoom,setZoom]=useState(5);
  const polygons=useMemo(()=>rows.filter(validPolygon),[rows]);
  useEffect(()=>{if(map&&isLoaded)fit(map,polygons);},[map,isLoaded,polygons]);
  useEffect(()=>{if(map&&focus)fit(map,polygons.filter(r=>String(r.projectId)===String(focus.id)));},[map,focus,polygons]);
  if(loadError)return <Alert severity="error">Não foi possível carregar o Google Maps.</Alert>;
  if(!isLoaded)return <MapLoading label="Carregando mapa..."/>;
  return <Box sx={{height:"100%",position:"relative"}}>
    <GoogleMap mapContainerStyle={style} center={center} zoom={5} options={options} onLoad={setMap} onUnmount={()=>setMap(null)} onZoomChanged={()=>map&&setZoom(map.getZoom()||5)}>
      {polygons.map(row=><PolygonF key={row.key} path={row.path} options={{fillColor:row.color,fillOpacity:excluded.has(row.key)?.06:.48,strokeColor:excluded.has(row.key)?"#9ca3af":"#ffffff",strokeOpacity:excluded.has(row.key)?.45:1,strokeWeight:1.6}} onClick={()=>onToggle(row.key)}/>)}
      {zoom>=12&&polygons.filter(row=>!excluded.has(row.key)).map(row=><MarkerF key={row.key} position={labelCenter(row)} label={{text:String(row.name),color:"#fff",fontSize:"11px",fontWeight:"bold"}} icon={{path:window.google.maps.SymbolPath.CIRCLE,scale:0}} onClick={()=>onToggle(row.key)}/>)}
    </GoogleMap>
  </Box>;
}
