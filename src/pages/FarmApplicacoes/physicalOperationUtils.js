export function validPositiveQuantity(value,max=1e12){
 const text=String(value??"").trim();
 if(!/^\d+(?:[,.]\d{1,6})?$/.test(text))return false;
 const n=Number(text.replace(",","."));
 return Number.isFinite(n)&&n>0&&n<1e12&&n<=Number(max);
}
