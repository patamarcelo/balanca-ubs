import { useEffect, useRef, useState } from "react";
import { plannerApi, errorMessage } from "../api";

export const dataKey = (id, safra, ciclo, mode) => JSON.stringify([id,mode==="base"?"":safra,mode==="base"?"":ciclo,mode==="base"?"base":"plantios"]);

// Three projects at a time (up to six requests), cached separately by scope.
// A superseded queue never starts new work or publishes stale results.
export default function useConsolidatedData(ids, safra, ciclo, mode, active) {
  const cache = useRef(new Map());
  const [revision,setRevision] = useState(0);
  const [results,setResults] = useState({});
  const ready = mode==="base" || Boolean(safra&&ciclo);
  const scope = JSON.stringify(ids);
  useEffect(()=>{
    if(!active||!ready)return;
    let live=true;
    const queue=JSON.parse(scope).map(id=>({id,key:dataKey(id,safra,ciclo,mode)}));
    setResults(old=>{
      const next={...old};
      queue.forEach(({key})=>{next[key]=cache.current.get(key)||{loading:true};});
      return next;
    });
    let cursor=0;
    async function worker(){
      while(live&&cursor<queue.length){
        const {id,key}=queue[cursor++];
        if(cache.current.has(key))continue;
        try{
          const [base,plantios]=await Promise.all([
            plannerApi.base(id),
            mode==="base"?Promise.resolve({plantios:[]}):plannerApi.plantios({projeto_id:id,safra_id:safra,ciclo_id:ciclo})
          ]);
          if(!Array.isArray(base.talhoes)||!Array.isArray(plantios.plantios)) throw new Error("Resposta de projeto inválida.");
          if(!live)return;
          const entry={base:base.talhoes,plantios:plantios.plantios};
          cache.current.set(key,entry);
          setResults(old=>({...old,[key]:entry}));
        }catch(e){
          if(live)setResults(old=>({...old,[key]:{error:errorMessage(e)}}));
        }
      }
    }
    for(let i=0;i<Math.min(3,queue.length);i++)worker();
    return()=>{live=false;};
  },[scope,safra,ciclo,mode,active,ready,revision]);
  const refresh = (projectId) => {
    const shouldClear = key=>projectId==null || String(JSON.parse(key)[0])===String(projectId);
    for(const key of cache.current.keys())if(shouldClear(key))cache.current.delete(key);
    setResults(old=>Object.fromEntries(Object.entries(old).filter(([key])=>!shouldClear(key))));
    setRevision(v=>v+1);
  };
  return {results,ready,refresh};
}
