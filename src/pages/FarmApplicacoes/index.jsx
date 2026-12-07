import { useEffect, useState } from "react";
import { ThemeProvider, createTheme, Box, Typography, TextField, Button, Alert, Paper, Stack, CircularProgress, LinearProgress, Chip, MenuItem } from "@mui/material";
import { authUser, signOutUser, triggerResetEmail } from "../../utils/firebase/firebase";
import { farmRequest } from "../../services/farmApplicacoesApi";
import logo from "../../utils/assets/icons/farm_applicacoes.png";

const theme=createTheme({palette:{mode:"light",primary:{main:"#173c60"},background:{default:"#f5f7fa",paper:"#fff"},text:{primary:"#172b42",secondary:"#64748b"}},shape:{borderRadius:10},typography:{fontFamily:"Inter, system-ui, sans-serif",button:{textTransform:"none",fontWeight:600}}});
const fmt=n=>Number(n||0).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
export default function FarmApplicacoesApp({session}){
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [access,setAccess]=useState(null),[project,setProject]=useState(null),[apps,setApps]=useState([]),[loading,setLoading]=useState(false),[listError,setListError]=useState(""),[filter,setFilter]=useState("all");
 useEffect(()=>{
  let live=true;setAccess(null);setProject(null);setApps([]);setError("");
  if(session.ready&&session.user&&!session.error) farmRequest("projects/").then(v=>{if(live){setAccess(v);setProject(v.projects[0]?.id??null)}}).catch(e=>{if(live)setError(e.response?.data?.detail||"Não foi possível validar o acesso.")});
  return ()=>{live=false};
 },[session.ready,session.user,session.error]);
 useEffect(()=>{
  let live=true;setApps([]);setListError("");setLoading(false);
  if(project!==null&&access){setLoading(true);farmRequest("projects/"+project+"/applications/").then(v=>{if(live)setApps(v.applications||[])}).catch(e=>{if(live)setListError(e.response?.data?.detail||"Não foi possível consultar aplicações.")}).finally(()=>{if(live)setLoading(false)})}
  return ()=>{live=false};
 },[project,access]);
 const login=async e=>{e.preventDefault();setBusy(true);setError("");try{await authUser(email.trim(),password);setPassword("")}catch{setError("Não foi possível entrar. Confira suas credenciais.")}finally{setBusy(false)}};
 const reset=async()=>{setMessage("");setError("");if(!email.trim()){setError("Informe seu e-mail.");return}try{await triggerResetEmail(email.trim());setMessage("Se a conta existir, confira seu e-mail.")}catch{setError("Não foi possível solicitar a recuperação.")}};
 const center=!session.ready||session.error||!session.user||!access;
 const brand=<Stack direction="row" spacing={1.5} alignItems="center"><Box component="img" src={logo} alt="" sx={{width:44,height:44,borderRadius:2}}/><Box><Typography variant="h6" fontWeight={750}>FarmApplicacoes</Typography><Typography variant="caption" color="text.secondary">Gestão de operações agrícolas</Typography></Box></Stack>;
 return <ThemeProvider theme={theme}><Box sx={{minHeight:"100dvh",width:"100%",bgcolor:"background.default",color:"text.primary",overflow:"auto"}}>
 {center?<Box sx={{minHeight:"100dvh",display:"grid",placeItems:"center",p:2}}><Paper elevation={0} sx={{p:{xs:3,sm:4},width:"100%",maxWidth:420,border:"1px solid #e2e8f0"}}><Stack spacing={2.5}>{brand}
 {!session.ready?<CircularProgress/>:session.error?<><Alert severity="error">Não foi possível validar a sessão.</Alert><Button onClick={signOutUser}>Sair</Button></>:!session.user?<Box component="form" onSubmit={login}><Stack spacing={2}><Typography variant="h5" fontWeight={700}>Acesse sua conta</Typography>{error&&<Alert severity="error">{error}</Alert>}{message&&<Alert severity="info">{message}</Alert>}<TextField label="E-mail" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/><TextField label="Senha" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/><Button type="submit" variant="contained" disabled={busy}>Entrar</Button><Button onClick={reset}>Esqueci minha senha</Button></Stack></Box>:error?<><Alert severity="warning">{error}</Alert><Button onClick={signOutUser}>Sair</Button></>:<CircularProgress/>}
 <Typography variant="caption" color="text.secondary">Acesso exclusivo para usuários autorizados.</Typography></Stack></Paper></Box>:
 <><Paper square elevation={0} sx={{p:2,borderBottom:"1px solid #e2e8f0",display:"flex",justifyContent:"space-between",alignItems:"center",gap:2}}>{brand}<Button onClick={signOutUser}>Sair</Button></Paper>
 <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",md:"270px minmax(0,1fr)"},minHeight:"calc(100dvh - 80px)"}}>
 <Paper square elevation={0} sx={{p:2,borderRight:"1px solid #e2e8f0"}}><Typography variant="overline" color="text.secondary">Fazendas e projetos</Typography>{access.projects.length===0&&<Alert severity="info">Nenhum projeto liberado.</Alert>}{Object.entries(access.projects.reduce((groups,p)=>({...groups,[p.farm]:[...(groups[p.farm]||[]),p]}),{})).map(([farm,projects])=><Box key={farm} sx={{mt:2}}><Typography variant="caption" color="text.secondary">{farm}</Typography>{projects.map(p=><Button key={p.id} fullWidth onClick={()=>setProject(p.id)} sx={{justifyContent:"flex-start",mt:.5,bgcolor:project===p.id?"#eaf2f9":"transparent"}}>{p.name}</Button>)}</Box>)}</Paper>
 <Box sx={{p:{xs:2,md:4},minWidth:0}}><Stack spacing={2}><Typography variant="h4" fontWeight={750}>Aplicações</Typography><Typography color="text.secondary">{access.projects.find(p=>p.id===project)?.name||"Selecione um projeto"}</Typography>
 <TextField select size="small" label="Status" value={filter} onChange={e=>setFilter(e.target.value)} sx={{maxWidth:250}}>{[["all","Todas"],["sought","Abertas"],["active","Em execução"],["closed","Encerradas"]].map(([v,l])=><MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>
 {loading&&<LinearProgress/>}{listError&&<Alert severity="error">{listError}</Alert>}
 {!loading&&!listError&&apps.length===0&&<Typography color="text.secondary">Nenhuma aplicação encontrada.</Typography>}
 {apps.filter(a=>filter==="all"||a.status===filter).map(a=>{const rows=a.plantations||[];const sought=rows.reduce((s,r)=>s+Number(r.sought_area||0),0),done=rows.reduce((s,r)=>s+Number(r.applied_area||0),0);return <Paper key={a.id} elevation={0} sx={{p:3,border:"1px solid #e2e8f0"}}><Stack spacing={1.5}><Stack direction="row" justifyContent="space-between"><Typography variant="h6" fontWeight={700}>{a.code}</Typography><Chip size="small" label={({sought:"Aberta",active:"Em execução",closed:"Encerrada"})[a.status]||a.status}/></Stack><Typography>{(a.inputs||[]).map(i=>i.input?.name).filter(Boolean).join(", ")}</Typography><Typography variant="body2" color="text.secondary">{rows[0]?.plantation?.harvest_name} · Ciclo {rows[0]?.plantation?.cycle} · {a.date} — {a.end_date}</Typography><LinearProgress variant="determinate" value={sought?Math.min(100,Math.max(0,done/sought*100)):0}/><Typography variant="body2">{fmt(done)} / {fmt(sought)} ha · {rows.length} parcelas</Typography><Box component="details"><Box component="summary" sx={{cursor:"pointer"}}>Ver parcelas e produtos</Box>{rows.map(r=><Typography key={r.id} variant="body2" sx={{mt:1}}>{r.plantation?.name}: {fmt(r.applied_area)} / {fmt(r.sought_area)} ha</Typography>)}{(a.inputs||[]).map(i=><Typography key={i.id} variant="body2">{i.input?.name}: {i.sought_dosage_value} {i.sought_dosage_unit}</Typography>)}</Box></Stack></Paper>})}
 </Stack></Box></Box></>}
 </Box></ThemeProvider>
}
