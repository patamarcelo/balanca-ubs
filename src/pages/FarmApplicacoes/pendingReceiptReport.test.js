import {buildPendingReportRows} from "./receiptReport";
test("includes fiscal and requisition pending items only",()=>{
 const rows=buildPendingReportRows([
  {document:"123",series:"1",warehouse:"A",items:[{description:"Conferido",confirmed:true},{description:"Glifosato",fiscal_quantity:"10",unit:"l"}]},
  {source_type:"requisition",document:"REQ-1",warehouse:"B",items:[{description:"Flumyzin",requested_quantity:"25",unit:"kg"}]}
 ]);
 expect(rows).toHaveLength(2);
 expect(rows[0].slice(0,4)).toEqual(["NF 123 · Série 1","A","Glifosato","10 L"]);
 expect(rows[1].slice(0,4)).toEqual(["REQ-1","B","Flumyzin","25 Kg"]);
});
test("uses expected quantity when physical reference differs",()=>{
 expect(buildPendingReportRows([{document:"2",items:[{description:"P",expected_quantity:"5",fiscal_quantity:"10",unit:"l"}]}])[0][3]).toBe("5 L");
});
