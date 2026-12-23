import {buildPendingReportRows, updateHistorySelection, selectedHistoryReceipts} from "./receiptReport";
test("includes confirmed and pending fiscal and requisition items with differences",()=>{
 const rows=buildPendingReportRows([
  {document:"123",series:"1",warehouse:"A",items:[{item_index:1,description:"Conferido",confirmed:true,fiscal_quantity:"20",received_quantity:"17",unit:"l",note:"faltaram 3"},{item_index:2,description:"Glifosato",fiscal_quantity:"10",unit:"l"}]},
  {source_type:"requisition",document:"REQ-1",warehouse:"B",items:[{description:"Flumyzin",requested_quantity:"25",unit:"kg",confirmed:true,received_quantity:"25"}]}
 ]);
 expect(rows).toHaveLength(3);
 expect(rows[0]).toEqual(["NF 123 · Série 1","A","Conferido","20 L","—","17 L","-3","Divergência","faltaram 3"]);
 expect(rows[1].slice(0,4)).toEqual(["NF 123 · Série 1","A","Glifosato","10 L"]);
 expect(rows[1][7]).toBe("Pendente");
 expect(rows[2].slice(0,4)).toEqual(["REQ-1","B","Flumyzin","25 Kg"]);
 expect(rows[2][7]).toBe("Conferido");
});
test("preserves original and revised physical quantity",()=>{
 const row=buildPendingReportRows([{document:"2",items:[{description:"P",expected_quantity:"5",fiscal_quantity:"10",unit:"l"}]}])[0];
 expect(row[3]).toBe("10 L");expect(row[4]).toBe("5 L");
});
test("confirmed zero is a divergence, not a pending item",()=>{
 const row=buildPendingReportRows([{document:"9",items:[{description:"P",fiscal_quantity:"10",received_quantity:"0",confirmed:true,unit:"kg"}]}])[0];
 expect(row[5]).toBe("0 Kg");expect(row[6]).toBe("-10");expect(row[7]).toBe("Não recebido");
});

test("history selection is scoped, survives search, and excludes stale or pending rows",()=>{
 const rows=[
  {id:1,status:"received",warehouse_id:1,items:[{}]},
  {id:2,status:"review",warehouse_id:1,items:[{}]},
  {id:3,status:"pending",warehouse_id:1,items:[{}]},
  {id:4,status:"received",warehouse_id:2,items:[{}]}
 ];
 let selection=updateHistorySelection({key:null,ids:[]},"p1",[1,2,3,4,99],true);
 expect(selectedHistoryReceipts(rows,selection,"p1","1").map(r=>r.id)).toEqual([1,2]);
 expect(selectedHistoryReceipts(rows,selection,"p2")).toEqual([]);
 selection=updateHistorySelection(selection,"p1",[1],false);
 expect(selectedHistoryReceipts(rows,selection,"p1","1").map(r=>r.id)).toEqual([2]);
 selection=updateHistorySelection(selection,"p2",[4],true);
 expect(selection.ids).toEqual([4]);
});
