import { guessColumns, excelRows, combineRows, payload } from "./imports";
const defaults = {farm:"Fazenda A",farm_code:"12",project:"Projeto A",project_code:"34"};
const poly = (name,area=10) => ({name,area,points:[{lat:0,lng:0},{lat:1,lng:1},{lat:0,lng:1}],source:"mapa.kml",index:1});

test("detects common official-area headers and retains the official area",()=>{
  const matrix=[["Fazenda","Projeto","Talhão","Área Planejada"],["Fazenda A","Projeto A","F01",12.3]];
  const excel=excelRows(matrix,guessColumns(matrix[0]),defaults);
  const rows=combineRows(excel,[poly("f01",14)],defaults);
  expect(rows).toHaveLength(1);
  expect(rows[0].area).toBe("12.3");
  expect(rows[0].geometricArea).toBe(14);
  expect(payload(rows).rows[0].points).toHaveLength(3);
});

test("does not inherit codes from a different destination",()=>{
  const matrix=[["Fazenda","Projeto","Talhão","Área oficial (ha)"],["Fazenda B","Projeto B","F01",3]];
  const [row]=excelRows(matrix,guessColumns(matrix[0]),defaults);
  expect(row.farm_code).toBe("");
  expect(row.project_code).toBe("");
  expect(row.area).toBe("3");
});

test("does not guess the destination of duplicate names",()=>{
  const excel=[{...defaults,plot:"F01",area:"10",source:"Excel"},{...defaults,project:"B",plot:"F01",area:"20",source:"Excel"}];
  const rows=combineRows(excel,[poly("F01")],defaults);
  expect(rows).toHaveLength(3);
  expect(rows[0].points).toBeUndefined();
  expect(rows[2].matchWarning).toBeTruthy();
});

test("KML only suggests area, manual works without files, and invalid polygons are omitted",()=>{
  const rows=combineRows([],[poly("F01",12.34),{name:"bad",error:"invalid"}],defaults);
  expect(rows).toHaveLength(1);
  expect(rows[0].area).toBe("12.34");
  expect(rows[0].areaSuggested).toBe(true);
  expect(combineRows([],[],defaults)[0].source).toBe("Manual");
});
