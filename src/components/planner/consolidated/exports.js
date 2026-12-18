import jsPDF from "jspdf";
import { formatArea } from "../geometry";
import { coloredRows, totals, validPolygon } from "./rows";

const xml = value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]);
const hex = value=>/^#[0-9a-f]{6}$/i.test(value||"")?value.slice(1):"ffffff";
const kmlColor = (color,alpha)=>{const h=hex(color);return alpha+h.slice(4,6)+h.slice(2,4)+h.slice(0,2);};
const rgb = color=>hex(color).match(/../g).map(v=>parseInt(v,16));
const num = n=>Number(n||0).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const groupRows = rows=>Array.from(rows.reduce((m,row)=>{
  if(!m.has(row.projectId))m.set(row.projectId,{id:row.projectId,name:row.projectName,code:row.code,rows:[]});
  m.get(row.projectId).rows.push(row);return m;
},new Map()).values());
const pretty = row=>row.name+(validPolygon(row)?"":" *");
function center(row){
  const lat=Number(row.center?.lat??row.center?.latitude),lng=Number(row.center?.lng??row.center?.longitude);
  if(row.center&&Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=Math.min(...row.path.map(p=>p.lat))&&lat<=Math.max(...row.path.map(p=>p.lat))&&lng>=Math.min(...row.path.map(p=>p.lng))&&lng<=Math.max(...row.path.map(p=>p.lng)))return {lat,lng};
  return row.path.reduce((a,p)=>({lat:a.lat+p.lat/row.path.length,lng:a.lng+p.lng/row.path.length}),{lat:0,lng:0});
}
export function buildConsolidatedKml(rows,meta){
  const folders=groupRows(coloredRows(rows,meta.colorMode)).map(group=>{
    const polygons=group.rows.filter(validPolygon);
    const placemarks=polygons.map(row=>{
      const ring=[...row.path],first=ring[0],last=ring[ring.length-1];
      if(first.lat!==last.lat||first.lng!==last.lng)ring.push(first);
      const fill=meta.colorMode==="blank"?0:1;
      const desc=[row.projectName,"Talhão "+row.name,row.culture,row.variety,row.status,formatArea(row.planned)].filter(Boolean).join(" | ");
      return '<Placemark><name>'+xml(row.label)+'</name><description>'+xml(desc)+'</description><ExtendedData><Data name="projeto_id"><value>'+xml(row.projectId)+'</value></Data><Data name="registro_id"><value>'+xml(row.id)+'</value></Data><Data name="tipo"><value>'+xml(row.kind)+'</value></Data></ExtendedData><Style><LineStyle><color>ff202020</color><width>2</width></LineStyle><PolyStyle><color>'+kmlColor(row.color,"99")+'</color><fill>'+fill+'</fill><outline>1</outline></PolyStyle></Style><Polygon><tessellate>1</tessellate><outerBoundaryIs><LinearRing><coordinates>'+ring.map(p=>p.lng+","+p.lat+",0").join(" ")+'</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>';
    }).join("");
    const labels=polygons.map(row=>{const p=center(row);return '<Placemark><name>'+xml(row.label)+'</name><styleUrl>#label</styleUrl><Point><coordinates>'+p.lng+','+p.lat+',0</coordinates></Point></Placemark>';}).join("");
    return '<Folder><name>'+xml(group.name)+'</name><description>'+xml(formatArea(totals(group.rows).planned)+" | Sem contorno: "+totals(group.rows).missing)+'</description><Folder><name>Contornos</name>'+placemarks+'</Folder><Folder><name>Identificação</name>'+labels+'</Folder></Folder>';
  }).join("");
  if(!rows.some(validPolygon))throw new Error("Nenhum contorno disponível para exportação.");
  return '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>'+xml(meta.title)+'</name><description>'+xml(meta.subtitle)+'</description><Style id="label"><IconStyle><scale>0.65</scale></IconStyle><LabelStyle><scale>0.8</scale></LabelStyle></Style>'+folders+'</Document></kml>';
}
export function downloadConsolidatedKml(rows,meta){
  const url=URL.createObjectURL(new Blob([buildConsolidatedKml(rows,meta)],{type:"application/vnd.google-earth.kml+xml;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=meta.filename+".kml";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function drawMap(pdf,rows,box,{prefix=false,labels=true,projectLabels=false}={}){
  const polygons=rows.filter(validPolygon);
  pdf.setFillColor(255);pdf.setDrawColor(175);pdf.setLineWidth(.18);pdf.rect(box.x,box.y,box.w,box.h,"FD");
  if(!polygons.length){pdf.setFontSize(9);pdf.setTextColor(90);pdf.text("Sem contornos disponíveis",box.x+box.w/2,box.y+box.h/2,{align:"center"});return 0;}
  let minLat=Infinity,maxLat=-Infinity,minLng=Infinity,maxLng=-Infinity;
  polygons.forEach(row=>row.path.forEach(p=>{minLat=Math.min(minLat,p.lat);maxLat=Math.max(maxLat,p.lat);minLng=Math.min(minLng,p.lng);maxLng=Math.max(maxLng,p.lng);}));
  const cos=Math.max(.001,Math.cos((minLat+maxLat)/2*Math.PI/180));
  const w=(maxLng-minLng)*cos,h=maxLat-minLat;
  const scale=Math.min((box.w-8)/Math.max(w,1e-10),(box.h-8)/Math.max(h,1e-10));
  const project=p=>[box.x+(box.w-w*scale)/2+(p.lng-minLng)*cos*scale,box.y+(box.h-h*scale)/2+(maxLat-p.lat)*scale];
  polygons.forEach(row=>{
    const pts=row.path.map(project),first=pts[0];
    pdf.setFillColor(...rgb(row.color));pdf.setDrawColor(30);pdf.setLineWidth(.23);
    pdf.lines(pts.slice(1).map((pt,i)=>[pt[0]-pts[i][0],pt[1]-pts[i][1]]),first[0],first[1],[1,1],"FD",true);
  });
  if(!labels)return 0;
  pdf.setFont("helvetica","bold");pdf.setFontSize(box.w<100?7:8);
  const occupied=[];
  let omitted=0;
  const candidates=projectLabels?groupRows(polygons).map(group=>{
    const points=group.rows.map(center),position=points.reduce((a,p)=>({lat:a.lat+p.lat/points.length,lng:a.lng+p.lng/points.length}),{lat:0,lng:0});
    return {color:"#ffffff",position,label:group.code};
  }):polygons.map(row=>({color:row.color,position:center(row),label:prefix?row.label:row.name}));
  candidates.forEach(row=>{
    const [x,rawY]=project(row.position),y=projectLabels?rawY-2:rawY,label=String(row.label);
    const width=pdf.getTextWidth(label),left=x-width/2,right=x+width/2,top=y-2.8,bottom=y+1;
    if(left<box.x+1||right>box.x+box.w-1||top<box.y||bottom>box.y+box.h||occupied.some(b=>left<b.right+1&&right>b.left-1&&top<b.bottom+.5&&bottom>b.top-.5)){omitted++;return;}
    const [r,g,b]=rgb(row.color);pdf.setTextColor(.299*r+.587*g+.114*b<125?255:25);
    pdf.text(label,x,y,{align:"center"});occupied.push({left,right,top,bottom});
  });
  return omitted;
}
function line(pdf,text,x,y,maxWidth,font=10,bold=false){
  pdf.setFont("helvetica",bold?"bold":"normal");pdf.setFontSize(font);pdf.setTextColor(25);
  const width=pdf.getTextWidth(text);if(width>maxWidth)pdf.setFontSize(Math.max(7,font*maxWidth/width));
  // Truncate only headings that would otherwise run off the sheet.
  let value=text;
  while(pdf.getTextWidth(value)>maxWidth&&value.length>1)value=value.slice(0,-2)+"…";
  pdf.text(value,x,y);
}
function heading(pdf,title,subtitle,summary){
  const w=pdf.internal.pageSize.getWidth();
  line(pdf,title,10,13,w-20,17,true);
  line(pdf,subtitle,10,20,w-20,10);
  line(pdf,summary,10,26,w-20,9);
}
const projectSummary = (group,meta)=>{const t=totals(group.rows);return group.code+" | "+t.count+" talhões | "+formatArea(t.planned)+(meta.mode!=="base"?" plan.":"")+(t.missing?" | "+t.missing+" sem contorno":"");};
const summary = (rows,meta)=>{
  const t=totals(rows);
  return groupRows(rows).length+" projetos | "+t.count+" talhões | "+(meta.mode==="base"?"Área: ":"Planejado: ")+formatArea(t.planned)+(meta.mode!=="base"?" | Executado: "+formatArea(t.executed)+" | Falta: "+formatArea(t.remaining):"")+(t.missing?" | "+t.missing+" sem contorno":"");
};
function footer(pdf,meta){
  const count=pdf.getNumberOfPages();
  for(let i=1;i<=count;i++){
    pdf.setPage(i);
    const w=pdf.internal.pageSize.getWidth(),h=pdf.internal.pageSize.getHeight();
    pdf.setFont("helvetica","normal");pdf.setFontSize(8);pdf.setTextColor(70);
    pdf.text((meta.colorMode==="blank"?"Contornos em branco para preenchimento manual":"Cores das culturas / status conforme o modo")+" | Mapa vetorial, sem satélite",10,h-6);
    pdf.text(i+" / "+count,w-10,h-6,{align:"right"});
  }
}
function table(pdf,rows,headers,widths,startY,onPage,box){
  const w=pdf.internal.pageSize.getWidth(),h=pdf.internal.pageSize.getHeight();
  const actual=widths.map(v=>v*(box?.w??w-20));let y=startY;
  const measure=(cells,bold)=>{
    pdf.setFont("helvetica",bold?"bold":"normal");pdf.setFontSize(9);
    const lines=cells.map((c,i)=>pdf.splitTextToSize(String(c??""),actual[i]-4));
    return {lines,height:Math.max(6.5,Math.max(...lines.map(l=>l.length))*3.7+3)};
  };
  const draw=(cells,bold,fill)=>{
    const {lines,height}=measure(cells,bold);let x=box?.x??10;
    for(let i=0;i<actual.length;i++){
      pdf.setFillColor(...fill);pdf.setDrawColor(180);pdf.setLineWidth(.1);pdf.rect(x,y,actual[i],height,"FD");
      pdf.setTextColor(fill[0]<100?255:25);pdf.text(lines[i],x+2,y+4.5,{lineHeightFactor:1.15});x+=actual[i];
    }
    y+=height;
  };
  const header=()=>draw(headers,true,[44,60,70]);
  if(box?.measureOnly)return measure(headers,true).height+rows.reduce((sum,cells)=>sum+measure(cells,false).height,0);
  header();
  rows.forEach((cells,i)=>{
    const m=measure(cells,false);
    if(y+m.height>h-13){pdf.addPage();onPage();y=startY;header();}
    draw(cells,false,i%2?[244,246,247]:[255,255,255]);
  });
}
// Compact two-column list, with a repeated project heading when a group
// continues in the next column/page. Measure and render the same layout.
function overviewColumn(pdf,groups,box,start,render=false){
  const font=8,pad=1.5,leading=3.25,areaW=24;
  let y=box.y+5,{groupIndex,rowIndex}=start;
  const end=box.y+box.h;
  const measure=(text,width,bold)=>{
    pdf.setFont("helvetica",bold?"bold":"normal");pdf.setFontSize(font);
    return pdf.splitTextToSize(String(text),width);
  };
  const height=lines=>Math.max(3.8,1+lines.length*leading);
  const drawText=(lines,x,baseline,bold,align="left")=>{
    pdf.setFont("helvetica",bold?"bold":"normal");pdf.setFontSize(font);
    pdf.setTextColor(30);pdf.text(lines,x,baseline,{align,lineHeightFactor:1.15});
  };
  if(render){
    pdf.setFillColor(44,60,70);pdf.rect(box.x,box.y,box.w,5,"F");
    pdf.setFont("helvetica","bold");pdf.setFontSize(font);pdf.setTextColor(255);
    pdf.text("Talhão",box.x+pad,box.y+3.5);
    pdf.text("Área (ha)",box.x+box.w-pad,box.y+3.5,{align:"right"});
  }
  while(groupIndex<groups.length){
    const group=groups[groupIndex];
    const groupLines=measure(group.code+" – "+group.name+(rowIndex?" (cont.)":""),box.w-2*pad,true);
    const groupHeight=height(groupLines)+.7;
    const firstLines=measure(pretty(group.rows[rowIndex]),box.w-areaW-2*pad,false);
    if(y+groupHeight+height(firstLines)>end)break;
    if(render){
      pdf.setFillColor(226,232,236);pdf.rect(box.x,y,box.w,groupHeight,"F");
      drawText(groupLines,box.x+pad,y+3,true);
    }
    y+=groupHeight;
    while(rowIndex<group.rows.length){
      const row=group.rows[rowIndex];
      const lines=measure(pretty(row),box.w-areaW-2*pad,false);
      const rowHeight=height(lines);
      if(y+rowHeight>end)return {groupIndex,rowIndex};
      if(render){
        if(rowIndex%2){pdf.setFillColor(246,247,248);pdf.rect(box.x,y,box.w,rowHeight,"F");}
        drawText(lines,box.x+pad,y+3,false);
        drawText(num(row.planned),box.x+box.w-pad,y+3,false,"right");
      }
      y+=rowHeight;rowIndex++;
    }
    groupIndex++;rowIndex=0;
  }
  return {groupIndex,rowIndex};
}
function overviewList(pdf,groups,meta,rows,w,h){
  const gap=4,firstY=38,bottom=h-19;
  const height=bottom-firstY;
  const start={groupIndex:0,rowIndex:0};
  const oneWide=Math.min(82,(w-20)*.29);
  const twoWide=Math.min(126,(w-20)*.45);
  const colWidth=(twoWide-gap)/2;
  // Use a second column beside the map only if that accommodates the
  // complete list. Otherwise maximize map space and continue on extra sheets.
  const single=overviewColumn(pdf,groups,{x:10,y:firstY,w:oneWide,h:height},start);
  const doubleFirst=overviewColumn(pdf,groups,{x:10,y:firstY,w:colWidth,h:height},start);
  const doubleEnd=overviewColumn(pdf,groups,{x:14+colWidth,y:firstY,w:colWidth,h:height},doubleFirst);
  const useTwo=single.groupIndex<groups.length&&doubleEnd.groupIndex===groups.length;
  const sidebarW=useTwo?twoWide:oneWide;
  const projectLabels=groups.length>6;
  const omitted=drawMap(pdf,groups.flatMap(g=>g.rows),{x:14+sidebarW,y:31,w:w-24-sidebarW,h:h-49},{prefix:true,projectLabels});
  line(pdf,"Relação de talhões",10,35,sidebarW,9,true);
  let cursor=start;
  for(let i=0;i<(useTwo?2:1);i++){
    const width=useTwo?colWidth:oneWide;
    cursor=overviewColumn(pdf,groups,{x:10+i*(width+gap),y:firstY,w:width,h:height},cursor,true);
  }
  if(cursor.groupIndex<groups.length)line(pdf,"Relação continua nas próximas páginas.",10,h-16,sidebarW,8);
  const note=[projectLabels?"Identificação por projeto nesta escala.":"",omitted?omitted+" rótulos omitidos no mapa.":"",meta.mode!=="base"?"Áreas planejadas.":"",totals(rows).missing?"* sem contorno válido.":""].filter(Boolean).join(" ");
  if(note)line(pdf,note,14+sidebarW,h-13,w-24-sidebarW,8);
  // No parcel is truncated or lost because of the available map space.
  // Continuation pages use full-width columns with repeated project headings.
  const cols=Math.max(1,Math.floor((w-20+gap)/65));
  const width=(w-20-gap*(cols-1))/cols;
  while(cursor.groupIndex<groups.length){
    pdf.addPage();
    heading(pdf,meta.title+" – Relação de talhões",meta.subtitle,summary(rows,meta));
    const before=cursor;
    for(let i=0;i<cols&&cursor.groupIndex<groups.length;i++){
      cursor=overviewColumn(pdf,groups,{x:10+i*(width+gap),y:31,w:width,h:h-49},cursor,true);
    }
    if(before.groupIndex===cursor.groupIndex&&before.rowIndex===cursor.rowIndex)
      throw new Error("Não foi possível ajustar a relação de talhões ao tamanho de papel selecionado.");
    if(totals(rows).missing||meta.mode!=="base")line(pdf,[meta.mode!=="base"?"Áreas planejadas.":"",totals(rows).missing?"* sem contorno válido.":""].filter(Boolean).join(" "),10,h-13,w-20,8);
  }
}
export function buildConsolidatedPdf(rows,meta,format){
  if(!rows.length)throw new Error("Selecione pelo menos um talhão.");
  const groups=groupRows(coloredRows(rows,meta.colorMode));
  const pdf=new jsPDF({orientation:"landscape",unit:"mm",format:meta.paper||"a4"});
  const w=pdf.internal.pageSize.getWidth(),h=pdf.internal.pageSize.getHeight();
  if(format==="overview"){
    heading(pdf,meta.title,meta.subtitle,summary(rows,meta));
    overviewList(pdf,groups,meta,rows,w,h);
  }else if(format==="sheet"){
    const gap=4;
    for(let offset=0;offset<groups.length;offset+=6){
      if(offset)pdf.addPage();
      heading(pdf,meta.title+" – Prancha",meta.subtitle,summary(rows,meta));
      const pageGroups=groups.slice(offset,offset+6),cols=pageGroups.length===4?2:Math.min(3,pageGroups.length),lines=Math.ceil(pageGroups.length/cols);
      const cellW=(w-20-gap*(cols-1))/cols,cellH=(h-43-gap*(lines-1))/lines;
      pageGroups.forEach((group,i)=>{
        const x=10+(i%cols)*(cellW+gap),y=31+Math.floor(i/cols)*(cellH+gap);
        line(pdf,group.name,x+1,y+4,cellW-2,10,true);
        line(pdf,projectSummary(group,meta),x+1,y+9,cellW-2,8);
        const omitted=drawMap(pdf,group.rows,{x,y:y+11,w:cellW,h:cellH-15});
        if(omitted)line(pdf,omitted+" rótulos não cabem nesta escala",x+1,y+cellH-1,cellW-2,7);
      });
    }
  }else if(format==="report"){
    const base=meta.mode==="base";
    const title=meta.title+" – Resumo por projeto";
    const reportHead=()=>heading(pdf,title,meta.subtitle,summary(rows,meta));
    reportHead();
    table(pdf,groups.map(g=>{const t=totals(g.rows);return [g.code,g.name,t.count,num(t.planned),...(base?[]:[num(t.executed),num(t.remaining)]),t.missing];}),
      base?["Código","Projeto","Talhões","Área (ha)","Sem contorno"]:["Código","Projeto","Talhões","Plan. (ha)","Exec. (ha)","Falta (ha)","Sem contorno"],
      base?[.13,.43,.13,.19,.12]:[.10,.32,.10,.13,.13,.13,.09],33,reportHead);
    groups.forEach(group=>{
      pdf.addPage();
      const subtitle=meta.subtitle+" | "+projectSummary(group,meta);
      heading(pdf,group.name,subtitle,summary(group.rows,meta));
      const cells=group.rows.map(row=>base?[pretty(row),num(row.planned)]:[pretty(row),[row.culture,row.variety].filter(Boolean).join(" / ")||"-",row.status,num(row.planned),num(row.executed),num(row.remaining)]);
      const headers=base?["Talhão","Área (ha)"]:["Talhão","Cultura / variedade","Status","Plan. (ha)","Exec. (ha)","Falta (ha)"];
      const widths=base?[.65,.35]:[.14,.32,.16,.13,.13,.12];
      const tableHead=()=>heading(pdf,group.name+" – Talhões",subtitle,"* sem contorno válido · Áreas cadastradas no sistema");
      const tableW=base?Math.min(82,(w-20)*.33):(w-20)*.58;
      const tableX=w-10-tableW;
      const fits=table(pdf,cells,headers,widths,31,tableHead,{w:tableW,measureOnly:true})<=h-49;
      const omitted=drawMap(pdf,group.rows,{x:10,y:31,w:fits?tableX-14:w-20,h:h-49});
      if(omitted)line(pdf,omitted+" rótulos omitidos nesta escala; veja a tabela completa.",10,h-13,fits?tableX-14:w-20,8);
      if(fits){
        table(pdf,cells,headers,widths,31,tableHead,{x:tableX,w:tableW});
        if(totals(group.rows).missing)line(pdf,"* sem contorno válido",tableX,h-13,tableW,8);
      }else{
        pdf.addPage();tableHead();table(pdf,cells,headers,widths,33,tableHead);
      }
    });
  }else throw new Error("Formato de relatório inválido.");
  footer(pdf,meta);return pdf;
}
export function downloadConsolidatedPdf(rows,meta,format){
  buildConsolidatedPdf(rows,meta,format).save(meta.filename+"_"+format+".pdf");
}
