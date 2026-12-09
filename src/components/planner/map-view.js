import { toPath } from "./geometry";
import { areaNumber, cultureColor, executionColor, executedArea, plannedArea, remainingArea, statusLabel, isExecuted, isInProgress, hasCulture, hasVariety } from "./progress";

export const SELECTED_STROKE="#64b5f6";
export function buildMapRows(base,plantios,mode,{matchingIds,selectedBaseIds=[],selectedPlantioIds=[]}={}) {
  const isBase=mode==="base";
  const matching=new Set(matchingIds ?? plantios.map(p=>p.id));
  const selected=new Set(isBase?selectedBaseIds:selectedPlantioIds);
  const manual=selected.size>0;
  const covered=new Set(isBase?[]:plantios.flatMap(p=>[p.talhao_id,p.talhao_origem_id].filter(Boolean)));
  const rows=base.filter(t=>isBase||!covered.has(t.id)).map(t=>{
    const checked=isBase&&selected.has(t.id);
    const inScope=isBase&&(!manual||checked);
    return {kind:"base",id:t.id,source:t,name:t.id_talhao,color:checked?"#7bc8ff":"#ffffff",
      strokeColor:checked?SELECTED_STROKE:"#ffffff",opacity:checked ? .4 : .2,selected:checked,
      inScope,filterMatch:isBase,status:"Base",planned:areaNumber(t.area_total),executed:null,remaining:null,
      path:toPath(t.map_geo_points),center:t.map_centro_id};
  });
  if(!isBase) plantios.forEach(p=>{
    const filterMatch=matching.has(p.id),checked=filterMatch&&selected.has(p.id);
    const inScope=filterMatch&&(!manual||checked);
    const color=inScope?(mode==="executado"?executionColor(p):cultureColor(p)):"#ffffff";
    const opacity=!inScope ? .24 : (!hasCulture(p)||!hasVariety(p)) ? .3 : mode==="executado" ? (!isExecuted(p) ? .24 : isInProgress(p) ? .58 : .7) : .46;
    rows.push({kind:"plantio",id:p.id,source:p,name:p.id_talhao,color,strokeColor:checked?SELECTED_STROKE:color,
      opacity,selected:checked,inScope,filterMatch,status:statusLabel(p),culture:p.cultura,variety:p.variedade,
      planned:plannedArea(p),executed:executedArea(p),remaining:remainingArea(p),path:toPath(p.map_geo_points),center:p.map_centro_id});
  });
  return rows;
}
export const reportRows = rows => rows.filter(row=>row.inScope);
export function reportTotals(rows) {
  const scope=reportRows(rows);
  const sum=key=>scope.reduce((total,row)=>total+Math.round(Number(row[key]||0)*100),0)/100;
  return {count:scope.length,planned:sum("planned"),executed:sum("executed"),remaining:sum("remaining")};
}
