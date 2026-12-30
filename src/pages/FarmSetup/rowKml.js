// The existing server parser independently checks KML geometry. A row can
// receive exactly one contour; replacing a map requires explicit intent.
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

export function applyRowKml(rows,key,polygon,{replace=false}={}) {
  return rows.map(row=>{
    if(row.key!==key || (row.points?.length&&!replace))return row;
    const replacing=!!row.points?.length;
    const hasArea=String(row.area??"").trim()!=="";
    // A manually entered official area is independent from the map. If it
    // was only a suggestion from the old KML, refresh that suggestion.
    const suggestArea=!hasArea||(replacing&&row.areaSuggested);
    const sourcePrefix=replacing
      ? (/^(Excel|Manual)(?:\b|$)/.test(row.source||"")?row.source.split(" + ")[0]:"")
      : row.source;
    return {
      ...row,
      plot:replacing||row.plot?.trim()?row.plot:(polygon.name||""),
      area:suggestArea?String(polygon.area):row.area,
      areaSuggested:!!suggestArea,
      points:polygon.points,
      geometricArea:polygon.area,
      geometricCenter:polygon.center,
      source:[sourcePrefix,`${polygon.source} • ${polygon.index??1}`].filter(Boolean).join(" + "),
      directGeometry:true,
    };
  });
}
