// Poll only while the receipt screen is visible. The counter refresh is also
// the signal to revalidate the project list, even if the total did not change.
export const RECEIPT_SYNC_INTERVAL_MS=30000;

export function createReceiptReadGate(){
 let generation=0,foreground=false;
 return {
  start(silent=false){
   if(silent&&foreground)return null;
   foreground=!silent;
   return ++generation;
  },
  isCurrent(token){return token===generation;},
  finish(token){
   if(token!==generation)return false;
   foreground=false;
   return true;
  },
  invalidate(){generation++;foreground=false;}
 };
}

export function shouldRefreshReceiptList({mode,project,busy,loading,version,lastVersion}){
 return mode==="project"&&!!project&&!busy&&!loading&&version!=null&&version!==lastVersion;
}

// Server results are authoritative; only retain the detail if that receipt
// still belongs to the currently fetched project/filter. Its unchanged items
// keep their React keys, preserving locally entered quantities and notes.
export function retainReceiptSelection(selected,receipts){
 return selected!=null&&receipts.some(r=>r.id===selected)?selected:null;
}
