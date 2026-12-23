import {movementDirection,filterStockMovements,uniqueStockMovements,loadStockMovementPages,filterStockPeriod} from "./stockMovementDirection";
test("classifies all physical stock movement kinds including reversals",()=>{
 const inbound=["opening","entry","adjustment_in","ap_return","ap_reverse_in","manual_reverse_in"];
 const outbound=["exit","adjustment_out","ap_exit","ap_reverse_out","manual_reverse_out"];
 expect(inbound.map(movementDirection)).toEqual(inbound.map(()=>"in"));
 expect(outbound.map(movementDirection)).toEqual(outbound.map(()=>"out"));
 expect(movementDirection("unknown")).toBe(null);
});
test("filters only movement rows, retains reversed originals, unknowns under all, and original order",()=>{
 const rows=[{id:1,kind:"entry",reversed:true},{id:2,kind:"manual_reverse_out"},{id:3,kind:"unknown"},{id:4,kind:"ap_return"}];
 expect(filterStockMovements(rows,"all")).toBe(rows);
 expect(filterStockMovements(rows,"in").map(r=>r.id)).toEqual([1,4]);
 expect(filterStockMovements(rows,"out").map(r=>r.id)).toEqual([2]);
 expect(rows.length).toBe(4);
 expect(uniqueStockMovements([...rows,rows[1]]).map(r=>r.id)).toEqual([1,2,3,4]);
});

test("consolidated direction includes later pages and discards restricted rows",async()=>{
 const requested=[];
 const rows=await loadStockMovementPages({movement_count:4,page_size:2,movements:[{id:1,kind:"entry"},{id:2,kind:"entry"}]},async page=>{
  requested.push(page);return {movements:[{id:3,kind:"exit"},{id:4,kind:"exit",restricted_project:true}]};
 });
 expect(requested).toEqual([2]);
 expect(filterStockMovements(rows,"out").map(r=>r.id)).toEqual([3]);
 expect(await loadStockMovementPages({movement_count:2,page_size:1,movements:[{id:1}]},async()=>{throw Error("cancelled")},()=>false)).toEqual([]);
});

test("period filters effective date, including both endpoints, without mutating movement rows",()=>{
 const rows=[
  {id:1,movement_date:"2026-12-01",created_at:"2026-12-21",kind:"entry"},
  {id:2,movement_date:"2026-12-10",created_at:"2026-12-21",kind:"exit"},
  {id:3,movement_date:null,created_at:"2026-12-15",kind:"entry"},
  {id:4,movement_date:"2026-12-23",created_at:"2026-12-23",kind:"entry"}
 ];
 const effective=m=>m.movement_date||m.created_at;
 expect(filterStockPeriod(rows,"","",effective)).toBe(rows);
 expect(filterStockPeriod(rows,"2026-12-10","2026-12-15",effective).map(m=>m.id)).toEqual([2,3]);
 expect(filterStockPeriod(rows,"","2026-12-10",effective).map(m=>m.id)).toEqual([1,2]);
 expect(filterStockPeriod(rows,"2026-12-15","",effective).map(m=>m.id)).toEqual([3,4]);
 expect(filterStockPeriod(rows,"2026-12-15","2026-12-10",effective)).toEqual([]);
 expect(filterStockPeriod(filterStockMovements(rows,"in"),"2026-12-10","2026-12-15",effective).map(m=>m.id)).toEqual([3]);
});
