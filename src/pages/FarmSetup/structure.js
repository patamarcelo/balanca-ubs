import { matchName, payload } from "./imports";

export const EMPTY_FARM = {farm:"", farm_code:"", project:"", project_code:""};

export function projectDestinations(farm, projects) {
  return projects.filter(p => p.name.trim()).map(p => ({
    key: p.key, farm: farm.farm.trim(), farm_code: farm.farm_code,
    project: p.name.trim(), project_code: p.code,
  }));
}

export function destinationFor(farm, destinations, key) {
  const base = {...EMPTY_FARM, farm: farm.farm.trim(), farm_code: farm.farm_code};
  if (key === null && destinations.length === 1) return destinations[0];
  return destinations.find(d => String(d.key) === String(key)) || base;
}

export function validateStructure(farm, projects) {
  if (!farm.farm.trim() && (farm.farm_code || projects.some(p=>p.name.trim() || p.code))) {
    throw new Error("Informe a fazenda antes de definir seus projetos.");
  }
  if (projects.some(p=>!p.name.trim() && p.code)) throw new Error("Informe o nome do projeto cujo código foi preenchido.");
  const names=projects.map(p=>matchName(p.name)).filter(Boolean);
  if (new Set(names).size !== names.length) throw new Error("Os projetos da estrutura precisam ter nomes diferentes.");
  const codes=projects.filter(p=>p.name.trim() && String(p.code).trim()).map(p=>String(p.code).trim());
  if (new Set(codes).size !== codes.length) throw new Error("Os projetos da estrutura precisam ter códigos distintos.");
}

export function applyStructureCodes(rows, farm, destinations) {
  return rows.map(row=>{
    const sameFarm=matchName(row.farm) === matchName(farm.farm) && !!matchName(row.farm);
    const project=destinations.find(d=>sameFarm && matchName(d.project) === matchName(row.project));
    return {...row,
      farm_code: row.farm_code || (sameFarm ? farm.farm_code : "") || "",
      project_code: row.project_code || project?.project_code || "",
    };
  });
}

export function structureSummary(rows, destinations) {
  return destinations.map(d=>{
    const plots=rows.filter(r=>matchName(r.farm)===matchName(d.farm)&&matchName(r.project)===matchName(d.project)&&r.plot?.trim());
    return {...d, plots:plots.length, mapped:plots.filter(r=>r.points?.length).length};
  });
}

/** Structure rows are a protocol detail, not editable dummy talhões. */
export function setupPayload(rows, farm, destinations) {
  const normalized=applyStructureCodes(rows,farm,destinations);
  normalized.forEach((row,i)=>{
    if (!row.farm?.trim()) throw new Error(`Linha ${i+1}: informe a fazenda.`);
    if ((row.source==="Manual" || row.points?.length) && !row.plot?.trim()) {
      throw new Error(`Linha ${i+1}: informe o nome do talhão ou remova essa linha.`);
    }
    if ((row.plot?.trim() || row.points?.length || row.area) && !row.project?.trim()) {
      throw new Error(`Linha ${i+1}: selecione o projeto de destino.`);
    }
  });
  const structure=destinations.map(({farm,farm_code,project,project_code})=>({farm,farm_code,project,project_code,plot:"",area:""}));
  if(farm.farm.trim()&&!destinations.length)structure.push({...EMPTY_FARM,farm:farm.farm.trim(),farm_code:farm.farm_code,plot:"",area:""});
  // Include explicit structure even when another row already represents it;
  // the backend validates code consistency and deduplicates the entities.
  const all=[...normalized,...structure];
  if(!all.length)throw new Error("Defina uma fazenda ou projeto, ou adicione talhões ao lote.");
  if(all.length>1000)throw new Error("Limite de 1.000 linhas incluindo os registros da estrutura. Divida a importação.");
  return payload(all);
}
