import { isOpenApplication, applicationCountLabel, normalizeOpenApplicationCounts } from "./applicationCountUtils";

test.each(["sought", "active"])("counts %s as open", status => {
 expect(isOpenApplication({status})).toBe(true);
});
test.each(["closed", "finalized", "canceled", "cancelled", undefined])("excludes %s from open count", status => {
 expect(isOpenApplication({status})).toBe(false);
});
test("ignores counts outside the authorized project scope", () => {
 expect(normalizeOpenApplicationCounts({by_project:{"1":250,"2":0,"99":9}}, "uid:1,2")).toEqual({"1":250,"2":0});
});
test("distinguishes valid zero and malformed numbers", () => {
 expect(normalizeOpenApplicationCounts({by_project:{}}, "uid:1")).toEqual({});
 expect(normalizeOpenApplicationCounts({by_project:{"1":0}}, "uid:1")).toEqual({"1":0});
 for (const count of [-1, 1.5, "4", null]) {
  expect(normalizeOpenApplicationCounts({by_project:{"1":count}}, "uid:1")).toBeNull();
 }
 expect(normalizeOpenApplicationCounts({}, "uid:1")).toBeNull();
});
test("has accessible singular and plural labels", () => {
 expect(applicationCountLabel(1)).toBe("1 aplicação aberta");
 expect(applicationCountLabel(3)).toBe("3 aplicações abertas");
});
