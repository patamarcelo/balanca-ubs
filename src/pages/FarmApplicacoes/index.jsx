import { useEffect, useLayoutEffect, useState, useRef, useCallback } from "react";
import { ThemeProvider, createTheme, Box, Typography, TextField, Button, Alert, Paper, Stack, CssBaseline, IconButton, InputAdornment, CircularProgress } from "@mui/material";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import MailOutline from "@mui/icons-material/MailOutline";
import LockOutlined from "@mui/icons-material/LockOutlined";
import { authUser, signOutUser, triggerResetEmail } from "../../utils/firebase/firebase";
import { cachedFarmRequest, peekFarm, writeFarm, invalidateFarm, staleProjectStock } from "../../store/farmApplicacoes/cache";
import background from "../../utils/assets/img/background.jpg";

import Workspace from "./Workspace";
import { isApplicationSnapshot } from "./progressSave";
import WorkspaceSkeleton from "./WorkspaceSkeleton";
import "./mobile.css";
import "./density.css";
import useFarmDensity, { COMPACT_BREAKPOINTS } from "./useFarmDensity";

const themeOptions={palette:{mode:"light",primary:{main:"#245783"},background:{default:"#f5f7fa",paper:"#fff"},text:{primary:"#172b42",secondary:"#64748b"}},shape:{borderRadius:4},components:{MuiPaper:{styleOverrides:{rounded:{borderRadius:6}}},MuiButton:{styleOverrides:{root:{borderRadius:4,boxShadow:"none"}}},MuiOutlinedInput:{styleOverrides:{root:{borderRadius:4}}}},typography:{fontFamily:"Inter, system-ui, sans-serif",button:{textTransform:"none",fontWeight:600}}};
const normalTheme=createTheme(themeOptions);
const compactTheme=createTheme({...themeOptions,breakpoints:{values:COMPACT_BREAKPOINTS}});
// Persist only the last authorized project, never credentials or stock data.
const loginFieldSx={
 "& .MuiOutlinedInput-root":{bgcolor:"#fff",minHeight:50,"& fieldset":{borderColor:"#cbd5e1"},"&:hover fieldset":{borderColor:"#7795b0"},"&.Mui-focused":{boxShadow:"0 0 0 3px #24578318"},"&.Mui-focused fieldset":{borderColor:"#245783",borderWidth:2}},
 "& .MuiInputBase-input":{fontSize:16,caretColor:"#172b42",color:"#172b42"},
 "& input:-webkit-autofill":{WebkitBoxShadow:"0 0 0 1000px #fff inset",WebkitTextFillColor:"#172b42",caretColor:"#172b42"},
};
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
 const density=useFarmDensity();
 // Preserve the general system and tablet viewport. Allow zoom and safe areas on phones.
 useLayoutEffect(()=>{
  const meta=document.querySelector('meta[name="viewport"]');
  if(!meta)return undefined;
  const original=meta.getAttribute("content");
  const query=window.matchMedia("(max-width: 599.95px)");
  const update=()=>{const next=query.matches?"width=device-width, initial-scale=1, viewport-fit=cover":original||"width=device-width, initial-scale=1";if(meta.getAttribute("content")!==next)meta.setAttribute("content",next)};
  update();
  if(query.addEventListener)query.addEventListener("change",update);else query.addListener(update);
  return ()=>{if(query.removeEventListener)query.removeEventListener("change",update);else query.removeListener(update);if(original==null)meta.removeAttribute("content");else meta.setAttribute("content",original);};
 },[]);
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [showPassword,setShowPassword]=useState(false),[resetBusy,setResetBusy]=useState(false);
 const authPending=useRef(false);
 const [refresh,setRefresh]=useState(0),[applicationCountVersion,setApplicationCountVersion]=useState(0);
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
 const updateApplication=useCallback((projectId,application)=>{setApplicationCountVersion(n=>n+1);if(activeProject.current!==projectId)return;if(!isApplicationSnapshot(application)){setRefresh(n=>n+1);return;}requestGeneration.current++;setLoading(false);setListError("");const path="projects/"+projectId+"/applications/";const cached=peekFarm(path);if(cached)writeFarm(path,{...cached,applications:(cached.applications||[]).map(a=>a.id===application.id?application:a)});else invalidateFarm(path);const old=cached?.applications?.find(a=>a.id===application.id);if(!old||JSON.stringify(old.input_movimentations||[])!==JSON.stringify(application.input_movimentations||[]))staleProjectStock(projectId);invalidateFarm("projects/"+projectId+"/applications/"+application.id+"/map/");setApps(previous=>previous.map(a=>a.id===application.id?application:a))},[]);
 const deleteApplication=useCallback((projectId,id)=>{setApplicationCountVersion(n=>n+1);if(activeProject.current!==projectId)return;requestGeneration.current++;setLoading(false);setListError("");const path="projects/"+projectId+"/applications/";const cached=peekFarm(path);if(cached)writeFarm(path,{...cached,applications:(cached.applications||[]).filter(a=>a.id!==id)});else invalidateFarm(path);invalidateFarm("projects/"+projectId+"/applications/"+id+"/");setApps(previous=>previous.filter(a=>a.id!==id))},[]);
 const login=async e=>{e.preventDefault();if(authPending.current)return;authPending.current=true;setBusy(true);setError("");setMessage("");try{const result=await authUser(email.trim().toLowerCase(),password);if(!result?.user){setError("Informe seu e-mail e sua senha.");return}setPassword("");setShowPassword(false)}catch(e){setError(e?.code==="auth/network-request-failed"?"Não foi possível conectar. Verifique sua internet.":e?.code==="auth/too-many-requests"?"Muitas tentativas. Aguarde um momento e tente novamente.":e?.code==="auth/user-disabled"?"Conta desativada. Entre em contato com o administrador.":"Não foi possível entrar. Confira seu e-mail e sua senha.")}finally{authPending.current=false;setBusy(false)}};
 const reset=async()=>{if(authPending.current)return;setMessage("");setError("");const address=email.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)){setError("Informe um e-mail válido para recuperar a senha.");return}authPending.current=true;setResetBusy(true);try{await triggerResetEmail(address);setMessage("Se a conta existir, confira seu e-mail e a caixa de spam.")}catch(e){if(e?.code==="auth/user-not-found")setMessage("Se a conta existir, confira seu e-mail e a caixa de spam.");else setError("Não foi possível solicitar a recuperação. Tente novamente.")}finally{authPending.current=false;setResetBusy(false)}};
 const preparing=!session.ready||(!session.error&&!!session.user&&!access&&!error);
 const center=session.error||!session.user||!access;
 const brand=<Box textAlign="center"><Typography variant="h6" fontWeight={750}>FarmApplicacoes</Typography><Typography variant="caption" color="text.secondary">Gestão de operações agrícolas</Typography></Box>;
 return <ThemeProvider theme={density.compact?compactTheme:normalTheme}><CssBaseline/><Box lang="pt-BR" translate="no" className="notranslate farm-shell" sx={{minHeight:"100dvh",width:"100%",bgcolor:"background.default",color:"text.primary",overflow:"auto"}}>
 {preparing?<WorkspaceSkeleton/>:center?<Box className="farm-login-screen" sx={{minHeight:"100dvh",display:"grid",placeItems:"center",p:2,...(!session.user&&!session.error?{backgroundImage:`linear-gradient(rgba(12,30,45,.28),rgba(12,30,45,.38)),url(${background})`,backgroundSize:"cover",backgroundPosition:"center"}:{})}}><Paper elevation={0} sx={{p:{xs:3,sm:4},width:"100%",maxWidth:420,border:"1px solid #dce4ed",borderRadius:2,boxShadow:"0 12px 36px rgba(23,43,66,.08)",...(!session.user&&!session.error?{backgroundColor:"rgba(248,251,255,.76)",backgroundImage:"none",backdropFilter:"blur(28px) saturate(145%)",WebkitBackdropFilter:"blur(28px) saturate(145%)",border:"1px solid rgba(255,255,255,.64)",borderRadius:3,boxShadow:"0 18px 48px rgba(10,28,44,.22)"}:{})}}><Stack spacing={2.5}>{brand}
 {session.error?<><Alert severity="error">Não foi possível validar a sessão.</Alert><Button onClick={signOutUser}>Sair</Button></>:!session.user?<Box component="form" onSubmit={login} aria-busy={busy||resetBusy}><Stack spacing={2}>
 <Box><Typography variant="h5" fontWeight={750}>Acesse sua conta</Typography><Typography variant="body2" color="text.secondary" sx={{mt:.5}}>Informe suas credenciais para continuar.</Typography></Box>
 {error&&<Alert severity="error" role="alert">{error}</Alert>}{message&&<Alert severity="info">{message}</Alert>}
 <TextField id="farm-login-email" name="email" label="E-mail" type="email" autoFocus autoComplete="username" required fullWidth value={email} disabled={busy||resetBusy} onChange={e=>{setEmail(e.target.value);setError("");setMessage("")}} inputProps={{inputMode:"email",autoCapitalize:"none",spellCheck:false}} sx={loginFieldSx} InputProps={{startAdornment:<InputAdornment position="start"><MailOutline fontSize="small" sx={{color:"#60778e"}}/></InputAdornment>}}/>
 <TextField id="farm-login-password" name="password" label="Senha" type={showPassword?"text":"password"} autoComplete="current-password" required fullWidth value={password} disabled={busy||resetBusy} onChange={e=>{setPassword(e.target.value);setError("")}} sx={loginFieldSx} InputProps={{startAdornment:<InputAdornment position="start"><LockOutlined fontSize="small" sx={{color:"#60778e"}}/></InputAdornment>,endAdornment:<InputAdornment position="end"><IconButton type="button" edge="end" aria-label={showPassword?"Ocultar senha":"Mostrar senha"} aria-pressed={showPassword} onMouseDown={e=>e.preventDefault()} onClick={()=>setShowPassword(v=>!v)} disabled={busy||resetBusy} sx={{color:"#52677e"}}>{showPassword?<VisibilityOff/>:<Visibility/>}</IconButton></InputAdornment>}}/>
 <Button type="submit" variant="contained" disabled={busy||resetBusy} fullWidth sx={{minHeight:44,fontSize:14,fontWeight:700}} startIcon={busy?<CircularProgress size={18} color="inherit"/>:undefined}>{busy?"Entrando...":"Entrar"}</Button>
 <Button type="button" onClick={reset} disabled={busy||resetBusy} sx={{alignSelf:"center",fontSize:13}} startIcon={resetBusy?<CircularProgress size={15} color="inherit"/>:undefined}>{resetBusy?"Enviando...":"Esqueci minha senha"}</Button>
 </Stack></Box>:error?<><Alert severity="warning">{error}</Alert><Button onClick={signOutUser}>Sair</Button></>:null}
 <Typography variant="caption" color="text.secondary" textAlign="center">Acesso exclusivo para usuários autorizados.</Typography></Stack></Paper></Box>:
 <Workspace density={density} access={access} project={project} setProject={chooseProject} onApplicationUpdated={updateApplication} onApplicationDeleted={deleteApplication} apps={apps} loading={loading} listError={listError} applicationCountVersion={applicationCountVersion} onRefresh={()=>{setRefresh(n=>n+1);setApplicationCountVersion(n=>n+1)}} session={session} />}
 </Box></ThemeProvider>
}
