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
export const cultureColor = p => {
  try { return Color(p.cor || "#50a773").hex(); } catch { return "#50a773"; }
};
export const executionColor = p => !isExecuted(p) ? "#ffffff" : isInProgress(p) ? Color(cultureColor(p)).lighten(0.3).hex() : cultureColor(p);
export function summarize(rows) {
  const sum = fn => rows.reduce((acc,p) => acc+Math.round(fn(p)*100),0)/100;
  const planned=sum(plannedArea), executed=sum(executedArea);
  return {planned,executed,remaining:sum(remainingArea),percent:planned?executed/planned*100:0,
    pending:rows.filter(p=>!isExecuted(p)).length, doing:rows.filter(isInProgress).length,
    done:rows.filter(p=>p.finalizado_plantio || p.finalizado_colheita).length};
}
