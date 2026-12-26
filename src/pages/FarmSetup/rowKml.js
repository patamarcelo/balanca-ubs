// The existing server parser independently checks KML geometry. A row can
// receive exactly one contour; never insert a second row or replace a map.
export function rowKmlCandidates(result, filename) {
  const warnings=Array.isArray(result?.errors)?[...result.errors]:[];
  const valid=[];
  for (const polygon of result?.polygons||[]) {
    if (polygon.error || !Array.isArray(polygon.points) || polygon.points.length<3 ||
        polygon.area==null || !Number.isFinite(Number(polygon.area)) || Number(polygon.area)<0) {
      warnings.push(`${polygon.source||filename} • polígono ${polygon.index??"?"}: ${polygon.error||"geometria inválida"}`);
    } else valid.push({...polygon,source:polygon.source||filename});
  }
  return {valid,warnings};
}

export function applyRowKml(rows,key,polygon) {
  return rows.map(row=>{
    if(row.key!==key || row.points?.length)return row;
    const hasArea=String(row.area??"").trim()!=="";
    return {
      ...row,
      plot:row.plot?.trim()?row.plot:(polygon.name||""),
      area:hasArea?row.area:String(polygon.area),
      areaSuggested:hasArea?!!row.areaSuggested:true,
      points:polygon.points,
      geometricArea:polygon.area,
      geometricCenter:polygon.center,
      source:[row.source,`${polygon.source} • ${polygon.index??1}`].filter(Boolean).join(" + "),
      directGeometry:true,
    };
  });
}
