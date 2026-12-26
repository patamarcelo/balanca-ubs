import { matchName } from "./imports";

export const reviewKey = (farm, project="") => JSON.stringify([matchName(farm),matchName(project)]);
export const hasPlot = row => !!(row.plot?.trim() || row.area || row.points?.length || row.source==="Manual");
const codeText = value => String(value ?? "").trim();
const codeValues = values => [...new Set(values.map(codeText).filter(Boolean))];

// Declared projects exist even without plots. Spreadsheet-only destinations
// also become sections; incomplete imports stay visible in a pending section.
export function groupReview(rows, farm, destinations, catalog=[]) {
  const byFarm = new Map(), pending = [];
  function getFarm(name) {
    const key=matchName(name);
    if (!byFarm.has(key)) {
      const existing=catalog.find(f=>matchName(f.name)===key);
      byFarm.set(key,{key,name:String(name).trim(),defined:key===matchName(farm.farm),
        existing,declaredCode:codeText(existing?.code)||(key===matchName(farm.farm)?codeText(farm.farm_code):""),entries:[],projects:new Map(),codes:[]});
    }
    return byFarm.get(key);
  }
  function getProject(group, name) {
    const key=reviewKey(group.name,name);
    if (!group.projects.has(key)) group.projects.set(key,{
      key,name:String(name).trim(),existing:group.existing?.projects.find(p=>matchName(p.name)===matchName(name)),
      defined:false,declaredCode:"",entries:[],codes:[],
    });
    return group.projects.get(key);
  }
  if (farm.farm?.trim()) {
    const group=getFarm(farm.farm);
    group.codes.push(farm.farm_code);
  }
  destinations.forEach(d=>{
    const group=getFarm(d.farm);
    group.codes.push(d.farm_code);
    const project=getProject(group,d.project);
    project.defined=true;project.declaredCode=codeText(project.existing?.code)||codeText(d.project_code);project.codes.push(d.project_code);
  });
  rows.forEach(row=>{
    const farmName=matchName(row.farm), projectName=matchName(row.project);
    if(!farmName || (!projectName && (hasPlot(row)||codeText(row.project_code)))){
      pending.push(row);return;
    }
    const group=getFarm(row.farm);
    group.entries.push(row);group.codes.push(row.farm_code);
    if(projectName){
      const project=getProject(group,row.project);
      project.entries.push(row);project.codes.push(row.project_code);
    }
  });
  const groups=[...byFarm.values()].map(group=>{
    const codes=codeValues([group.existing?.code,...group.codes]);
    const farmCode=codeText(group.existing?.code)|| (codes.length===1?codes[0]:"");
    const projects=[...group.projects.values()].map(project=>{
      const codes=codeValues([project.existing?.code,...project.codes]);
      const projectCode=codeText(project.existing?.code)||(codes.length===1?codes[0]:"");
      return {...project, codes, code:projectCode, rows:project.entries.filter(hasPlot),
        destination:{farm:group.name,farm_code:farmCode,project:project.name,project_code:projectCode}};
    });
    return {...group,codes,code:farmCode,projects};
  });
  return {groups,pending};
}

export function assignReviewRows(rows, keys, destination) {
  const selected=new Set(keys);
  // Only destination fields change; the identity, official area and geometry
  // must survive even when several selected rows share a destination.
  return rows.map(row=>selected.has(row.key)&&reviewKey(row.farm,row.project)!==reviewKey(destination.farm,destination.project)?{...row,
    farm:destination.farm,farm_code:destination.farm_code,
    project:destination.project,project_code:destination.project_code,
  }:row);
}

// Number in the displayed project order, never the order in which checkboxes
// were clicked. Names in other projects do not participate in collision checks.
export function sequencePlotNames(rows, keys, {prefix="",start="1",digits="2",projectCode=""}={}) {
  const selected=new Set(keys);
  const target=rows.filter(row=>selected.has(row.key));
  const fail=error=>({changes:[],error});
  const normalized=String(prefix).trim().toLocaleUpperCase("pt-BR");
  if(!target.length)return fail("Selecione ao menos um talhão.");
  if(!/^[A-Z0-9_-]*$/.test(normalized))return fail("Use letras, números, hífen ou sublinhado no prefixo.");
  const first=Number(start), width=Number(digits);
  if(!/^\d+$/.test(String(start).trim())||!Number.isSafeInteger(first)||!Number.isSafeInteger(first+target.length-1))return fail("Informe um número inicial inteiro e válido.");
  if(!Number.isInteger(width)||width<1||width>6)return fail("Escolha de 1 a 6 dígitos.");
  const changes=target.map((row,index)=>({key:row.key,plot:normalized+String(first+index).padStart(width,"0")}));
  const codeLength=Math.max(1,String(projectCode??"").trim().replace(/^0+(?=\d)/,"").length);
  if(changes.some(({plot})=>plot.length+codeLength>10))return {changes,error:"Nome muito longo para o código interno (máximo de 10 caracteres incluindo o código do projeto)."};
  const occupied=new Set(rows.filter(r=>!selected.has(r.key)).map(r=>matchName(r.plot)).filter(Boolean));
  const conflict=changes.find(({plot})=>occupied.has(matchName(plot)));
  if(conflict)return {changes,error:`${conflict.plot} já está em outro talhão deste projeto. Ajuste o prefixo ou o número inicial.`};
  return {changes,error:""};
}

export function renameReviewRows(rows, changes) {
  const names=new Map(changes.map(({key,plot})=>[key,plot]));
  return rows.map(row=>names.has(row.key)?{...row,plot:names.get(row.key)}:row);
}
