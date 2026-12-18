import { buildMapRows } from "../map-view";

export const projectName = p => String(p.nome || p.id).replace(/^Projeto\s+/i, "").trim();
export const rowKey = (projectId, kind, id) => JSON.stringify([String(projectId), kind, String(id)]);
export const validPolygon = row => row.path.length >= 3 && new Set(row.path.map(p => p.lat + "," + p.lng)).size >= 3;
export const sortedProjects = projects => [...projects].sort((a,b)=>projectName(a).localeCompare(projectName(b),"pt-BR",{numeric:true}));
export function projectCodes(projects) {
  const candidates = projects.map(p => String(p.id_d ?? "").trim());
  const used=new Set();
  return Object.fromEntries(projects.map((p,i)=>{
    let code=candidates[i]&&candidates.filter(c=>c.toUpperCase()===candidates[i].toUpperCase()).length===1?candidates[i]:"P"+p.id;
    while(used.has(code.toUpperCase()))code="P"+code+"-"+p.id;
    used.add(code.toUpperCase());
    return [p.id,code];
  }));
}
export function consolidateRows(project, data, mode, code) {
  // Base and planted areas must never be added together. The standalone
  // planner also treats uncovered base polygons as context only.
  return buildMapRows(data.base, data.plantios, mode)
    .filter(row => mode==="base" ? row.kind==="base" : row.kind==="plantio")
    .map(row => ({
      ...row, projectId:project.id, projectName:projectName(project), code,
      key:rowKey(project.id,row.kind,row.id), label:code+"-"+row.name,
      color:row.color,
    }))
    .sort((a,b)=>String(a.name).localeCompare(String(b.name),"pt-BR",{numeric:true}));
}
export function totals(rows) {
  const sum = key => rows.reduce((acc,row)=>acc+Math.round(Number(row[key]||0)*100),0)/100;
  return {count:rows.length,planned:sum("planned"),executed:sum("executed"),remaining:sum("remaining"),missing:rows.filter(row=>!validPolygon(row)).length};
}
export function filterRows(rows, cultures, varieties) {
  return rows.filter(row=>(!cultures.length||cultures.includes(String(row.source.cultura_id))) &&
    (!varieties.length||varieties.includes(String(row.source.variedade_id))));
}
export function coloredRows(rows, colorMode) {
  return rows.map(row=>({...row,color:colorMode==="blank"?"#ffffff":row.color,
    strokeColor:"#202020",opacity:colorMode==="blank"?0:0.55}));
}
