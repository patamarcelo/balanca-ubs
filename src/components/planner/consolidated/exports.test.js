import { consolidateRows, filterRows, projectCodes, totals } from "./rows";
import { buildConsolidatedKml, buildConsolidatedPdf } from "./exports";

const path=[{lat:-5,lng:-48},{lat:-5,lng:-47.99},{lat:-4.99,lng:-48}];
const base=[{id:1,id_talhao:"01",area_total:30,map_geo_points:path},{id:2,id_talhao:"02",area_total:40,map_geo_points:[]}];
const crop={id:1,talhao_id:1,id_talhao:"01",cultura_id:1,cultura:"Soja",variedade_id:2,variedade:"A",cor:"#227733",area_planejamento_plantio:30,map_geo_points:path};
const projects=Array.from({length:45},(_,i)=>({id:i+1,nome:"Projeto "+(i+1),id_d:"P"+(i+1)}));
const codes=projectCodes(projects);
const rows=projects.flatMap(p=>consolidateRows(p,{base,plantios:[crop]},"base",codes[p.id]));
const meta={title:"Mapa consolidado",subtitle:"Mapa base",mode:"base",paper:"a4",colorMode:"blank"};
test("same-named parcels in 45 projects retain distinct keys and correct official area",()=>{
  expect(new Set(rows.map(r=>r.key)).size).toBe(90);
  expect(new Set(rows.map(r=>r.label)).size).toBe(90);
  expect(totals(rows)).toMatchObject({count:90,planned:3150,missing:45});
});
test("planning does not double count base areas and filters by crop",()=>{
  const planted=consolidateRows(projects[0],{base,plantios:[crop]},"planejamento",codes[1]);
  expect(planted).toHaveLength(1);
  expect(totals(planted).planned).toBe(30);
  expect(filterRows(planted,["1"],["2"])).toHaveLength(1);
  expect(filterRows(planted,["9"],[])).toHaveLength(0);
});
test("KML keeps project folders, unique parcel labels and transparent blank fill",()=>{
  const kml=buildConsolidatedKml(rows,meta);
  expect(kml.match(/<Polygon>/g)).toHaveLength(45);
  expect(kml.match(/<fill>0<\/fill>/g)).toHaveLength(45);
  expect(kml).toContain("<name>P1-01</name>");
  expect(kml).toContain("<name>P45-01</name>");
  const planted=consolidateRows(projects[0],{base,plantios:[crop]},"planejamento",codes[1]);
  expect(buildConsolidatedKml(planted,{...meta,colorMode:"color"})).toContain("99337722");
});
test("PDF formats handle 45 projects with 6 projects per sheet and paginated detail",()=>{
  expect(buildConsolidatedPdf(rows,meta,"overview").getNumberOfPages()).toBeGreaterThan(1);
  expect(buildConsolidatedPdf(rows,meta,"sheet").getNumberOfPages()).toBe(8);
  expect(buildConsolidatedPdf(rows,meta,"report").getNumberOfPages()).toBeGreaterThanOrEqual(46);
});

test("overview keeps a compact list beside the map and all project sections on continuation pages",()=>{
  const small=buildConsolidatedPdf(rows.slice(0,6),meta,"overview");
  expect(small.getNumberOfPages()).toBe(1);
  const full=buildConsolidatedPdf(rows,meta,"overview");
  const output=full.output();
  projects.forEach(p=>expect(output).toMatch(new RegExp("\\("+p.id_d+" .{1,3} "+p.id+"\\)")));
  expect(output.match(/\(01\)/g)).toHaveLength(45);
  expect(output.match(/\(02 \*\)/g)).toHaveLength(45);
  expect(output.match(/\(30,00\)/g)).toHaveLength(45);
  expect(output.match(/\(40,00\)/g)).toHaveLength(45);
});
