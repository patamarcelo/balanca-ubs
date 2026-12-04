import jsPDF from "jspdf";
import Color from "color";
import { toPath, formatArea } from "./geometry";
import { buildMapRows, reportRows } from "./map-view";

const xml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]);
const hex = n => Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,"0");
const rgb = color => Color(color).rgb().array().slice(0,3).map(Math.round);
const kmlColor = (color, alpha) => { const [r,g,b]=rgb(color); return alpha+hex(b)+hex(g)+hex(r); };
export function exportRows(base,plantios,mode,options) {
  return buildMapRows(base,plantios,mode,options);
}
const hasPolygon = row => row.path.length>=3 && new Set(row.path.map(p=>p.lat+","+p.lng)).size>=3;
function saveBlob(blob,name) {
  const url=URL.createObjectURL(blob), a=document.createElement("a");
  a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function kmlCenter(row) {
  const lat=row.center?.lat ?? row.center?.latitude;
  const lng=row.center?.lng ?? row.center?.longitude;
  if(lat==null || lng==null || String(lat).trim()==="" || String(lng).trim()==="") return null;
  const y=Number(lat),x=Number(lng);
  return Number.isFinite(y)&&Number.isFinite(x)&&Math.abs(y)<=90&&Math.abs(x)<=180?{lat:y,lng:x}:null;
}
export function buildKml(rows,meta) {
  const included=rows.filter(hasPolygon);
  if (!included.length) throw new Error("Nenhum polígono disponível para exportar.");
  const placemarks=included.map(row=>{
    const ring=[...row.path], last=ring[ring.length-1];
    if (ring[0].lat!==last.lat || ring[0].lng!==last.lng) ring.push(ring[0]);
    const desc=[row.inScope===false?"Fora da seleção (referência)":row.status,row.culture,row.variety,"Área planejada/base: "+formatArea(row.planned),
      row.executed!==null?"Área executada: "+formatArea(row.executed):"",row.remaining!==null?"Falta plantar: "+formatArea(row.remaining):""].filter(Boolean).join(" | ");
    return `<Placemark><name>${xml(row.name)}</name><description>${xml(desc)}</description><ExtendedData><Data name="selecionado"><value>${row.inScope===false?"false":"true"}</value></Data></ExtendedData><Style><LineStyle><color>${kmlColor(row.strokeColor||row.color,"ff")}</color><width>${row.selected?4:2}</width></LineStyle><PolyStyle><color>${kmlColor(row.color,row.opacity==null?"99":hex(row.opacity*255))}</color><fill>1</fill><outline>1</outline></PolyStyle></Style><Polygon><tessellate>1</tessellate><outerBoundaryIs><LinearRing><coordinates>${ring.map(p=>p.lng+","+p.lat+",0").join(" ")}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;
  }).join("\n");
  // Separate Point placemarks let other GIS viewers display parcel names
  // independently of polygon styling. Use only the actual stored center.
  const points=included.map(row=>{
    const center=kmlCenter(row);
    if(!center) return "";
    return `<Placemark><name>${xml(row.name)}</name><styleUrl>#talhao-centro</styleUrl><Point><coordinates>${center.lng},${center.lat},0</coordinates></Point></Placemark>`;
  }).filter(Boolean);
  const content=`<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xml(meta.title)}</name><description>${xml(meta.subtitle)}</description><Style id="talhao-centro"><IconStyle><scale>0.7</scale></IconStyle><LabelStyle><scale>1</scale></LabelStyle></Style><Folder><name>Contornos</name>${placemarks}</Folder><Folder><name>Identificação dos talhões</name>${points.join("\n")}</Folder></Document></kml>`;
  return {content,missing:rows.length-included.length,missingCenters:included.length-points.length};
}
export function downloadKml(rows,meta) {
  const {content,missing}=buildKml(rows,meta);
  saveBlob(new Blob([content],{type:"application/vnd.google-earth.kml+xml;charset=utf-8"}),meta.filename+".kml");
  return missing;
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
    pdf.setFillColor(...rgb(row.color));pdf.setDrawColor(...(row.selected?rgb(row.strokeColor||"#64b5f6"):[65,77,85]));pdf.setLineWidth(row.selected ? .65 : .22);
    pdf.lines(vectors,first[0],first[1],[1,1],"FD",true);
  });
  pdf.setFont("helvetica","bold");pdf.setFontSize(6);
  included.forEach(row=>{
    const lat=Number(row.center?.lat ?? row.center?.latitude),lng=Number(row.center?.lng ?? row.center?.longitude);
    const pt=Number.isFinite(lat)&&Number.isFinite(lng)?{lat,lng}:row.path[0];
    const [x,y]=project(pt);
    // Use the actual opaque PDF fill to choose the highest-contrast label.
    const fill=Color(row.color),dark=Color("#1e2d37"),light=Color("#ffffff");
    pdf.setTextColor(...rgb(fill.contrast(light)>=fill.contrast(dark)?light:dark));
    pdf.text(String(row.name),x,y,{align:"center"});
  });
  return rows.length-included.length;
}
// Field reports are printed on one physical sheet. Measure rows first,
// including wrapped variety names, so no rows are lost or pushed to another page.
const mmPerPoint = 25.4 / 72;
const areaCell = value => Number(value || 0).toLocaleString("pt-BR", {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});
function tableData(row, isBase) {
  const name=String(row.name)+(hasPolygon(row)?"":"*");
  return isBase ? [name,areaCell(row.planned)] :
    [name,[row.culture,row.variety].filter(Boolean).join(" / ") || "-",row.status,
      areaCell(row.planned),areaCell(row.executed),areaCell(row.remaining)];
}
function measureTable(pdf, rows, width, height, blocks, font, isBase) {
  const widths=(isBase?[28/59,31/59]:[.11,.32,.17,.133,.133,.134]).map(n=>n*width);
  const header=isBase?["Talhão","Área (ha)"]:["Talhão","Cultura / variedade","Status","Plan. (ha)","Exec. (ha)","Falta (ha)"];
  const padding=.48, lineHeight=font*mmPerPoint*1.12;
  const measure = (cells, bold) => {
    pdf.setFont("helvetica",bold?"bold":"normal");pdf.setFontSize(font);
    const lines=cells.map((cell,i)=>pdf.splitTextToSize(String(cell),widths[i]-2*padding));
    return {lines,height:Math.max(3.4,Math.max(...lines.map(x=>x.length))*lineHeight+2*padding)};
  };
  const heading=measure(header,true);
  const entries=rows.map(row=>({...measure(tableData(row,isBase),false),source:row}));
  const groups=[[]];
  let used=heading.height;
  for(const entry of entries) {
    if(entry.height+heading.height>height) return null;
    if(used+entry.height>height+.001){groups.push([]);used=heading.height;}
    if(groups.length>blocks) return null;
    groups[groups.length-1].push(entry);used+=entry.height;
  }
  return {width,widths,font,padding,lineHeight,heading,groups,isBase};
}
function drawTableBlock(pdf,layout,entries,x,y) {
  const {widths,font,padding,heading,isBase}=layout;
  const draw=(entry,header,index)=>{
    let left=x;
    pdf.setFont("helvetica",header?"bold":"normal");pdf.setFontSize(font);
    entry.lines.forEach((lines,col)=>{
      const width=widths[col], numeric=isBase?col===1:col>=3;
      const status=!isBase && !header && col===2;
      const bg=header?[41,61,73]:status?rgb(entry.source.color):index%2?[244,247,249]:[255,255,255];
      pdf.setFillColor(...bg);pdf.setDrawColor(165,177,185);pdf.setLineWidth(.12);
      pdf.rect(left,y,width,entry.height,"FD");
      const brightness=.299*bg[0]+.587*bg[1]+.114*bg[2];
      pdf.setTextColor(...(brightness<125?[255,255,255]:[25,35,40]));
      pdf.text(lines,numeric?left+width-padding:left+padding,
        y+padding+font*mmPerPoint*.83,{align:numeric?"right":"left",lineHeightFactor:1.12});
      left+=width;
    });
    y+=entry.height;
  };
  draw(heading,true,0);
  entries.forEach((entry,i)=>draw(entry,false,i));
}
function fieldLayout(rows,isBase) {
  // Prefer A4 landscape; preserve every row and legibility for larger projects.
  const candidates=[["a4",1],["a3",1],["a3",2],["a2",2],["a1",3],["a0",4]];
  for(const [format,blocks] of candidates) {
    const pdf=new jsPDF({orientation:"landscape",unit:"mm",format});
    const w=pdf.internal.pageSize.getWidth(),h=pdf.internal.pageSize.getHeight();
    const gap=4, available=w-20;
    const originalWidth=blocks===1?Math.min(isBase?100:139,available*.51):Math.min(150,(available*.66-gap*(blocks-1))/blocks);
    // Base report: remove geometry and halve both remaining column widths.
    const tableWidth=isBase?originalWidth*.295:originalWidth;
    for(const font of [8.5,8,7.5,7]) {
      const table=measureTable(pdf,rows,tableWidth,h-53,blocks,font,isBase);
      if(!table) continue;
      const leftWidth=table.groups.length*table.width+(table.groups.length-1)*gap;
      return {pdf,table,map:{x:10+leftWidth+gap,y:33,w:available-leftWidth-gap,h:h-53},gap,format};
    }
  }
  throw new Error("A relação completa não cabe em uma única folha com tamanho de texto legível.");
}
export function downloadPdf(rows,meta,withTable=false) {
  const scoped=rows.some(row=>typeof row.inScope==="boolean")?reportRows(rows):rows;
  const layout=withTable?fieldLayout(scoped,meta.isBase):null;
  const pdf=layout?layout.pdf:new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});
  const w=pdf.internal.pageSize.getWidth(),h=pdf.internal.pageSize.getHeight();
  pdf.setTextColor(0);pdf.setFont("helvetica","bold");pdf.setFontSize(20);pdf.text(meta.title,w/2,13,{align:"center"});
  pdf.setFont("helvetica","normal");pdf.setFontSize(10);
  const subtitleWidth=pdf.getTextWidth(meta.subtitle);
  if(subtitleWidth>w-20) pdf.setFontSize(10*(w-20)/subtitleWidth);
  pdf.text(meta.subtitle,w/2,20,{align:"center"});
  pdf.setFontSize(10);pdf.text(meta.summary,w/2,27,{align:"center"});
  if(layout) {
    layout.table.groups.forEach((entries,i)=>drawTableBlock(pdf,layout.table,entries,
      10+i*(layout.table.width+layout.gap),33));
  }
  const missing=drawMap(pdf,rows,layout?layout.map:{x:10,y:33,w:w-20,h:h-53});
  pdf.setFont("helvetica","normal");pdf.setFontSize(8);pdf.setTextColor(35,45,55);
  pdf.text(meta.isBase?"Branco: mapa base | Azul: seleção manual":meta.mode==="planejamento"?"Cor da cultura: planejado | Branco: fora da seleção ou sem cultura/variedade":"Branco: fora da seleção, a plantar ou sem cultura/variedade | Tom claro: em plantio | Cor original: concluído",10,h-13);
  pdf.text("Mapa vetorial, sem satélite. "+(withTable?"Tabela: "+scoped.length+" parcela(s) da seleção. ":"")+ (missing?" "+(withTable?"* ":"")+"Sem contorno: "+missing+" talhão(ões).":""),10,h-8);
  if(pdf.getNumberOfPages()!==1) throw new Error("O relatório precisa ocupar uma única página.");
  pdf.save(meta.filename+(withTable?"_tabela":"")+".pdf");
  return missing;
}
