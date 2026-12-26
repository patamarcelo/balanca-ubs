// File data is a draft only. The server independently validates every row.
export const fields = [
  ["farm", "Fazenda", ["fazenda", "nome fazenda", "farm"]],
  ["farm_code", "Código fazenda", ["codigo fazenda", "id fazenda", "id_d fazenda"]],
  ["project", "Projeto", ["projeto", "nome projeto", "project"]],
  ["project_code", "Código projeto", ["codigo projeto", "id projeto", "id_d projeto"]],
  ["plot", "Talhão", ["talhao", "id talhao", "id_talhao", "parcela"]],
  ["area", "Área oficial (ha)", ["area", "area ha", "area oficial", "area oficial ha", "area planejada", "area total", "area total ha"]],
];

const normalize = value => String(value ?? "").trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const matchName = value => String(value ?? "").trim().toLocaleLowerCase("pt-BR");
const headerKey = value => normalize(value).replace(/[()]/g, "").replace(/\s+/g, " ");

export function guessColumns(headers) {
  return Object.fromEntries(fields.map(([key, , aliases]) => [key, String(headers.findIndex(h => aliases.includes(headerKey(h))))]));
}

export function excelRows(matrix, mapping, defaults) {
  if (!matrix || matrix.length < 2) throw new Error("A planilha não contém linhas de dados.");
  const columns = Object.values(mapping).filter(v => v !== "-1").map(Number);
  if (new Set(columns).size !== columns.length) throw new Error("Uma coluna não pode representar dois campos.");
  if (!columns.length) throw new Error("Associe pelo menos uma coluna da planilha.");
  const rows = matrix.slice(1).map((row,index)=>({row,index})).filter(({row}) => row.some(v => String(v ?? "").trim() !== ""));
  if (rows.length > 1000) throw new Error("Limite de 1.000 linhas por lote. Divida a planilha.");
  return rows.map(({row,index}) => {
    const out = { ...defaults, plot: "", area: "", source: `Excel • linha ${index + 2}` };
    fields.forEach(([key]) => {
      const col = Number(mapping[key] ?? -1);
      const value = col >= 0 ? String(row[col] ?? "").trim() : "";
      if (value) out[key] = value;
    });
    // A code from the default destination never belongs to a different
    // farm/project supplied by a spreadsheet.
    const explicit = key => Number(mapping[key] ?? -1) >= 0 && String(row[Number(mapping[key])] ?? "").trim() !== "";
    if (matchName(out.farm) !== matchName(defaults.farm)) {
      if (!explicit("farm_code")) out.farm_code = "";
      if (!explicit("project")) out.project = "";
      if (!explicit("project_code")) out.project_code = "";
    }
    if (matchName(out.project) !== matchName(defaults.project) && !explicit("project_code")) out.project_code = "";
    return out;
  });
}

export function combineRows(excel, polygons, defaults) {
  const rows = excel.map(row => ({ ...row }));
  const valid = polygons.filter(p => !p.error);
  const matches = new Map();
  valid.forEach(p => {
    const key = matchName(p.name);
    matches.set(key, (matches.get(key) || 0) + 1);
  });
  valid.forEach(p => {
    const key = matchName(p.name);
    const candidates = rows.filter(row => key && matchName(row.plot) === key && !row.points?.length);
    const inDestination = candidates.filter(row =>
      (!defaults.farm || matchName(row.farm) === matchName(defaults.farm)) &&
      (!defaults.project || matchName(row.project) === matchName(defaults.project)));
    if (key && candidates.length === 1 && inDestination.length === 1 && matches.get(key) === 1) {
      const row = candidates[0];
      row.points = p.points;
      row.geometricArea = p.area;
      row.geometricCenter = p.center;
      row.source += ` + ${p.source}`;
      // Preserve an Excel official area; suggest only if absent.
      if (!row.area) { row.area = String(p.area); row.areaSuggested = true; }
    } else {
      // Do not guess associations for ambiguous/missing placemark names.
      rows.push({ ...defaults, plot: p.name || "", area: String(p.area), points: p.points,
        geometricArea: p.area, geometricCenter: p.center, areaSuggested: true, source: `${p.source} • ${p.index}`,
        matchWarning: (!key || candidates.length > 0 || matches.get(key) > 1) ? "Confira a identificação e o destino deste polígono." : "" });
    }
  });
  if (!rows.length) rows.push({ ...defaults, plot: "", area: "", source: "Manual" });
  if (rows.length > 1000) throw new Error("Limite de 1.000 linhas por lote. Divida a importação.");
  return rows.map((row, index) => ({ ...row, key: index + 1 }));
}

export function payload(rows) {
  return { rows: rows.map(({farm, farm_code, project, project_code, plot, area, points}) =>
    ({farm, farm_code, project, project_code, plot, area, ...(points?.length ? {points} : {})})) };
}
