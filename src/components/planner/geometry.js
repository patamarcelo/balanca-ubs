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
