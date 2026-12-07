import { useEffect, useState } from "react";
import { Box, Typography, FormControlLabel, Switch, Button, Alert, CircularProgress } from "@mui/material";
import { FARM_CLAIMS, farmRequest } from "../../services/farmApplicacoesApi";

export default function FarmPermissions({uid, open}) {
 const [values,setValues]=useState(null);
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState(false);
 useEffect(()=>{
  let active=true;
  setValues(null);setMessage("");setError(false);
  if(open && uid) farmRequest("users/"+encodeURIComponent(uid)+"/permissions/").then(v=>{if(active)setValues(v)}).catch(()=>{if(active){setError(true);setMessage("Não foi possível consultar as permissões.");}});
  return ()=>{active=false};
 },[uid,open]);
 async function save(){
  setBusy(true);setMessage("");setError(false);
  try {setValues(await farmRequest("users/"+encodeURIComponent(uid)+"/permissions/","PATCH",values));setMessage("Permissões FarmApplicacoes salvas.");}
  catch(e){setError(true);setMessage(e.response?.data?.detail || "Não foi possível salvar as permissões.");}
  finally{setBusy(false)}
 }
 return <Box sx={{my:2,p:2,border:"1px solid",borderColor:"divider",borderRadius:2}}>
  <Typography variant="h5" fontWeight={700}>FarmApplicacoes</Typography>
  <Typography variant="body2">Permissões independentes. Reutiliza os projetos liberados abaixo.</Typography>
  {!values&&!error&&<CircularProgress size={22}/>}
  {values&&<><Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",sm:"1fr 1fr"}}}>{FARM_CLAIMS.map(([key,label])=><FormControlLabel key={key} label={label} control={<Switch disabled={busy} checked={values[key]===true} onChange={e=>setValues(v=>({...v,[key]:e.target.checked}))}/>}/>)}</Box><Button disabled={busy} variant="outlined" onClick={save}>Salvar permissões FarmApplicacoes</Button></>}
  {message&&<Alert severity={error?"error":"success"} sx={{mt:1}}>{message}</Alert>}
 </Box>
}
