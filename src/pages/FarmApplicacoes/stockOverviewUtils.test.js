import {orderedReceiptItems,buildReceiptReportRows} from "./receiptReport";
import {overviewParams,selectedOptions} from "./stockOverviewUtils";

test("pending items move above confirmed without changing original fiscal order",()=>{
 const items=[{id:1,item_index:1,confirmed:true},{id:2,item_index:2,confirmed:false},{id:3,item_index:3,confirmed:true}];
 expect(orderedReceiptItems(items).map(i=>i.id)).toEqual([2,1,3]);
 expect(items.map(i=>i.id)).toEqual([1,2,3]);
});

test("report distinguishes zero received, missing confirmation and fiscal unit mismatch",()=>{
 const rows=buildReceiptReportRows([
  {id:1,item_index:1,description:"Fiscal",product:"Estoque A",confirmed:true,fiscal_quantity:120,fiscal_unit:"BD",received_quantity:110,received_unit:"kg"},
  {id:2,item_index:2,description:"Pending",confirmed:false,fiscal_quantity:20,unit:"l"},
  {id:3,item_index:3,description:"Not received",confirmed:true,fiscal_quantity:10,unit:"l",received_quantity:0,received_unit:"l"}
 ]);
 expect(rows[0][1]).toContain("Estoque: Estoque A");
 expect(rows[0].slice(2,7)).toEqual(["120 BD","—","110 Kg","-10","Divergência"]);
 expect(rows[1][4]).toBe("_______________");
 expect(rows[1][6]).toBe("Pendente");
 expect(rows[2][4]).toBe("0 L");
 expect(rows[2][5]).toBe("-10");
});

test("API filters distinguish all and empty selections",()=>{
 expect(new URLSearchParams(overviewParams({farmIds:null,warehouseIds:null})).has("farm_ids")).toBe(false);
 expect(new URLSearchParams(overviewParams({farmIds:[],warehouseIds:null})).get("farm_ids")).toBe("");
 expect(new URLSearchParams(overviewParams({farmIds:[1,2],warehouseIds:[3],q:" product ",page:2})).get("q")).toBe("product");
 expect(selectedOptions([{id:1},{id:2}],[2])).toEqual([{id:2}]);
});
