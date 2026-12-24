const number=value=>value==null?"":Number(value).toLocaleString("pt-BR",{maximumFractionDigits:6});
const unit=value=>({l:"L",kg:"Kg",un:"Un"}[value]||value||"");
export function orderedReceiptItems(items){
 return [...items].sort((a,b)=>Number(!!a.confirmed)-Number(!!b.confirmed)||(a.item_index??a.id)-(b.item_index??b.id));
}
export function buildReceiptReportRows(items){
 return [...items].sort((a,b)=>(a.item_index??a.id)-(b.item_index??b.id)).map((item,index)=>{
  const fiscal=item.requested_quantity??item.fiscal_quantity, reference=item.expected_quantity??fiscal;
  const fiscalUnit=unit(item.fiscal_unit||item.unit), stockUnit=unit(item.received_unit||item.unit);
  const confirmed=!!item.confirmed&&item.received_quantity!=null;
  const delta=confirmed?Math.round((Number(item.received_quantity)-Number(fiscal))*1e6)/1e6:null;
  return [index+1, [item.description,item.item_index!=null&&Number(item.item_index)!==index+1?"Item original: "+item.item_index:"",item.code?"Cód. "+item.code:"",confirmed&&item.product?"Estoque: "+item.product:""].filter(Boolean).join("\n"),
   number(fiscal)+" "+fiscalUnit+(Number(reference)!==Number(fiscal)?"\nRef. física: "+number(reference)+" "+unit(item.unit):""),
   confirmed?number(item.received_quantity)+" "+stockUnit+(item.movement_date?"\n"+item.movement_date.split("-").reverse().join("/"):""):"________",
   confirmed?(delta>0?"+":"")+number(delta):"________",
   confirmed?(Number(item.received_quantity)===0&&Number(fiscal)>0?"Não recebido":delta===0?"Conferido":"Divergência"):"Pendente",confirmed?(item.note||""):""];
 });
}
export async function downloadReceiptReport(receipt){
 const [{jsPDF},{autoTable}]=await Promise.all([import("jspdf"),import("jspdf-autotable")]);
 const doc=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});
 const items=receipt.items||[], done=items.filter(i=>i.confirmed).length;
 const manual=receipt.source_type==="requisition";
 const date=receipt.date?new Date(receipt.date).toLocaleDateString("pt-BR"):"—";
 const labels={unassigned:"Sem destino",pending:"Pendente",partial:"Parcial",review:"Divergência",received:"Recebida",cancelled:"Cancelada"};
 doc.setFontSize(18);doc.setTextColor(20,44,72);doc.text("Relatório de conferência de recebimento",12,15);
 doc.setFontSize(11);doc.text((manual?receipt.document:"NF "+receipt.document+" · Série "+(receipt.series||"—"))+" · "+(labels[receipt.status]||receipt.status||""),12,23);
 doc.setFontSize(10);doc.setTextColor(50);doc.text(doc.splitTextToSize((receipt.warehouse||"Destino não identificado")+(manual?" | Requisição: ":" | Fiscal: "+(receipt.destination||"—")+" | Evento: ")+date,270),12,30);
 doc.text(done+" de "+items.length+" itens conferidos · "+(manual?"Diferença = recebido menos quantidade requisitada.":"Regra numérica 1:1; diferença = recebido menos quantidade fiscal."),12,42);
 autoTable(doc,{startY:47,margin:{left:12,right:12,top:15,bottom:19},head:[["Nº",manual?"Produto":"Produto fiscal",manual?"Quantidade requisitada":"Quantidade NF","Recebido / data","Diferença","Situação","Observação"]],body:buildReceiptReportRows(items),theme:"grid",styles:{fontSize:9,cellPadding:2.8,overflow:"linebreak",minCellHeight:13},headStyles:{fillColor:[20,44,72]},columnStyles:{0:{cellWidth:10,halign:"center",cellPadding:1.5},1:{cellWidth:76},2:{cellWidth:39},3:{cellWidth:35},4:{cellWidth:25},5:{cellWidth:28},6:{cellWidth:60}},didParseCell:({cell,row,column,section})=>{if(section==="body"&&column.index===5){cell.styles.textColor=row.raw[5]==="Conferido"?[38,115,67]:row.raw[5]==="Pendente"?[133,83,8]:[166,35,35];cell.styles.fontStyle="bold";}}});
 let y=doc.lastAutoTable.finalY+10;if(y>178){doc.addPage();y=20;}
 doc.setFontSize(10);doc.setTextColor(50);doc.text("Responsável pela conferência: ____________________________________    Data: ____/____/________",12,y);
 const stamp=new Date().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"});
 for(let page=1;page<=doc.getNumberOfPages();page++){doc.setPage(page);doc.setFontSize(8);doc.text("FarmApplicacoes | Gerado em "+stamp,12,202);doc.text(page+" / "+doc.getNumberOfPages(),285,202,{align:"right"});}
 doc.save((manual?"Conferencia_REQ_":"Conferencia_NF_")+String(receipt.document).replace(/[^a-zA-Z0-9_-]/g,"_")+(manual?"":"_serie_"+String(receipt.series||"").replace(/[^a-zA-Z0-9_-]/g,"_"))+".pdf");
}

