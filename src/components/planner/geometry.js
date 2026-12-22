export function toPath(points) {
  if (!Array.isArray(points)) return [];
  return points.map(p => ({ lat: Number(p.latitude ?? p.lat), lng: Number(p.longitude ?? p.lng) }))
    .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180);
}

export const toPoints = path => path.map(p => ({ latitude: String(p.lat), longitude: String(p.lng) }));
export const formatArea = n => Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ha";

export function suggestName(base, index) {
  let n = index + 1, suffix = "";
  while (n > 0) {
    n--;
    suffix = String.fromCharCode(65 + (n % 26)) + suffix;
    n = Math.floor(n / 26);
  }
  return base + suffix;
}


// An unmapped base plot can be planned by its official area; a malformed
// nonempty contour remains excluded until corrected.
export function selectableBaseIds(base, occupied) {
  return base.filter(t => !occupied.has(t.id) && !t.talhao_origem_id &&
    Number.isFinite(Number(t.area_total)) && Number(t.area_total)>0 &&
    (t.map_geo_points == null || (Array.isArray(t.map_geo_points) &&
      (t.map_geo_points.length===0 || toPath(t.map_geo_points).length>=3))))
    .map(t => t.id);
}
