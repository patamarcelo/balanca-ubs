import { useEffect, useState } from "react";
import { Box, Typography, Switch, Button, Alert, CircularProgress } from "@mui/material";
import { FARM_CLAIMS, farmRequest } from "../../services/farmApplicacoesApi";

function errorMessage(e, fallback) {
 const data=e.response?.data;
 if(typeof data==="string") return data.startsWith("<") ? fallback : data;
 if(Array.isArray(data)) return data.join(" ");
 if(data?.detail) return String(data.detail);
 if(data && typeof data==="object") return Object.values(data).flat().join(" ") || fallback;
 return fallback;
}

export default function FarmPermissions({uid, open, colors, isAdmin}) {
 const [values,setValues]=useState(null);
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState(false);
 useEffect(()=>{
  let active=true;
  setValues(null);setMessage("");setError(false);
  if(open && uid) farmRequest("users/"+encodeURIComponent(uid)+"/permissions/").then(v=>{if(active)setValues(v)}).catch(e=>{if(active){setError(true);setMessage(errorMessage(e,"Não foi possível consultar as permissões."));}});
  return ()=>{active=false};
 },[uid,open]);
 async function save(){
  setBusy(true);setMessage("");setError(false);
  try {
   const payload=Object.fromEntries(FARM_CLAIMS.map(([key])=>[key,values[key]===true]));
   if(isAdmin) payload.farmApplicacoesOnly=false;
   setValues(await farmRequest("users/"+encodeURIComponent(uid)+"/permissions/","PATCH",payload));
   setMessage("Permissões FarmApplicacoes salvas.");
  }
  catch(e){setError(true);setMessage(errorMessage(e,"Não foi possível salvar as permissões."));}
  finally{setBusy(false)}
 }
 function change(key,checked){
  setMessage("");
  setValues(v=>({...v,[key]:checked,...(key==="canAccessFarmApplicacoes"&&!checked?{farmApplicacoesOnly:false}:{})}));
 }
 return <Box sx={{my:2}}>
  <Typography variant="h5" fontWeight={900}>FarmApplicacoes</Typography>
  <Typography variant="caption" sx={{opacity:.62}}>Permissões independentes. Reutiliza os projetos liberados abaixo.</Typography>
  {!values&&!error&&<CircularProgress size={22}/>}
  {values&&<><Box sx={{display:"grid",gap:1,mt:1.35,gridTemplateColumns:{xs:"1fr",sm:"1fr 1fr"}}}>{FARM_CLAIMS.map(([key,label])=>{
   const exclusive=key==="farmApplicacoesOnly";
   const checked=values[key]===true;
   const disabled=busy||(exclusive&&(isAdmin||!values.canAccessFarmApplicacoes));
   return <Box key={key} sx={{borderRadius:2.5,p:1.25,border:"1px solid",borderColor:checked?"rgba(76,206,172,0.26)":"divider",bgcolor:checked?"rgba(76,206,172,0.09)":"transparent",display:"flex",alignItems:"center",justifyContent:"space-between",gap:1}}>
    <Box><Typography variant="body2" fontWeight={900}>{label}</Typography>{exclusive&&<Typography variant="caption" sx={{opacity:.65}}>{isAdmin?"Indisponível para administradores.":!values.canAccessFarmApplicacoes?"Libere primeiro o acesso à central.":"Bloqueia a interface do sistema geral."}</Typography>}</Box>
    <Switch inputProps={{"aria-label":label}} disabled={disabled} checked={checked} color="secondary" onChange={e=>change(key,e.target.checked)} sx={{"& .MuiSwitch-switchBase.Mui-checked":{color:colors.greenAccent[500]},"& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track":{backgroundColor:colors.greenAccent[500]}}}/>
   </Box>
  })}</Box><Button disabled={busy} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined} variant="contained" onClick={save} sx={{mt:1.5,borderRadius:999,textTransform:"none",fontWeight:900,bgcolor:colors.greenAccent[500],color:colors.primary[800],"&:hover":{bgcolor:colors.greenAccent[400]}}}>{busy ? "Salvando permissões..." : "Salvar permissões FarmApplicacoes"}</Button></>}
  {message&&<Alert severity={error?"error":"success"} sx={{mt:1}}>{message}</Alert>}
 </Box>
}
