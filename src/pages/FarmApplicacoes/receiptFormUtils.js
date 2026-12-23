// A confirmed zero is a completed physical check, never a pending receipt.
export const NON_RECEIPT_NOTE="Produto consta na NF, mas não foi entregue.";
export function receiptItemStatus(item){
 if(!item.confirmed||item.received_quantity==null)return "Pendente";
 const n=Number(item.received_quantity),expected=Number(item.expected_quantity??item.fiscal_quantity);
 if(n===0&&expected>0)return "Não recebido";
 return n===expected?"Conferido":"Divergência";
}
export function receiptQuantityNote(previous,value){
 const zero=String(value).trim()!==""&&Number(value)===0;
 if(zero&&!previous.trim())return NON_RECEIPT_NOTE;
 if(!zero&&previous===NON_RECEIPT_NOTE)return "";
 return previous;
}
export function missingReceiptProduct(confirmed,canConfirm,catalogReady,chosen){
 return !confirmed&&canConfirm&&catalogReady&&!chosen;
}
