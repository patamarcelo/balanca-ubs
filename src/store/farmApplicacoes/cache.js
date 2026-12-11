import {getAuth, onIdTokenChanged} from "firebase/auth";
import {farmRequest} from "../../services/farmApplicacoesApi";

const initial={uid:null,entries:{}};
export function farmApplicacoesReducer(state=initial,action){
 const {type,uid,key,value,at}=action;
 if(type==="farmCache/session")return state.uid===uid?state:{uid,entries:{}};
 if(uid!==state.uid)return state;
 if(type==="farmCache/set")return {...state,entries:{...state.entries,[key]:{value,at}}};
 if(type==="farmCache/staleStock"){
  const entries={...state.entries};
  for(const k of Object.keys(entries))if(k.startsWith(key)&&k.endsWith("/stock/"))entries[k]={...entries[k],at:0};
  return {...state,entries};
 }
 if(type==="farmCache/invalidate"){
  const entries={...state.entries};
  for(const k of Object.keys(entries))if(k.startsWith(key))delete entries[k];
  return {...state,entries};
 }
 return state;
}
const inflight=new Map();
let epoch=0;
let boundStore=null;
let uid=null;
let claimsSignature=null;
export function bindFarmCache(store){
 boundStore=store;
 onIdTokenChanged(getAuth(),async user=>{
  const next=user?.uid||null;
  if(uid!==next){uid=next;epoch++;claimsSignature=null;inflight.clear();store.dispatch({type:"farmCache/session",uid:next});}
  const generation=epoch;
  if(!user)return;
  try{
   const token=await user.getIdTokenResult();
   if(generation!==epoch||getAuth().currentUser?.uid!==next)return;
   const signature=JSON.stringify(Object.entries(token.claims).filter(([k])=>!["iat","exp","auth_time","firebase"].includes(k)).sort(([a],[b])=>a.localeCompare(b)));
   if(claimsSignature!==null&&claimsSignature!==signature){epoch++;inflight.clear();store.dispatch({type:"farmCache/invalidate",uid,key:""});}
   claimsSignature=signature;
  }catch{/* Requests still require server authentication. */}
 });
}
const current=()=>getAuth().currentUser?.uid||null;
function ensureSession(){
 const next=current();
 if(uid!==next){uid=next;epoch++;claimsSignature=null;inflight.clear();boundStore.dispatch({type:"farmCache/session",uid});}
 return next;
}
export function peekFarm(path){
 if(!boundStore||!current()||boundStore.getState().farmApplicacoes.uid!==current())return undefined;
 return boundStore.getState().farmApplicacoes.entries[path]?.value;
}
function ttl(path){
 if(path==="projects/")return 0;
 if(path.endsWith("/warehouses/"))return 600000;
 if(path==="catalog/products/"||path.endsWith("/stock/catalog/"))return 900000;
 if(path.endsWith("/stock/"))return 30000;
 if(path.endsWith("/applications/"))return 60000;
 if(path.endsWith("/map/"))return 900000;
 return 0;
}
export async function cachedFarmRequest(path,{force=false}={}){
 if(!boundStore)return farmRequest(path);
 const owner=ensureSession();
 if(!owner)throw new Error("Entre com sua conta.");
 const entry=boundStore.getState().farmApplicacoes.entries[path];
 if(!force&&entry&&Date.now()-entry.at<ttl(path))return entry.value;
 if(inflight.has(path))return inflight.get(path);
 const generation=epoch;
 const promise=farmRequest(path).then(value=>{
  if(generation===epoch&&current()===owner&&inflight.get(path)===promise)boundStore.dispatch({type:"farmCache/set",uid:owner,key:path,value,at:Date.now()});
  if(generation!==epoch||current()!==owner)throw new Error("Sessão alterada.");
  if(inflight.get(path)!==promise)return peekFarm(path)??Promise.reject(new Error("Consulta substituída."));
  return value;
 }).finally(()=>{if(inflight.get(path)===promise)inflight.delete(path)});
 inflight.set(path,promise);
 return promise;
}
export function writeFarm(path,value){
 if(!boundStore||!current())return;
 const owner=ensureSession();
 inflight.delete(path);
 boundStore.dispatch({type:"farmCache/set",uid:owner,key:path,value,at:Date.now()});
}
export function invalidateFarm(prefix){
 if(!boundStore||!current())return;
 const owner=ensureSession();
 for(const key of inflight.keys())if(key.startsWith(prefix))inflight.delete(key);
 boundStore.dispatch({type:"farmCache/invalidate",uid:owner,key:prefix});
}

// Keep authorization-scoped cache entries; evict every alias of a changed physical warehouse.
export function staleWarehouseStock(warehouse){
 if(!boundStore||!current())return;
 const owner=ensureSession(),suffix="/warehouses/"+Math.abs(warehouse)+"/stock/";
 const paths=new Set([...Object.keys(boundStore.getState().farmApplicacoes.entries),...inflight.keys()]);
 for(const path of paths)if(path.endsWith(suffix)){
  inflight.delete(path);
  boundStore.dispatch({type:"farmCache/invalidate",uid:owner,key:path});
 }
}
export function staleProjectStock(project){
 if(!boundStore||!current())return;
 // AP changes can affect a warehouse shared with another project.
 const owner=ensureSession();
 const paths=new Set([...Object.keys(boundStore.getState().farmApplicacoes.entries),...inflight.keys()]);
 for(const path of paths)if(path.endsWith("/stock/")){
  inflight.delete(path);
  boundStore.dispatch({type:"farmCache/invalidate",uid:owner,key:path});
 }
}

export const PRODUCT_CATALOG_PATH="catalog/products/";
export const stockProducts=rows=>(rows||[]).filter(p=>p.category_code!=="operacao").map(p=>({...p,unit:p.stock_unit}));
