// Presentation only: preserve API units for calculations and payloads.
const labels = { l: "L", kg: "Kg", un: "Un", ml: "mL", g: "g", ha: "ha" };
export function formatUnit(value) {
 const raw = String(value ?? "").trim();
 const key = raw.toLowerCase();
 const dosage = key.match(/^(.+)(?:_ha|\/ha)$/);
 return dosage ? (labels[dosage[1]] || dosage[1]) + "/ha" : labels[key] || raw;
}
export function formatQuantityUnit(value) {
 return formatUnit(String(value ?? "").replace(/(?:_ha|\/ha)$/i, ""));
}
