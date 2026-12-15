import { useEffect, useState } from "react";
import { Box, Typography, Switch, Button, Alert, CircularProgress, Stack } from "@mui/material";
import { FARM_CLAIMS, farmRequest } from "../../services/farmApplicacoesApi";

function errorMessage(e, fallback) {
 const data=e.response?.data;
 if(typeof data==="string") return data.startsWith("<") ? fallback : data;
 if(Array.isArray(data)) return data.join(" ");
 if(data?.detail) return String(data.detail);
 if(data && typeof data==="object") return Object.values(data).flat().join(" ") || fallback;
 return fallback;
}

export default function FarmPermissions({uid, open, isAdmin, onFeedback}) {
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
   onFeedback?.("Permissões FarmAplicações salvas com sucesso.", "success");
  }
  catch(e){const detail=errorMessage(e,"Não foi possível salvar as permissões.");setError(true);setMessage(detail);onFeedback?.(detail,"error");}
  finally{setBusy(false)}
 }
 function change(key,checked){
  setMessage("");
  setValues(v=>({...v,[key]:checked,...(key==="canAccessFarmApplicacoes"&&!checked?{farmApplicacoesOnly:false}:{})}));
 }
 const labels={
  canAccessFarmApplicacoes:["Acessar e consultar aplicações","Libera a entrada na central."],
  canExecuteFarmApplicacoes:["Registrar progressões","Permite registrar o avanço da aplicação."],
  canMoveFarmInputs:["Movimentar insumos","Permite registrar retiradas e devoluções nos almoxarifados do projeto."],
  canEditFarmApplicacoes:["Editar aplicações","Permite alterar talhões, insumos e progressões conforme as regras atuais."],
  canCloseFarmApplicacoes:["Encerrar aplicações","Permite encerrar e reabrir aplicações."],
  farmApplicacoesOnly:["Acesso exclusivo ao FarmApplicacoes","Oculta e bloqueia a interface do sistema geral."]
 };
 return <Box>
  <Typography variant="subtitle1" fontWeight={650}>FarmApplicacoes</Typography>
  <Typography variant="body2" color="text.secondary" sx={{mb:2}}>Permissões independentes. A central utiliza os mesmos projetos liberados na aba Projetos.</Typography>
  {!values&&!error&&<CircularProgress size={22}/>}
  {values&&<>
   <Box sx={{border:"1px solid",borderColor:"divider",borderRadius:"10px",overflow:"hidden"}}>
    {FARM_CLAIMS.map(([key,label])=>{
     const exclusive=key==="farmApplicacoesOnly";
     const checked=values[key]===true;
     const disabled=busy||(exclusive&&(isAdmin||!values.canAccessFarmApplicacoes));
     const [title,description]=labels[key]||[label,""];
     return <Stack key={key} direction="row" alignItems="center" spacing={2} sx={{px:2,py:1.5,borderBottom:"1px solid",borderColor:"divider","&:hover":{bgcolor:"#f3f6f8"},"&:last-child":{borderBottom:0}}}>
      <Box sx={{flex:1,minWidth:0}}>
       <Typography variant="body2" fontWeight={600}>{title}</Typography>
       <Typography variant="caption" color="text.secondary">{exclusive&&isAdmin?"Indisponível para administradores.":exclusive&&!values.canAccessFarmApplicacoes?"Libere primeiro o acesso à central.":description}</Typography>
      </Box>
      <Switch size="small" inputProps={{"aria-label":title}} disabled={disabled} checked={checked} onChange={e=>change(key,e.target.checked)} sx={{"& .MuiSwitch-switchBase.Mui-checked:not(.Mui-disabled)":{color:"primary.main"},"& .MuiSwitch-switchBase.Mui-checked:not(.Mui-disabled) + .MuiSwitch-track":{backgroundColor:"primary.main"}}}/>
     </Stack>
    })}
   </Box>
   <Stack direction="row" justifyContent="flex-end" sx={{mt:2}}>
    <Button disabled={busy} startIcon={busy?<CircularProgress size={16} color="inherit"/>:undefined} variant="contained" onClick={save} sx={{borderRadius:1.5,textTransform:"none",fontWeight:600,bgcolor:"primary.main",color:"#fff",boxShadow:"none","&:hover":{bgcolor:"primary.dark",color:"#fff"}}}>{busy?"Salvando…":"Salvar permissões FarmApplicacoes"}</Button>
   </Stack>
   <Typography variant="caption" color="text.secondary" display="block" sx={{mt:1,textAlign:"right"}}>Estas permissões são salvas separadamente dos dados gerais.</Typography>
  </>}
  {message&&<Alert severity={error?"error":"success"} sx={{mt:1}}>{message}</Alert>}
 </Box>
}
