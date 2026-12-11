import { useEffect, useMemo, useState } from "react";
import { GoogleMap, PolygonF, MarkerF, useJsApiLoader } from "@react-google-maps/api";
import { Alert, Box, Paper, Stack, Typography, CircularProgress } from "@mui/material";
import { farmRequest } from "../../services/farmApplicacoesApi";
import { toPath } from "../../components/planner/geometry";

const options={mapTypeId:"satellite",mapTypeControl:false,streetViewControl:false,fullscreenControl:true,clickableIcons:false};
const style={width:"100%",height:"100%"};
const color=r=>!r.in_application?"#ffffff":Number(r.sought_area)>0&&Number(r.applied_area)>=Number(r.sought_area)?"#36b879":Number(r.applied_area)>0?"#f4b942":"#3695f5";
function Satellite({rows,geometry}){
 const {isLoaded,loadError}=useJsApiLoader({id:"google-map-script",googleMapsApiKey:process.env.REACT_APP_GOOGLE_MAPS_KEY});
 const [map,setMap]=useState(null),[selectedId,setSelectedId]=useState(null);
 const selected=rows.find(r=>r.id===selectedId);
 useEffect(()=>{if(!map||!isLoaded)return;const bounds=new window.google.maps.LatLngBounds();geometry.forEach(r=>r.path.forEach(p=>bounds.extend(p)));if(!bounds.isEmpty())map.fitBounds(bounds,32)},[map,isLoaded,geometry]);
 if(loadError)return <Alert severity="error">Não foi possível carregar o Google Maps.</Alert>;
 if(!isLoaded)return <Stack alignItems="center" py={5}><CircularProgress size={28}/></Stack>;
 return <Box sx={{height:{xs:340,md:460},position:"relative"}}><GoogleMap mapContainerStyle={style} options={options} onLoad={setMap} onUnmount={()=>setMap(null)}>
 {rows.map(r=><PolygonF key={r.id} path={r.path} options={{fillColor:color(r),fillOpacity:r.in_application ? .48 : .10,strokeColor:color(r),strokeWeight:r.in_application?2:1,zIndex:r.in_application?5:1}} onClick={()=>setSelectedId(r.id)}/>)}
 {rows.map(r=><MarkerF key={"label-"+r.id} position={r.center} label={{text:r.name,color:"#fff",fontSize:"12px",fontWeight:"bold"}} icon={{path:window.google.maps.SymbolPath.CIRCLE,scale:0}} onClick={()=>setSelectedId(r.id)}/>)}
 </GoogleMap>{selected&&<Paper sx={{position:"absolute",top:10,left:10,p:1.5,maxWidth:"75%"}}><Typography fontWeight={700}>{selected.name}</Typography><Typography variant="caption">{selected.in_application?Number(selected.applied_area||0).toLocaleString("pt-BR")+" / "+Number(selected.sought_area||0).toLocaleString("pt-BR")+" ha":"Fora desta AP"}</Typography></Paper>}</Box>
}
export default function ApplicationMap({project,app}){
 const [data,setData]=useState(null),[error,setError]=useState("");
 useEffect(()=>{let live=true;setData(null);setError("");farmRequest("projects/"+project+"/applications/"+app.id+"/map/").then(v=>{if(live)setData(v)}).catch(e=>{if(live)setError(e.response?.data?.detail||"Não foi possível carregar os plantios.")});return()=>{live=false}},[project,app.id]);
 const geometry=useMemo(()=>(data?.plantations||[]).map(r=>{const path=toPath(r.geo_points);const center=path.length?{lat:path.reduce((a,p)=>a+p.lat,0)/path.length,lng:path.reduce((a,p)=>a+p.lng,0)/path.length}:null;return {...r,path,center}}).filter(r=>r.path.length>=3),[data]);
 const rows=useMemo(()=>{const byKey=new Map((app.plantations||[]).map(r=>[String(r.plantation?.plot?.id)+":"+String(r.plantation?.id),r]));return geometry.map(r=>{if(r.plot_id==null||r.plantation_id==null)return r;const match=byKey.get(String(r.plot_id)+":"+String(r.plantation_id));return {...r,in_application:!!match,sought_area:match?.sought_area??null,applied_area:match?.applied_area??null}})},[geometry,app.plantations]);
 return <Paper variant="outlined" sx={{overflow:"hidden",borderRadius:"6px",borderColor:"#dce4ed",boxShadow:"0 2px 5px rgba(24,44,66,0.08), 0 6px 16px rgba(24,44,66,0.10)"}}><Stack spacing={1} sx={{p:1.5}}><Typography fontWeight={700}>Mapa da aplicação {app.code}</Typography>{data&&<Typography variant="caption" color="text.secondary">Safra {data.harvest} · Ciclo {data.cycle} · {rows.length} plantios plotados</Typography>}<Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>{[["#3695f5","Pendente"],["#f4b942","Parcial"],["#36b879","Concluído"],["#ffffff","Fora da AP"]].map(([c,l])=><Stack key={l} direction="row" alignItems="center" spacing={.6}><Box sx={{width:12,height:12,bgcolor:c,border:"1px solid #9baabd",borderRadius:.5}}/><Typography variant="caption">{l}</Typography></Stack>)}</Stack></Stack>{error?<Alert severity="error">{error}</Alert>:!data?<Stack alignItems="center" py={5}><CircularProgress size={28}/></Stack>:rows.length?<Satellite rows={rows} geometry={geometry}/>:<Alert severity="info">Nenhum contorno válido encontrado para esta safra e ciclo.</Alert>}{data&&(data.unmatched_count>0||rows.length<data.plantations.length)&&<Alert severity="warning">Alguns plantios não possuem contorno válido ou não correspondem aos registros atuais da AP.</Alert>}</Paper>
}
