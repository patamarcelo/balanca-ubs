import jsPDF from "jspdf";
import { autoTable } from "jspdf-autotable";
import Color from "color";
import { toPath, formatArea } from "./geometry";
import { executionColor, executedArea, plannedArea, remainingArea, statusLabel } from "./progress";

const xml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]);
const hex = n => Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,"0");
const rgb = color => Color(color).rgb().array().slice(0,3).map(Math.round);
const kmlColor = (color, alpha) => { const [r,g,b]=rgb(color); return alpha+hex(b)+hex(g)+hex(r); };
export function exportRows(base, plantios, mode) {
  const rows = mode === "base"
    ? base.map(t=>({name:t.id_talhao,color:"#ffffff",status:"Base",planned:Number(t.area_total || 0),executed:null,remaining:null,path:toPath(t.map_geo_points),center:t.map_centro_id}))
    : plantios.map(p=>({name:p.id_talhao,color:executionColor(p),status:statusLabel(p),culture:p.cultura,variety:p.variedade,
      planned:plannedArea(p),executed:executedArea(p),remaining:remainingArea(p),path:toPath(p.map_geo_points),center:p.map_centro_id}));
  return rows.sort((a,b)=>String(a.name).localeCompare(String(b.name),"pt-BR",{numeric:true}));
}
const hasPolygon = row => row.path.length>=3 && new Set(row.path.map(p=>p.lat+","+p.lng)).size>=3;
function saveBlob(blob,name) {
  const url=URL.createObjectURL(blob), a=document.createElement("a");
  a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function downloadKml(rows,meta) {
  const included=rows.filter(hasPolygon);
  if (!included.length) throw new Error("Nenhum polígono disponível para exportar.");
  const placemarks=included.map(row=>{
    const ring=[...row.path], last=ring[ring.length-1];
    if (ring[0].lat!==last.lat || ring[0].lng!==last.lng) ring.push(ring[0]);
    const desc=[row.status,row.culture,row.variety,"Área planejada/base: "+formatArea(row.planned),
      row.executed!==null?"Área executada: "+formatArea(row.executed):"",row.remaining!==null?"Falta plantar: "+formatArea(row.remaining):""].filter(Boolean).join(" | ");
    return `<Placemark><name>${xml(row.name)}</name><description>${xml(desc)}</description><Style><LineStyle><color>${kmlColor(row.color,"ff")}</color><width>2</width></LineStyle><PolyStyle><color>${kmlColor(row.color,row.status==="A plantar"?"66":"99")}</color><fill>1</fill><outline>1</outline></PolyStyle></Style><Polygon><tessellate>1</tessellate><outerBoundaryIs><LinearRing><coordinates>${ring.map(p=>p.lng+","+p.lat+",0").join(" ")}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;
  }).join("\n");
  const content=`<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xml(meta.title)}</name><description>${xml(meta.subtitle)}</description>${placemarks}</Document></kml>`;
  saveBlob(new Blob([content],{type:"application/vnd.google-earth.kml+xml;charset=utf-8"}),meta.filename+".kml");
  return rows.length-included.length;
}
function drawMap(pdf, rows, box) {
  const included=rows.filter(hasPolygon);
  if (!included.length) throw new Error("Nenhum polígono disponível para exportar.");
  let minLat=Infinity,maxLat=-Infinity,minLng=Infinity,maxLng=-Infinity;
  included.forEach(row=>row.path.forEach(({lat,lng})=>{minLat=Math.min(minLat,lat);maxLat=Math.max(maxLat,lat);minLng=Math.min(minLng,lng);maxLng=Math.max(maxLng,lng);}));
  const cos=Math.max(.001,Math.cos((minLat+maxLat)/2*Math.PI/180));
  const w=(maxLng-minLng)*cos,h=maxLat-minLat;
  const scale=Math.min((box.w-8)/Math.max(w,1e-10),(box.h-8)/Math.max(h,1e-10));
  const x0=box.x+(box.w-w*scale)/2,y0=box.y+(box.h-h*scale)/2;
  const project=pt=>[x0+(pt.lng-minLng)*cos*scale,y0+(maxLat-pt.lat)*scale];
  pdf.setFillColor(239,243,245);pdf.setDrawColor(180,190,196);pdf.rect(box.x,box.y,box.w,box.h,"FD");
  included.forEach(row=>{
    const pts=row.path.map(project),first=pts[0];
    const vectors=pts.slice(1).map((pt,i)=>[pt[0]-pts[i][0],pt[1]-pts[i][1]]);
    pdf.setFillColor(...rgb(row.color));pdf.setDrawColor(65,77,85);pdf.setLineWidth(.22);
    pdf.lines(vectors,first[0],first[1],[1,1],"FD",true);
  });
  pdf.setFont("helvetica","bold");pdf.setFontSize(6);
  included.forEach(row=>{
    const lat=Number(row.center?.lat ?? row.center?.latitude),lng=Number(row.center?.lng ?? row.center?.longitude);
    const pt=Number.isFinite(lat)&&Number.isFinite(lng)?{lat,lng}:row.path[0];
    const [x,y]=project(pt);
    pdf.setTextColor(30,45,55);pdf.text(String(row.name),x,y,{align:"center"});
  });
  return rows.length-included.length;
}
export function downloadPdf(rows,meta,withTable=false) {
  const pdf=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});
  const w=pdf.internal.pageSize.getWidth(),h=pdf.internal.pageSize.getHeight();
  pdf.setFont("helvetica","bold");pdf.setFontSize(20);pdf.text(meta.title,w/2,13,{align:"center"});
  pdf.setFont("helvetica","normal");pdf.setFontSize(10);pdf.text(meta.subtitle,w/2,20,{align:"center"});
  pdf.setFontSize(10);pdf.text(meta.summary,w/2,27,{align:"center"});
  const missing=drawMap(pdf,rows,{x:10,y:33,w:w-20,h:h-53});
  pdf.setFont("helvetica","normal");pdf.setFontSize(8);pdf.setTextColor(35,45,55);
  pdf.text(meta.isBase?"Branco: contorno do talhão base.":"Branco: a plantar | Tom claro da cultura: em plantio | Cor original: plantado/colhido",10,h-13);
  pdf.text("Mapa vetorial, sem imagem de satélite."+ (missing?" Sem contorno: "+missing+" talhão(ões).":""),10,h-8);
  if(withTable) {
    pdf.addPage();
    pdf.setFontSize(15);pdf.setFont("helvetica","bold");pdf.text(meta.title+" - Relação de talhões",10,15);
    autoTable(pdf,{startY:21,head:[meta.isBase?["Talhão","Área oficial (ha)","Geometria"]:["Talhão","Cultura / variedade","Status","Planejada","Executada","Falta plantar"]],
      body:rows.map(row=>meta.isBase?[row.name,formatArea(row.planned),hasPolygon(row)?"Disponível":"Sem contorno"]:
        [row.name,[row.culture,row.variety].filter(Boolean).join(" / "),row.status,formatArea(row.planned),formatArea(row.executed),formatArea(row.remaining)]),
      styles:{fontSize:9},headStyles:{fillColor:[41,61,73]},margin:{left:10,right:10},
      didParseCell:({section,column,cell,row})=>{if(section==="body"&&!meta.isBase&&column.index===2){cell.styles.fillColor=rgb(rows[row.index].color);cell.styles.textColor=[25,35,40];}}});
  }
  pdf.save(meta.filename+(withTable?"_tabela":"")+".pdf");
  return missing;
}
