import { hasCulture, hasVariety } from "./progress";

export const MISSING = "__missing__";
export const cultureKey = p => hasCulture(p) ? String(p.cultura_id) : MISSING;
export const varietyKey = p => hasVariety(p) ? String(p.variedade_id) : MISSING;

function options(rows,key,label,missingLabel) {
  const values=new Map();
  rows.forEach(row=>{
    const id=key(row);
    if (!values.has(id)) values.set(id,{id,nome:id===MISSING?missingLabel:String(row[label]).trim()});
  });
  return [...values.values()].sort((a,b)=>a.id===MISSING?1:b.id===MISSING?-1:a.nome.localeCompare(b.nome,"pt-BR",{numeric:true}));
}
export const cultureOptions = rows => options(rows,cultureKey,"cultura","Sem cultura");
const list = value => Array.isArray(value)?value:value?[value]:[];
export const varietyOptions = (rows,cultures) => {
  const keys=new Set(list(cultures));
  return options(keys.size?rows.filter(p=>keys.has(cultureKey(p))):rows,varietyKey,"variedade","Sem variedade");
};
export const filterPlantios = (rows,cultures,varieties) => {
  const c=new Set(list(cultures)),v=new Set(list(varieties));
  return rows.filter(p=>(!c.size||c.has(cultureKey(p)))&&(!v.size||v.has(varietyKey(p))));
};
