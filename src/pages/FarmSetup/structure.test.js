import { projectDestinations, destinationFor, validateStructure, setupPayload, structureSummary } from "./structure";
import { combineRows } from "./imports";

const farm={farm:"Fazenda A",farm_code:"12"};
const projects=[{key:1,name:"Projeto A",code:"34"},{key:2,name:"Projeto B",code:"35"}];
const destinations=projectDestinations(farm,projects);
const [a,b]=destinations;
const poly=(destination,name="F01")=>({destination,name,area:12,points:[{lat:0,lng:0},{lat:1,lng:1},{lat:0,lng:1}],source:"mapa.kml",index:1});
test("structure alone persists all projects and supports farm only",()=>{
  validateStructure(farm,projects);
  expect(setupPayload([],farm,destinations).rows).toEqual([
    {farm:"Fazenda A",farm_code:"12",project:"Projeto A",project_code:"34",plot:"",area:""},
    {farm:"Fazenda A",farm_code:"12",project:"Projeto B",project_code:"35",plot:"",area:""},
  ]);
  expect(setupPayload([],farm,[]).rows[0]).toMatchObject({farm:"Fazenda A",project:"",plot:""});
  expect(destinationFor(farm,destinations,null).project).toBe("");
  expect(destinationFor(farm,[a],null).project).toBe("Projeto A");
});
test("equal plot names with explicit KML destinations preserve each official area",()=>{
  const rows=combineRows([{...a,plot:"F01",area:"10",source:"Excel"},{...b,plot:"F01",area:"20",source:"Excel"}],
    [poly(a),poly(b)],destinationFor(farm,destinations,""),{fallbackManual:false});
  expect(rows).toHaveLength(2);
  expect(rows.map(r=>[r.project,r.area,r.points.length])).toEqual([["Projeto A","10",3],["Projeto B","20",3]]);
  expect(structureSummary(rows,destinations).map(r=>r.plots)).toEqual([1,1]);
});
test("a single KML batch can target one project without creating plots for another",()=>{
  const rows=combineRows([], [poly(a)],destinationFor(farm,destinations,""),{fallbackManual:false});
  expect(structureSummary(rows,destinations).map(r=>[r.plots,r.mapped])).toEqual([[1,1],[0,0]]);
  expect(setupPayload(rows,farm,destinations).rows).toHaveLength(3);
});
test("does not guess project for unassigned polygon or permit duplicate project names",()=>{
  const rows=combineRows([], [poly(destinationFor(farm,destinations,""))],destinationFor(farm,destinations,""),{fallbackManual:false});
  expect(rows[0].project).toBe("");
  expect(()=>setupPayload(rows,farm,destinations)).toThrow("projeto de destino");
  expect(()=>validateStructure(farm,[...projects,{key:3,name:"projeto A",code:""}])).toThrow("nomes diferentes");
  expect(()=>validateStructure(farm,[...projects,{key:3,name:"Projeto C",code:"35"}])).toThrow("códigos distintos");
});