// Same declared quantity, revised reference, receipt date, differences and
// status semantics as the individual report. Include all lines of each document.
export function buildPendingReportRows(receipts) {
 return receipts.flatMap(receipt=>{
  const manual=receipt.source_type==="requisition";
  const document=manual?receipt.document:"NF "+receipt.document+" · Série "+(receipt.series||"—");
  return buildReceiptReportRows(receipt.items||[]).map(row=>[
   document,receipt.warehouse||"—",...row.slice(1)
  ]);
 }).map((row,index)=>[index+1,...row]);
}

export async function downloadCombinedReceiptsReport(scope, receipts, history=false) {
 const [{jsPDF},{autoTable}]=await Promise.all([import("jspdf"),import("jspdf-autotable")]);
 const rows=buildPendingReportRows(receipts);
 if(!rows.length)throw new Error("Nenhum produto para impressão.");
 const doc=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});
 const requisitionDocuments=new Set(receipts.filter(r=>r.source_type==="requisition").map(r=>r.document));
 const pending=rows.filter(row=>row[7]==="Pendente").length;
 const title=history?"Relatório de conferência de recebimentos":"Relatório de recebimentos pendentes";
 doc.setFontSize(17);doc.setTextColor(20,44,72);doc.text(title,12,15);
 doc.setFontSize(11);doc.setTextColor(55);
 const scopeLines=doc.splitTextToSize(scope||"Almoxarifados do projeto",270);
 doc.text(scopeLines,12,23);
 const summaryY=23+scopeLines.length*5+4;
 doc.setFontSize(10);doc.text(receipts.length+" recebimento(s) · "+rows.length+" produto(s) · "+(rows.length-pending)+" conferido(s) · "+pending+" pendente(s)",12,summaryY);
 doc.setFontSize(9);doc.text("Diferença = quantidade recebida menos quantidade original da NF ou requisição.",12,summaryY+5);
 autoTable(doc,{startY:summaryY+9,margin:{left:12,right:12,top:14,bottom:19},
  head:[["Nº","Documento","Almoxarifado","Produto","Quantidade NF / REQ","Recebido / data","Diferença","Situação","Observação"]],
  body:rows,theme:"grid",styles:{fontSize:8.5,cellPadding:2.2,overflow:"linebreak",minCellHeight:12},
  headStyles:{fillColor:[20,44,72]},columnStyles:{0:{cellWidth:10,halign:"center",cellPadding:1.2},1:{cellWidth:42,cellPadding:1.7},2:{cellWidth:33},3:{cellWidth:45},4:{cellWidth:34},5:{cellWidth:30},6:{cellWidth:20},7:{cellWidth:24},8:{cellWidth:35}},
  showHead:"everyPage",
  didParseCell:({cell,row,column,section})=>{
   if(section==="body"&&column.index===1&&requisitionDocuments.has(row.raw[1]))cell.styles.fontSize=7;
   if(section==="body"&&column.index===7){
    const status=row.raw[7];
    cell.styles.textColor=status==="Conferido"?[38,115,67]:status==="Pendente"?[133,83,8]:[166,35,35];
    cell.styles.fontStyle="bold";
    cell.styles.fillColor=status==="Conferido"?[230,244,234]:status==="Pendente"?[255,240,205]:[252,232,232];
   }
  }});
 let y=doc.lastAutoTable.finalY+10;if(y>178){doc.addPage();y=20;}
 doc.setFontSize(10);doc.setTextColor(55);doc.text("Responsável pela conferência: ____________________________________    Data: ____/____/________",12,y);
 const stamp=new Date().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"});
 for(let page=1;page<=doc.getNumberOfPages();page++){doc.setPage(page);doc.setFontSize(8);doc.text("FarmApplicacoes | Gerado em "+stamp,12,202);doc.text(page+" / "+doc.getNumberOfPages(),285,202,{align:"right"});}
 doc.save((history?"Recebimentos_historico_":"Recebimentos_pendentes_")+String(scope||"projeto").replace(/[^a-zA-Z0-9_-]/g,"_")+".pdf");
}

export const downloadPendingReceiptsReport=(scope,receipts)=>downloadCombinedReceiptsReport(scope,receipts,false);

// Selection is scoped by project, tab and warehouse, and never exports stale
// IDs or documents that are no longer in the authorized history response.
export function isPrintableHistoryReceipt(receipt,warehouseFilter="all"){
 return ["received","review"].includes(receipt.status)&&(receipt.items||[]).length>0&&(warehouseFilter==="all"||String(receipt.warehouse_id)===warehouseFilter);
}
export function updateHistorySelection(previous,key,ids,checked){
 const next=new Set(previous.key===key?previous.ids:[]);
 ids.forEach(id=>checked?next.add(id):next.delete(id));
 return {key,ids:[...next]};
}
export function selectedHistoryReceipts(rows,selection,key,warehouseFilter="all"){
 if(selection.key!==key)return [];
 return rows.filter(r=>isPrintableHistoryReceipt(r,warehouseFilter)&&selection.ids.includes(r.id));
}

