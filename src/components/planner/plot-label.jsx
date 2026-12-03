import { memo, useMemo } from "react";
import { OverlayViewF } from "@react-google-maps/api";
import { Box } from "@mui/material";
import beans from "../../utils/assets/icons/beans2.png";
import soy from "../../utils/assets/icons/soy.png";
import rice from "../../utils/assets/icons/rice.png";
import corn from "../../utils/assets/icons/corn.png";
import { toPath } from "./geometry";
import { hasCulture, hasVariety } from "./progress";

const icons = {feijao:beans,soja:soy,arroz:rice,milho:corn};
const cropKey = value => String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
function world(p,zoom) {
  const size=256*Math.pow(2,zoom);
  const sin=Math.sin(Math.max(-85.05112878,Math.min(85.05112878,p.lat))*Math.PI/180);
  return {x:(p.lng+180)/360*size,y:(.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))*size};
}
// Require the whole label rectangle to fit within the actual polygon,
// including concave edges, not merely within its bounding box.
function inside(x,y,points) {
  let result=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[i],b=points[j];
    if((a.y>y)!==(b.y>y) && x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x) result=!result;
  }
  return result;
}
function segmentHitsRect(a,b,w,h) {
  let lo=0,hi=1;
  const dx=b.x-a.x,dy=b.y-a.y;
  for(const [p,q] of [[-dx,a.x+w],[dx,w-a.x],[-dy,a.y+h],[dy,h-a.y]]) {
    if(p===0){if(q<0)return false;continue;}
    const t=q/p;
    if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);
    if(lo>hi)return false;
  }
  return true;
}
export function fitsLabel(path,center,zoom,width,height) {
  if(path.length<3||!Number.isFinite(zoom))return false;
  const origin=world(center,zoom);
  const points=path.map(p=>{const q=world(p,zoom);return {x:q.x-origin.x,y:q.y-origin.y};});
  const w=width/2,h=height/2;
  if(![[-w,-h],[w,-h],[-w,h],[w,h]].every(([x,y])=>inside(x,y,points)))return false;
  return !points.some((a,i)=>segmentHitsRect(a,points[(i+1)%points.length],w,h));
}
export const PlotLabel = memo(function PlotLabel({row,position,zoom}) {
  const variety=String(row.variedade||"").trim();
  const icon=hasCulture(row)?icons[cropKey(row.cultura)]:null;
  const path=useMemo(()=>toPath(row.map_geo_points),[row.map_geo_points]);
  // Conservative estimate for 11px sans-serif plus icon/padding and a
  // small clearance from the parcel boundary; never truncate the variety.
  const width=Math.max(64,variety.length*7.5+22,String(row.id_talhao).length*8+(icon?36:18));
  const detail=hasCulture(row)&&hasVariety(row)&&zoom>=14&&fitsLabel(path,position,zoom,width,48);
  return <OverlayViewF position={position} mapPaneName="floatPane">
    <Box sx={{transform:"translate(-50%,-50%)",whiteSpace:"nowrap",color:"#fff",bgcolor:"rgba(19,43,61,.85)",px:.75,py:.25,borderRadius:1,
      fontSize:12,fontWeight:700,pointerEvents:"none",textAlign:"center",lineHeight:1.3}}>
      <Box sx={{display:"flex",alignItems:"center",justifyContent:"center",gap:.5}}>
        {detail&&icon&&<Box component="img" src={icon} alt={row.cultura} sx={{width:17,height:17,objectFit:"contain"}}/>}
        <span>{row.id_talhao}</span>
      </Box>
      {detail&&<Box sx={{fontSize:11,fontWeight:500,mt:.25}}>{variety}</Box>}
    </Box>
  </OverlayViewF>;
});
