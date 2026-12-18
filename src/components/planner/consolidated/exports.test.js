import { consolidateRows, filterRows, projectCodes, totals } from "./rows";
import { buildConsolidatedKml, buildConsolidatedPdf } from "./exports";

const path=[{lat:-5,lng:-48},{lat:-5,lng:-47.99},{lat:-4.99,lng:-48}];
const base=[{id:1,id_talhao:"01",area_total:30,map_geo_points:path},{id:2,id_talhao:"02",area_total:40,map_geo_points:[]}];
const crop={id:1,talhao_id:1,id_talhao:"01",cultura_id:1,cultura:"Soja",variedade_id:2,variedade:"A",cor:"#227733",area_planejamento_plantio:30,map_geo_points:path};
const projects=Array.from({length:45},(_,i)=>({id:i+1,nome:"Projeto Fazenda "+(i+1),id_d:"P"+(i+1)}));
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
test("KML keeps project folders, parcel names, unique internal feature IDs and transparent blank fill",()=>{
  const kml=buildConsolidatedKml(rows,meta);
  expect(kml.match(/<Polygon>/g)).toHaveLength(45);
  expect(kml.match(/<fill>0<\/fill>/g)).toHaveLength(45);
  expect(kml.match(/<name>01<\/name>/g)).toHaveLength(90);
  expect(kml).toContain("<name>Fazenda 1</name>");
  expect(kml).toContain("<name>Fazenda 45</name>");
  const featureIds=kml.match(/<Placemark id="[^"]+"/g);
  expect(new Set(featureIds).size).toBe(90);
  expect(kml.includes("<name>P1-01</name>")).toBe(false);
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
  projects.forEach(p=>expect(output).toContain("(Fazenda "+p.id+")"));
  expect(output.match(/\(01\)/g).length).toBeGreaterThanOrEqual(45);
  expect(output.match(/\(02 \*\)/g)).toHaveLength(45);
  expect(output.match(/\(30,00\)/g)).toHaveLength(45);
  expect(output.match(/\(40,00\)/g)).toHaveLength(45);
  expect(output.match(/\(70,00\)/g).length).toBeGreaterThanOrEqual(45);
});

test("overview labels parcels only by name and displays project subtotal in the area column",()=>{
  const project={id:104,nome:"Projeto Bernardo",id_d:"104"};
  const selected=consolidateRows(project,{base:[{...base[0],id_talhao:"F03",area_total:186.11}],plantios:[]},"base","104");
  expect(selected[0].label).toBe("104-F03");
  const output=buildConsolidatedPdf(selected,meta,"overview").output();
  expect(output.match(/\(F03\)/g)).toHaveLength(2);
  expect(output.includes("(104-F03)")).toBe(false);
  expect(output.match(/\(186,11\)/g)).toHaveLength(2);
  expect(output).toContain("(Bernardo)");
  expect(output.includes("(104")).toBe(false);
  for(const format of ["sheet","report"]){
    const pdf=buildConsolidatedPdf(selected,meta,format).output();
    expect(pdf).toContain("(Bernardo)");
    expect(pdf.includes("(104-F03)")).toBe(false);
    expect(pdf.includes("(104 |")).toBe(false);
  }
  const kml=buildConsolidatedKml(selected,meta);
  expect(kml.match(/<name>F03<\/name>/g)).toHaveLength(2);
  expect(kml.includes("<name>104-F03</name>")).toBe(false);
  expect(kml).toContain('<Data name="projeto_id"><value>104</value></Data>');
});
