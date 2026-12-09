import {cultureColor,executionColor,summarize} from "./progress";
import {cultureOptions,varietyOptions,filterPlantios,MISSING} from "./filters";
import {fitsLabel} from "./plot-label";
import {buildMapRows} from "./map-view";

const soy={id:1,cultura_id:1,cultura:"Soja",variedade_id:10,variedade:"Soja A",cor:"#227733",area_planejamento_plantio:30,area_colheita:10,inicializado_plantio:true};
const rice={id:2,cultura_id:2,cultura:"Arroz",variedade_id:20,variedade:"Arroz B",cor:"#ffcc88",area_planejamento_plantio:40};
const missing={id:3,cultura_id:null,cultura:null,variedade_id:null,variedade:null,cor:"#227733",area_planejamento_plantio:20,finalizado_plantio:true};
test("incomplete crop/variety stays white in either mode",()=>{
  for(const row of [missing,{...soy,variedade_id:null},{...soy,cultura:""}]){
    expect(cultureColor(row)).toBe("#ffffff");expect(executionColor(row)).toBe("#ffffff");
  }
  expect(cultureColor(soy).toLowerCase()).toBe("#227733");
});
test("options and totals use only loaded/filtered rows",()=>{
  const rows=[soy,rice,missing];
  expect(cultureOptions(rows).map(x=>x.nome)).toEqual(["Arroz","Soja","Sem cultura"]);
  expect(varietyOptions(rows,"1").map(x=>x.id)).toEqual(["10"]);
  expect(filterPlantios(rows,"", "20")).toEqual([rice]);
  expect(filterPlantios(rows,MISSING,MISSING)).toEqual([missing]);
  expect(summarize(filterPlantios(rows,"1","")).planned).toBe(30);
});
test("detail label fits actual polygon at sufficiently close zoom",()=>{
  const path=[{lat:-.001,lng:-.001},{lat:-.001,lng:.001},{lat:.001,lng:.001},{lat:.001,lng:-.001}];
  const center={lat:0,lng:0};
  expect(fitsLabel(path,center,12,100,48)).toBe(false);
  expect(fitsLabel(path,center,18,100,48)).toBe(true);
});

test("multiple crops and varieties combine OR within and AND across filters",()=>{
  const rows=[soy,rice,missing];
  expect(filterPlantios(rows,["1","2"],["10","20"])).toEqual([soy,rice]);
  expect(filterPlantios(rows,["1","2"],["20"])).toEqual([rice]);
  expect(varietyOptions(rows,["1","2"]).map(x=>x.id)).toEqual(["20","10"]);
  expect(filterPlantios(rows,[],[])).toEqual(rows);
});

test("executed map keeps in-progress crops distinct from pending and completed crops",()=>{
  const pending={...rice,id:4};
  const doing={...rice,id:5,inicializado_plantio:true};
  const done={...doing,id:6,finalizado_plantio:true};
  const harvested={...done,id:7,finalizado_colheita:true};
  const rows=buildMapRows([],[pending,doing,done,harvested,missing],"executado");
  expect(rows.map(row=>row.color.toLowerCase())).toEqual(["#ffffff","#ffd59d","#ffcc88","#ffcc88","#ffffff"]);
  expect(rows.map(row=>row.opacity)).toEqual([.24,.58,.7,.7,.3]);
  expect(buildMapRows([],[doing],"planejamento")[0]).toMatchObject({color:cultureColor(doing),opacity:.46});
});
