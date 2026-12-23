import {receiptItemStatus,receiptQuantityNote,missingReceiptProduct,NON_RECEIPT_NOTE} from "./receiptFormUtils";
import {buildReceiptReportRows} from "./receiptReport";

test("zero confirmed is not pending and is shown in report",()=>{
 const item={id:1,description:"Produto",confirmed:true,fiscal_quantity:100,expected_quantity:100,received_quantity:0,unit:"l"};
 expect(receiptItemStatus(item)).toBe("Não recebido");
 expect(buildReceiptReportRows([item])[0][6]).toBe("Não recebido");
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
