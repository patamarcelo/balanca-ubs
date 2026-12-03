import {buildMapRows,reportRows,reportTotals} from "./map-view";
import {buildKml} from "./exports";
const path=[{lat:-5,lng:-48},{lat:-5,lng:-47.99},{lat:-4.99,lng:-48}];
const base=[{id:1,id_talhao:"A01",area_total:30,map_geo_points:path},{id:2,id_talhao:"A02",area_total:40,map_geo_points:path},{id:3,id_talhao:"A03",area_total:10,map_geo_points:path}];
const rice={id:11,talhao_id:1,id_talhao:"A01",cultura_id:1,cultura:"Arroz",variedade_id:10,variedade:"IRGA",cor:"#ffcc88",area_planejamento_plantio:30,map_geo_points:path};
const soy={id:12,talhao_id:2,id_talhao:"A02",cultura_id:2,cultura:"Soja",variedade_id:20,variedade:"Soja A",cor:"#227733",area_planejamento_plantio:40,map_geo_points:path,inicializado_plantio:true,area_colheita:10};
const rows=(mode,options)=>buildMapRows(base,[rice,soy],mode,options);
test("planning and execution have different colors for an unplanted crop",()=>{
  expect(rows("planejamento").find(r=>r.id===11).color.toLowerCase()).toBe("#ffcc88");
  expect(rows("executado").find(r=>r.id===11).color).toBe("#ffffff");
});
test("filters keep full map white outside scope; report only focus",()=>{
  const view=rows("planejamento",{matchingIds:[11]});
  expect(view).toHaveLength(3);
  expect(view.find(r=>r.id===12).color).toBe("#ffffff");
  expect(reportRows(view).map(r=>r.id)).toEqual([11]);
  expect(reportTotals(view).planned).toBe(30);
});
test("manual selection intersects filters and controls report and KML colors",()=>{
  const view=rows("planejamento",{matchingIds:[11,12],selectedPlantioIds:[12]});
  expect(reportTotals(view)).toEqual({count:1,planned:40,executed:10,remaining:30});
  expect(view.find(r=>r.id===11).color).toBe("#ffffff");
  expect(view.find(r=>r.id===12).selected).toBe(true);
  expect(buildKml(view,{title:"Safira",subtitle:"Planejamento"}).content).toContain("337722");
});
test("base selection retains all context and limits total",()=>{
  const view=rows("base",{selectedBaseIds:[1]});
  expect(view).toHaveLength(3);
  expect(reportTotals(view).planned).toBe(30);
  expect(view.find(r=>r.id===2).color).toBe("#ffffff");
});
