import {createReceiptReadGate,shouldRefreshReceiptList,retainReceiptSelection,RECEIPT_SYNC_INTERVAL_MS} from "./receiptSyncUtils";

test("each successful count refresh revalidates project rows including unchanged totals",()=>{
 const state={mode:"project",project:12,busy:false,loading:false,version:2,lastVersion:1};
 expect(shouldRefreshReceiptList(state)).toBe(true);
 expect(shouldRefreshReceiptList({...state,lastVersion:2})).toBe(false);
 expect(shouldRefreshReceiptList({...state,version:3,lastVersion:2})).toBe(true);
 expect(RECEIPT_SYNC_INTERVAL_MS).toBe(30000);
});

test("refresh waits while a foreground load or confirmation is running",()=>{
 const state={mode:"project",project:12,busy:false,loading:false,version:2,lastVersion:1};
 expect(shouldRefreshReceiptList({...state,busy:true})).toBe(false);
 expect(shouldRefreshReceiptList({...state,loading:true})).toBe(false);
 expect(shouldRefreshReceiptList({...state,mode:"admin"})).toBe(false);
 expect(shouldRefreshReceiptList({...state,project:null})).toBe(false);
 const gate=createReceiptReadGate();
 const foreground=gate.start();
 expect(gate.start(true)).toBe(null);
 expect(gate.isCurrent(foreground)).toBe(true);
 expect(gate.finish(foreground)).toBe(true);
 expect(gate.start(true)).not.toBe(null);
});

test("a stale background response cannot replace a newer refresh or mutation",()=>{
 const gate=createReceiptReadGate();
 const first=gate.start(true);
 const newer=gate.start(true);
 expect(gate.isCurrent(first)).toBe(false);
 expect(gate.finish(first)).toBe(false);
 expect(gate.isCurrent(newer)).toBe(true);
 gate.invalidate();
 expect(gate.isCurrent(newer)).toBe(false);
 expect(gate.finish(newer)).toBe(false);
});

test("scope change supersedes an in-flight silent refresh",()=>{
 const gate=createReceiptReadGate();
 const old=gate.start(true);
 const newScope=gate.start();
 expect(gate.isCurrent(old)).toBe(false);
 expect(gate.finish(old)).toBe(false);
 expect(gate.start(true)).toBe(null);
 expect(gate.finish(newScope)).toBe(true);
});

test("new rows preserve the expanded receipt, removed or cancelled rows clear it",()=>{
 const original={id:9,status:"pending",items:[{id:1}]};
 const added={id:10,status:"pending",items:[{id:2}]};
 expect(retainReceiptSelection(9,[added,original])).toBe(9);
 expect(retainReceiptSelection(9,[added])).toBe(null);
 expect(retainReceiptSelection(null,[added,original])).toBe(null);
});
