import { groupReview,assignReviewRows,sequencePlotNames,renameReviewRows } from "./reviewGroups";
const farm={farm:"Fazenda A",farm_code:"12"};
const destinations=[{farm:"Fazenda A",farm_code:"12",project:"Projeto A",project_code:"34"},{farm:"Fazenda A",farm_code:"12",project:"Projeto B",project_code:"35"}];
const rows=[
  {key:1,...destinations[0],plot:"F01",area:"12.5",points:[{lat:0,lng:0}]},
  {key:2,farm:"Fazenda A",project:"",plot:"T02",area:"10"},
  {key:3,farm:"Fazenda B",project:"Projeto C",plot:"T01",area:"5",farm_code:"13",project_code:"36"},
  {key:4,farm:"Fazenda B",project:"Projeto D",plot:"",area:"",source:"Excel"},
  {key:5,farm:"Fazenda C",project:"",plot:"",area:"",source:"Excel"},
  {key:6,farm:"",project:"Projeto XYZ",plot:"T03",area:"20"},
];
test("keeps empty declared and imported projects, farm-only rows, and unassigned records",()=>{
  const {groups,pending}=groupReview(rows,farm,destinations);
  expect(groups.map(g=>[g.name,g.projects.map(p=>[p.name,p.rows.map(r=>r.key)])])).toEqual([
    ["Fazenda A",[["Projeto A",[1]],["Projeto B",[]]]],
    ["Fazenda B",[["Projeto C",[3]],["Projeto D",[]]]],
    ["Fazenda C",[]],
  ]);
  expect(pending.map(r=>r.key)).toEqual([2,6]);
  expect(groups[0].projects[0].destination).toMatchObject(destinations[0]);
  expect(groups[1].projects[0].destination).toMatchObject({farm_code:"13",project_code:"36"});
});
test("reports code conflicts and retains original values for server validation",()=>{
  const extra={...rows[0],key:7,farm_code:"90",project_code:"91"};
  const {groups}=groupReview([...rows,extra],farm,destinations);
  expect(groups[0].codes).toEqual(["12","90"]);
  expect(groups[0].projects[0].codes).toEqual(["34","91"]);
  expect(groups[0].declaredCode).toBe("12");
  expect(groups[0].projects[0].declaredCode).toBe("34");
  expect(groups[0].projects[0].rows[1]).toBe(extra);
});
test("moves only selected rows and preserves geometry, source, area, and unique row identity",()=>{
  const result=assignReviewRows(rows,[1,2],destinations[1]);
  expect(result[0]).toEqual({...rows[0],...destinations[1]});
  expect(result[0].points).toBe(rows[0].points);
  expect(result[1]).toEqual({...rows[1],...destinations[1]});
  expect(result[2]).toBe(rows[2]);
  expect(assignReviewRows(rows,[1],destinations[0])[0]).toBe(rows[0]);
});

test("numbers selected rows in table order and preserves geometry and area",()=>{
  const scope=[{...rows[0],key:1,plot:"Área 1"},{...rows[0],key:2,plot:"Área 2"},{...rows[0],key:3,plot:"Área 3"}];
  const sequence=sequencePlotNames(scope,[3,1],{prefix:"tl",start:"9",digits:"2",projectCode:"34"});
  expect(sequence).toEqual({changes:[{key:1,plot:"TL09"},{key:3,plot:"TL10"}],error:""});
  const renamed=renameReviewRows(scope,sequence.changes);
  expect(renamed.map(r=>r.plot)).toEqual(["TL09","Área 2","TL10"]);
  expect(renamed[0].points).toBe(scope[0].points);
  expect(renamed[0].area).toBe(scope[0].area);
  expect(renamed[1]).toBe(scope[1]);
});
test("rejects collisions with unselected names, invalid inputs and excessive internal IDs",()=>{
  const scope=[{key:1,plot:"A01"},{key:2,plot:"tl01"},{key:3,plot:"B01"}];
  expect(sequencePlotNames(scope,[1],{prefix:"TL",start:"1",digits:"2"}).error).toMatch(/TL01 já está/);
  expect(sequencePlotNames(scope,[1,2],{prefix:"TL",start:"1",digits:"2"}).error).toBe("");
  expect(sequencePlotNames(scope,[1],{prefix:"A",start:"-1",digits:"2"}).error).toMatch(/número inicial/);
  expect(sequencePlotNames(scope,[1],{prefix:"A A",start:"1",digits:"2"}).error).toMatch(/prefixo/);
  expect(sequencePlotNames(scope,[1],{prefix:"ABCDEFGHIJ",start:"1",digits:"2",projectCode:"12"}).error).toMatch(/Nome muito longo/);
});
