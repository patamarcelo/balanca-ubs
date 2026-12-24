import {buildReceiptReportRows, buildPendingReportRows, updateHistorySelection, selectedHistoryReceipts} from "./receiptReport";
test("includes confirmed and pending fiscal and requisition items with differences",()=>{
 const rows=buildPendingReportRows([
  {document:"123",series:"1",warehouse:"A",items:[{item_index:1,description:"Conferido",confirmed:true,fiscal_quantity:"20",received_quantity:"17",unit:"l",note:"faltaram 3"},{item_index:2,description:"Glifosato",fiscal_quantity:"10",unit:"l"}]},
  {source_type:"requisition",document:"REQ-1",warehouse:"B",items:[{description:"Flumyzin",requested_quantity:"25",unit:"kg",confirmed:true,received_quantity:"25"}]}
 ]);
 expect(rows).toHaveLength(3);
 expect(rows[0]).toEqual([1,"NF 123 · Série 1","A","Conferido","20 L","17 L","-3","Divergência","faltaram 3"]);
 expect(rows[1].slice(0,5)).toEqual([2,"NF 123 · Série 1","A","Glifosato","10 L"]);
 expect(rows[1][7]).toBe("Pendente");
 expect(rows[2].slice(0,5)).toEqual([3,"REQ-1","B","Flumyzin","25 Kg"]);
 expect(rows[2][7]).toBe("Conferido");
});
test("preserves original and revised physical quantity",()=>{
 const row=buildPendingReportRows([{document:"2",items:[{description:"P",expected_quantity:"5",fiscal_quantity:"10",unit:"l"}]}])[0];
 expect(row[4]).toBe("10 L\nRef. física: 5 L");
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



test("individual report numbers rows consecutively even with non-consecutive source indexes",()=>{
 const rows=buildReceiptReportRows([
  {item_index:8,description:"B",fiscal_quantity:"3",unit:"kg"},
  {item_index:3,description:"A",fiscal_quantity:"5",unit:"l"}
 ]);
 expect(rows.map(r=>r[0])).toEqual([1,2]);
 expect(rows[0][1]).toBe("A\nItem original: 3");
 expect(rows[0][2]).toBe("5 L");
 expect(rows[1][1]).toBe("B\nItem original: 8");
});
test("combined report continues the numbering across documents",()=>{
 const rows=buildPendingReportRows([
  {document:"1",items:[{item_index:5,description:"A",fiscal_quantity:"3",unit:"kg"}]},
  {source_type:"requisition",document:"REQ-20261223-2101-1234",items:[
   {item_index:1,description:"B",requested_quantity:"1",unit:"l"},
   {item_index:3,description:"C",requested_quantity:"2",unit:"l"}]}
 ]);
 expect(rows.map(r=>r[0])).toEqual([1,2,3]);
 expect(rows[2][1]).toBe("REQ-20261223-2101-1234");
 expect(rows[2][3]).toBe("C\nItem original: 3");
});
