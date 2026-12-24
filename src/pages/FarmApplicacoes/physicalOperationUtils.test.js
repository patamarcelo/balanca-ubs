import {validPositiveQuantity} from "./physicalOperationUtils";
import {movementDirection} from "./stockMovementDirection";
import {buildReceiptReportRows} from "./receiptReport";
import {receiptQuantityNote} from "./receiptFormUtils";
test.each(["1","10,125","0.000001","100"])("valid quantity %s", value=>expect(validPositiveQuantity(value,100)).toBe(true));
test.each(["0","-1","100.000001","abc","1e2","0.0000001",""])("reject invalid or overbalance quantity %s", value=>expect(validPositiveQuantity(value,100)).toBe(false));
test("transfer directions are physical entries and exits",()=>{
 expect(movementDirection("transfer_in")).toBe("in");expect(movementDirection("transfer_out")).toBe("out");
});
test("requisition report compares requested quantity with received quantity",()=>{
 const [row]=buildReceiptReportRows([{description:"Product",requested_quantity:"20",fiscal_quantity:null,expected_quantity:"20",unit:"kg",received_quantity:"15",confirmed:true}]);
 expect(row[2]).toBe("20 Kg");expect(row[4]).toBe("-5");expect(row[5]).toBe("Divergência");
});
test("zero receipt note distinguishes manual request",()=>{
 expect(receiptQuantityNote("","0",true)).toContain("requisição");
});

