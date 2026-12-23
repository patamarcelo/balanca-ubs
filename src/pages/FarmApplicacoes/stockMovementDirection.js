// Classify by the movement's physical direction, not the display label or status.
const incoming=new Set(["opening","entry","adjustment_in","ap_return","ap_reverse_in","manual_reverse_in","transfer_in"]);
const outgoing=new Set(["exit","adjustment_out","ap_exit","ap_reverse_out","manual_reverse_out","transfer_out"]);
export function movementDirection(kind){
 return incoming.has(kind)?"in":outgoing.has(kind)?"out":null;
}
export function filterStockMovements(rows,direction){
 return direction==="all"?rows:rows.filter(row=>movementDirection(row.kind)===direction);
}
export function uniqueStockMovements(rows){
 return [...new Map(rows.map(row=>[row.id,row])).values()];
}

 // Fetch existing server pages only when needed; the direction filter stays local.
export async function loadStockMovementPages(first,readPage,isCurrent=()=>true){
 const rows=[...(first.movements||[])],pages=Math.ceil(first.movement_count/first.page_size);
 for(let page=2;page<=pages&&isCurrent();page+=4){
  const batch=await Promise.all(Array.from({length:Math.min(4,pages-page+1)},(_,i)=>readPage(page+i)));
  if(!isCurrent())return [];
  batch.forEach(data=>rows.push(...(data.movements||[])));
 }
 return isCurrent()?uniqueStockMovements(rows.filter(m=>!m.restricted_project)):[];
}

export function filterStockPeriod(rows,start,end,dayOf){
 if(!start&&!end)return rows;
 if(start&&end&&start>end)return [];
 return rows.filter(row=>{
  const day=dayOf(row);
  return !!day&&(!start||day>=start)&&(!end||day<=end);
 });
}
