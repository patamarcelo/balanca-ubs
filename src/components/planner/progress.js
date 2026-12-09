import Color from "color";

export const isExecuted = p => Boolean(p.inicializado_plantio || p.finalizado_plantio || p.finalizado_colheita);
export const isInProgress = p => Boolean(p.inicializado_plantio && !p.finalizado_plantio && !p.finalizado_colheita);
export const statusLabel = p => p.finalizado_colheita ? "Colhido" : p.finalizado_plantio ? "Plantado" : isInProgress(p) ? "Em plantio" : "A plantar";
export const areaNumber = value => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
export const plannedArea = p => areaNumber(p.area_planejamento_plantio);
export const executedArea = p => isExecuted(p) ? areaNumber(p.area_colheita) : 0;
export const remainingArea = p => Math.max(0, Math.round(plannedArea(p)*100)-Math.round(executedArea(p)*100))/100;
export const hasCulture = p => p.cultura_id != null && String(p.cultura || "").trim() !== "";
export const hasVariety = p => p.variedade_id != null && String(p.variedade || "").trim() !== "";
export const cultureColor = p => {
  if (!hasCulture(p) || !hasVariety(p)) return "#ffffff";
  try { return Color(p.cor || "#ffffff").hex(); } catch { return "#ffffff"; }
};
export const executionColor = p => !hasCulture(p) || !hasVariety(p) || !isExecuted(p) ? "#ffffff" : isInProgress(p) ? Color(cultureColor(p)).mix(Color("#ffffff"), 0.18).hex() : cultureColor(p);
export function summarize(rows) {
  const sum = fn => rows.reduce((acc,p) => acc+Math.round(fn(p)*100),0)/100;
  const planned=sum(plannedArea), executed=sum(executedArea);
  return {planned,executed,remaining:sum(remainingArea),percent:planned?executed/planned*100:0,
    pending:rows.filter(p=>!isExecuted(p)).length, doing:rows.filter(isInProgress).length,
    done:rows.filter(p=>p.finalizado_plantio || p.finalizado_colheita).length};
}
