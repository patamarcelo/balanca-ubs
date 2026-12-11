import { useEffect, useState, useRef, useCallback } from "react";
import { ThemeProvider, createTheme, Box, Typography, TextField, Button, Alert, Paper, Stack, CssBaseline } from "@mui/material";
import { authUser, signOutUser, triggerResetEmail } from "../../utils/firebase/firebase";
import { cachedFarmRequest, peekFarm, writeFarm, invalidateFarm, staleProjectStock } from "../../store/farmApplicacoes/cache";
import logo from "../../utils/assets/icons/farm_applicacoes.png";

import Workspace from "./Workspace";
import WorkspaceSkeleton from "./WorkspaceSkeleton";

const theme=createTheme({palette:{mode:"light",primary:{main:"#245783"},background:{default:"#f5f7fa",paper:"#fff"},text:{primary:"#172b42",secondary:"#64748b"}},shape:{borderRadius:4},components:{MuiPaper:{styleOverrides:{rounded:{borderRadius:6}}},MuiButton:{styleOverrides:{root:{borderRadius:4,boxShadow:"none"}}},MuiOutlinedInput:{styleOverrides:{root:{borderRadius:4}}}},typography:{fontFamily:"Inter, system-ui, sans-serif",button:{textTransform:"none",fontWeight:600}}});
// Persist only the last authorized project, never credentials or stock data.
const projectStorageKey=uid=>"farmApplicacoes:lastProject:v1:"+uid;
function readLastProject(uid,projects){
 if(!uid)return projects[0]?.id??null;
 try{
  const saved=localStorage.getItem(projectStorageKey(uid));
  return projects.find(p=>String(p.id)===saved)?.id??projects[0]?.id??null;
 }catch{return projects[0]?.id??null;}
}
function saveLastProject(uid,id){
 if(!uid)return;
 try{
  if(id==null)localStorage.removeItem(projectStorageKey(uid));
  else localStorage.setItem(projectStorageKey(uid),String(id));
 }catch{/* Private mode or unavailable storage: retain the shared in-memory selection. */}
}
export default function FarmApplicacoesApp({session}){
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [refresh,setRefresh]=useState(0);
 const requestGeneration=useRef(0), activeProject=useRef(null), loadedProject=useRef(null), lastRefresh=useRef(0);
 const [access,setAccess]=useState(null),[project,setProject]=useState(null),[apps,setApps]=useState([]),[loading,setLoading]=useState(false),[listError,setListError]=useState("");
 useEffect(()=>{
  let live=true;requestGeneration.current++;activeProject.current=null;loadedProject.current=null;setAccess(null);setProject(null);setApps([]);setError("");
  if(session.ready&&session.user&&!session.error) cachedFarmRequest("projects/",{force:true}).then(v=>{if(live){const projects=Array.isArray(v.projects)?v.projects:[];setAccess({...v,projects});activeProject.current=readLastProject(session.user.uid,projects);saveLastProject(session.user.uid,activeProject.current);setLoading(activeProject.current!==null);setProject(activeProject.current)}}).catch(e=>{if(live)setError(e.response?.data?.detail||"Não foi possível validar o acesso.")});
  return ()=>{live=false};
 },[session.ready,session.user,session.error]);
 useEffect(()=>{
  let live=true;const generation=++requestGeneration.current;setListError("");
  const path="projects/"+project+"/applications/";const cached=project!==null?peekFarm(path):null;
  if(loadedProject.current!==project){setApps(cached?.applications||[]);loadedProject.current=project;}
  const force=refresh!==lastRefresh.current;lastRefresh.current=refresh;
  if(project!==null&&access){setLoading(force||!cached);cachedFarmRequest(path,{force}).then(v=>{if(live&&generation===requestGeneration.current){setApps(v.applications||[])}}).catch(e=>{if(live&&generation===requestGeneration.current)setListError(e.response?.data?.detail||"Não foi possível consultar aplicações.")}).finally(()=>{if(live&&generation===requestGeneration.current)setLoading(false)})}else setLoading(false);
  return ()=>{live=false};
 },[project,access,refresh]);
 const chooseProject=useCallback(id=>{if(!session.ready||session.error||!session.user||!access?.projects.some(p=>p.id===id)||activeProject.current===id)return;saveLastProject(session.user.uid,id);activeProject.current=id;requestGeneration.current++;const cached=peekFarm("projects/"+id+"/applications/");setApps(cached?.applications||[]);setLoading(!cached);setProject(id)},[access,session.ready,session.error,session.user]);
 const updateApplication=useCallback((projectId,application)=>{if(activeProject.current!==projectId)return;if(!application){setRefresh(n=>n+1);return;}requestGeneration.current++;setLoading(false);setListError("");const path="projects/"+projectId+"/applications/";const cached=peekFarm(path);if(cached)writeFarm(path,{...cached,applications:(cached.applications||[]).map(a=>a.id===application.id?application:a)});else invalidateFarm(path);const old=cached?.applications?.find(a=>a.id===application.id);if(!old||JSON.stringify(old.input_movimentations||[])!==JSON.stringify(application.input_movimentations||[]))staleProjectStock(projectId);invalidateFarm("projects/"+projectId+"/applications/"+application.id+"/map/");setApps(previous=>previous.map(a=>a.id===application.id?application:a))},[]);
 const deleteApplication=useCallback((projectId,id)=>{if(activeProject.current!==projectId)return;requestGeneration.current++;setLoading(false);setListError("");const path="projects/"+projectId+"/applications/";const cached=peekFarm(path);if(cached)writeFarm(path,{...cached,applications:(cached.applications||[]).filter(a=>a.id!==id)});else invalidateFarm(path);invalidateFarm("projects/"+projectId+"/applications/"+id+"/");setApps(previous=>previous.filter(a=>a.id!==id))},[]);
 const login=async e=>{e.preventDefault();setBusy(true);setError("");try{await authUser(email.trim(),password);setPassword("")}catch{setError("Não foi possível entrar. Confira suas credenciais.")}finally{setBusy(false)}};
 const reset=async()=>{setMessage("");setError("");if(!email.trim()){setError("Informe seu e-mail.");return}try{await triggerResetEmail(email.trim());setMessage("Se a conta existir, confira seu e-mail.")}catch{setError("Não foi possível solicitar a recuperação.")}};
 const preparing=!session.ready||(!session.error&&!!session.user&&!access&&!error);
 const center=session.error||!session.user||!access;
 const brand=<Stack direction="row" spacing={1.5} alignItems="center"><Box component="img" src={logo} alt="" sx={{width:44,height:44,borderRadius:2}}/><Box><Typography variant="h6" fontWeight={750}>FarmApplicacoes</Typography><Typography variant="caption" color="text.secondary">Gestão de operações agrícolas</Typography></Box></Stack>;
 return <ThemeProvider theme={theme}><CssBaseline/><Box sx={{minHeight:"100dvh",width:"100%",bgcolor:"background.default",color:"text.primary",overflow:"auto"}}>
 {preparing?<WorkspaceSkeleton/>:center?<Box sx={{minHeight:"100dvh",display:"grid",placeItems:"center",p:2}}><Paper elevation={0} sx={{p:{xs:3,sm:4},width:"100%",maxWidth:420,border:"1px solid #e2e8f0"}}><Stack spacing={2.5}>{brand}
 {session.error?<><Alert severity="error">Não foi possível validar a sessão.</Alert><Button onClick={signOutUser}>Sair</Button></>:!session.user?<Box component="form" onSubmit={login}><Stack spacing={2}><Typography variant="h5" fontWeight={700}>Acesse sua conta</Typography>{error&&<Alert severity="error">{error}</Alert>}{message&&<Alert severity="info">{message}</Alert>}<TextField label="E-mail" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/><TextField label="Senha" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/><Button type="submit" variant="contained" disabled={busy}>Entrar</Button><Button onClick={reset}>Esqueci minha senha</Button></Stack></Box>:error?<><Alert severity="warning">{error}</Alert><Button onClick={signOutUser}>Sair</Button></>:null}
 <Typography variant="caption" color="text.secondary">Acesso exclusivo para usuários autorizados.</Typography></Stack></Paper></Box>:
 <Workspace access={access} project={project} setProject={chooseProject} onApplicationUpdated={updateApplication} onApplicationDeleted={deleteApplication} apps={apps} loading={loading} listError={listError} onRefresh={()=>setRefresh(n=>n+1)} session={session} />}
 </Box></ThemeProvider>
}
