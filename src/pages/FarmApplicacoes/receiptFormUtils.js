// A confirmed zero is a completed physical check, never a pending receipt.
export const NON_RECEIPT_NOTE="Produto consta na NF, mas não foi entregue.";
export function receiptItemStatus(item){
 if(!item.confirmed||item.received_quantity==null)return "Pendente";
 const n=Number(item.received_quantity),expected=Number(item.expected_quantity??item.fiscal_quantity);
 if(n===0&&expected>0)return "Não recebido";
 return n===expected?"Conferido":"Divergência";
}
export function receiptQuantityNote(previous,value,manual=false){
 const defaultNote=manual?"Produto consta na requisição, mas não foi entregue.":NON_RECEIPT_NOTE;
 const zero=String(value).trim()!==""&&Number(value)===0;
 if(zero&&!previous.trim())return defaultNote;
 if(!zero&&previous===defaultNote)return "";
 return previous;
}
export function missingReceiptProduct(confirmed,canConfirm,catalogReady,chosen){
 return !confirmed&&canConfirm&&catalogReady&&!chosen;
}

export function receiptToday(now=new Date()){
 return new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
}
export function validReceiptDate(value,today=receiptToday()){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value>today)return false;
 const parsed=new Date(value+"T00:00:00Z");
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value&&value.slice(0,4)!=="0000";
}
export function displayReceiptDate(value){
 return value?value.split("-").reverse().join("/"):"—";
}
