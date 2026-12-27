import { sortPlotRows, groupProgressPreview, formatDisplayDose } from "./detailTableUtils";

test("orders naturally without mutating the source or changing source indexes", () => {
  const rows = ["L10", "L02", "L1", "L03", "L2", "", "A12", "A2"].map(name => ({plantation:{name}}));
  const original = rows.slice();
  const sorted = sortPlotRows(rows);
  expect(sorted.map(({row})=>row.plantation.name)).toEqual(["A2","A12","L1","L02","L2","L03","L10",""]);
  expect(rows).toEqual(original);
  expect(sorted.every(({row,sourceIndex})=>row===original[sourceIndex])).toBe(true);
});

test("displays meaningful dosage decimals with no trailing zeros", () => {
  expect(formatDisplayDose("4.000000")).toBe("4");
  expect(formatDisplayDose("0.040000")).toBe("0,04");
  expect(formatDisplayDose("0.012345")).toBe("0,012345");
  expect(formatDisplayDose(0)).toBe("0");
  expect(formatDisplayDose(null)).toBe("—");
});

test("limits the history preview even if multiple records fall on one day", () => {
  const items = [
    {id:1,date:"2026-12-24"}, {id:2,date:"2026-12-26"}, {id:3,date:"2026-12-26"},
    {id:4,date:"2026-12-26"}, {id:5,date:"2026-12-26"}, {id:6,date:"2026-12-25"}
  ];
  const groups=groupProgressPreview(items);
  expect(groups.map(g=>g.day)).toEqual(["2026-12-26","2026-12-25","2026-12-24"]);
  expect(groups.flatMap(g=>g.preview.map(({p})=>p.id))).toEqual([5,4,3]);
  expect(groups.flatMap(g=>g.extra.map(({p})=>p.id))).toEqual([2,6,1]);
  expect(groups.flatMap(g=>g.items.map(({p})=>p.id))).toEqual([5,4,3,2,6,1]);
});
