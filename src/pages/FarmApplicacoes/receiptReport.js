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
  return [item.item_index??index+1, [item.description,item.code?"Cód. "+item.code:"",confirmed&&item.product?"Estoque: "+item.product:""].filter(Boolean).join("\n"),
   number(fiscal)+" "+fiscalUnit, Number(reference)!==Number(fiscal)?number(reference)+" "+unit(item.unit):"—",
   confirmed?number(item.received_quantity)+" "+stockUnit+(item.movement_date?"\n"+item.movement_date.split("-").reverse().join("/"):""):"_______________",
   confirmed?(delta>0?"+":"")+number(delta):"_______________",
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
 autoTable(doc,{startY:47,margin:{left:12,right:12,top:15,bottom:19},head:[["Item",manual?"Produto":"Produto fiscal",manual?"Quantidade requisitada":"Quantidade NF","Ref. revisada","Recebido / data","Diferença","Situação","Observação"]],body:buildReceiptReportRows(items),theme:"grid",styles:{fontSize:9,cellPadding:2.8,overflow:"linebreak",minCellHeight:13},headStyles:{fillColor:[20,44,72]},columnStyles:{0:{cellWidth:12},1:{cellWidth:64},2:{cellWidth:28},3:{cellWidth:27},4:{cellWidth:29},5:{cellWidth:27},6:{cellWidth:26}},didParseCell:({cell,row,column,section})=>{if(section==="body"&&column.index===6){cell.styles.textColor=row.raw[6]==="Conferido"?[38,115,67]:row.raw[6]==="Pendente"?[133,83,8]:[166,35,35];cell.styles.fontStyle="bold";}}});
 let y=doc.lastAutoTable.finalY+10;if(y>178){doc.addPage();y=20;}
 doc.setFontSize(10);doc.setTextColor(50);doc.text("Responsável pela conferência: ____________________________________    Data: ____/____/________",12,y);
 const stamp=new Date().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"});
 for(let page=1;page<=doc.getNumberOfPages();page++){doc.setPage(page);doc.setFontSize(8);doc.text("FarmApplicacoes | Gerado em "+stamp,12,202);doc.text(page+" / "+doc.getNumberOfPages(),285,202,{align:"right"});}
 doc.save((manual?"Conferencia_REQ_":"Conferencia_NF_")+String(receipt.document).replace(/[^a-zA-Z0-9_-]/g,"_")+(manual?"":"_serie_"+String(receipt.series||"").replace(/[^a-zA-Z0-9_-]/g,"_"))+".pdf");
}

export function buildPendingReportRows(receipts) {
 return receipts.flatMap(receipt=>{
  const manual=receipt.source_type==="requisition";
  const document=manual?receipt.document:"NF "+receipt.document+" · Série "+(receipt.series||"—");
  return (receipt.items||[]).filter(item=>!item.confirmed).map(item=>[
   document,receipt.warehouse||"—",
   [item.description,item.code?"Cód. "+item.code:""].filter(Boolean).join("\n"),
   number(item.expected_quantity??item.requested_quantity??item.fiscal_quantity)+" "+unit(item.unit||item.fiscal_unit),
   "____________", "________________________________"
  ]);
 });
}

export async function downloadPendingReceiptsReport(scope, receipts) {
 const [{jsPDF},{autoTable}]=await Promise.all([import("jspdf"),import("jspdf-autotable")]);
 const rows=buildPendingReportRows(receipts);
 if(!rows.length)throw new Error("Nenhum produto pendente de conferência.");
 const doc=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});
 doc.setFontSize(17);doc.setTextColor(20,44,72);doc.text("Relatório de recebimentos pendentes",12,15);
 doc.setFontSize(11);doc.setTextColor(55);doc.text(doc.splitTextToSize(scope||"Almoxarifados do projeto",270),12,23);
 doc.setFontSize(10);doc.text(receipts.length+" recebimento(s) · "+rows.length+" produto(s) pendente(s) · Somente itens ainda não conferidos",12,33);
 autoTable(doc,{startY:39,margin:{left:12,right:12,top:14,bottom:19},
  head:[["Documento","Almoxarifado","Produto","Quantidade esperada","Recebido","Observação / divergência"]],
  body:rows,theme:"grid",styles:{fontSize:9,cellPadding:2.8,overflow:"linebreak",minCellHeight:13},
  headStyles:{fillColor:[20,44,72]},columnStyles:{0:{cellWidth:43},1:{cellWidth:47},2:{cellWidth:65},3:{cellWidth:32},4:{cellWidth:32}},
  showHead:"everyPage"});
 let y=doc.lastAutoTable.finalY+10;if(y>178){doc.addPage();y=20;}
 doc.setFontSize(10);doc.setTextColor(55);doc.text("Responsável pela conferência: ____________________________________    Data: ____/____/________",12,y);
 const stamp=new Date().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"});
 for(let page=1;page<=doc.getNumberOfPages();page++){doc.setPage(page);doc.setFontSize(8);doc.text("FarmApplicacoes | Gerado em "+stamp,12,202);doc.text(page+" / "+doc.getNumberOfPages(),285,202,{align:"right"});}
 doc.save("Recebimentos_pendentes_"+String(scope||"projeto").replace(/[^a-zA-Z0-9_-]/g,"_")+".pdf");
}
