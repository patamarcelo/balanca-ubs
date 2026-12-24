import {receiptItemStatus,receiptQuantityNote,missingReceiptProduct,NON_RECEIPT_NOTE,receiptToday,validReceiptDate,displayReceiptDate} from "./receiptFormUtils";
import {buildReceiptReportRows} from "./receiptReport";

test("zero confirmed is not pending and is shown in report",()=>{
 const item={id:1,description:"Produto",confirmed:true,fiscal_quantity:100,expected_quantity:100,received_quantity:0,unit:"l"};
 expect(receiptItemStatus(item)).toBe("Não recebido");
 expect(buildReceiptReportRows([item])[0][5]).toBe("Não recebido");
 expect(receiptItemStatus({...item,confirmed:false})).toBe("Pendente");
 expect(receiptItemStatus({...item,received_quantity:25})).toBe("Divergência");
 expect(receiptItemStatus({...item,received_quantity:100})).toBe("Conferido");
});
test("default justification is cleared only if it was automatic and receipt quantity changes",()=>{
 expect(receiptQuantityNote("","0")).toBe(NON_RECEIPT_NOTE);
 expect(receiptQuantityNote(NON_RECEIPT_NOTE,"100")).toBe("");
 expect(receiptQuantityNote("Custom","0")).toBe("Custom");
 expect(receiptQuantityNote("Custom","100")).toBe("Custom");
 expect(receiptQuantityNote("","")).toBe("");
});
test("product is highlighted only when a check can be made and no product is selected",()=>{
 expect(missingReceiptProduct(false,true,true,null)).toBe(true);
 expect(missingReceiptProduct(false,true,true,{id:1})).toBe(false);
 expect(missingReceiptProduct(false,true,false,null)).toBe(false);
 expect(missingReceiptProduct(true,true,true,null)).toBe(false);
 expect(missingReceiptProduct(false,false,true,null)).toBe(false);
});

test("effective receipt day defaults to Brazil local date and validates retroactive days",()=>{
 expect(receiptToday(new Date("2026-12-24T01:00:00Z"))).toBe("2026-12-23");
 expect(validReceiptDate("2026-12-10","2026-12-23")).toBe(true);
 expect(validReceiptDate("2026-12-23","2026-12-23")).toBe(true);
 expect(validReceiptDate("2026-12-24","2026-12-23")).toBe(false);
 expect(validReceiptDate("2026-02-30","2026-12-23")).toBe(false);
 expect(validReceiptDate("","2026-12-23")).toBe(false);
 expect(validReceiptDate("23/12/2026","2026-12-23")).toBe(false);
 expect(displayReceiptDate("2026-12-10")).toBe("10/12/2026");
});
test("report displays effective date for positive or zero receipt",()=>{
 const item={id:1,description:"Produto",confirmed:true,fiscal_quantity:100,received_quantity:0,unit:"l",movement_date:"2026-12-10"};
 expect(buildReceiptReportRows([item])[0][3]).toBe("0 L\n10/12/2026");
 expect(buildReceiptReportRows([{...item,received_quantity:100}])[0][3]).toBe("100 L\n10/12/2026");
});

