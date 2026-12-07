import { useEffect, useState } from "react";
import { ThemeProvider, createTheme, Box, Typography, TextField, Button, Alert, Paper, Stack, CircularProgress, CssBaseline } from "@mui/material";
import { authUser, signOutUser, triggerResetEmail } from "../../utils/firebase/firebase";
import { farmRequest } from "../../services/farmApplicacoesApi";
import logo from "../../utils/assets/icons/farm_applicacoes.png";

import Workspace from "./Workspace";

const theme=createTheme({palette:{mode:"light",primary:{main:"#245783"},background:{default:"#f5f7fa",paper:"#fff"},text:{primary:"#172b42",secondary:"#64748b"}},shape:{borderRadius:4},components:{MuiPaper:{styleOverrides:{rounded:{borderRadius:6}}},MuiButton:{styleOverrides:{root:{borderRadius:4,boxShadow:"none"}}},MuiOutlinedInput:{styleOverrides:{root:{borderRadius:4}}}},typography:{fontFamily:"Inter, system-ui, sans-serif",button:{textTransform:"none",fontWeight:600}}});
export default function FarmApplicacoesApp({session}){
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [refresh,setRefresh]=useState(0);
 const [access,setAccess]=useState(null),[project,setProject]=useState(null),[apps,setApps]=useState([]),[loading,setLoading]=useState(false),[listError,setListError]=useState("");
 useEffect(()=>{
  let live=true;setAccess(null);setProject(null);setApps([]);setError("");
  if(session.ready&&session.user&&!session.error) farmRequest("projects/").then(v=>{if(live){setAccess(v);setProject(v.projects[0]?.id??null)}}).catch(e=>{if(live)setError(e.response?.data?.detail||"Não foi possível validar o acesso.")});
  return ()=>{live=false};
 },[session.ready,session.user,session.error]);
 useEffect(()=>{
  let live=true;setApps([]);setListError("");setLoading(false);
  if(project!==null&&access){setLoading(true);farmRequest("projects/"+project+"/applications/").then(v=>{if(live)setApps(v.applications||[])}).catch(e=>{if(live)setListError(e.response?.data?.detail||"Não foi possível consultar aplicações.")}).finally(()=>{if(live)setLoading(false)})}
  return ()=>{live=false};
 },[project,access,refresh]);
 const login=async e=>{e.preventDefault();setBusy(true);setError("");try{await authUser(email.trim(),password);setPassword("")}catch{setError("Não foi possível entrar. Confira suas credenciais.")}finally{setBusy(false)}};
 const reset=async()=>{setMessage("");setError("");if(!email.trim()){setError("Informe seu e-mail.");return}try{await triggerResetEmail(email.trim());setMessage("Se a conta existir, confira seu e-mail.")}catch{setError("Não foi possível solicitar a recuperação.")}};
 const center=!session.ready||session.error||!session.user||!access;
 const brand=<Stack direction="row" spacing={1.5} alignItems="center"><Box component="img" src={logo} alt="" sx={{width:44,height:44,borderRadius:2}}/><Box><Typography variant="h6" fontWeight={750}>FarmApplicacoes</Typography><Typography variant="caption" color="text.secondary">Gestão de operações agrícolas</Typography></Box></Stack>;
 return <ThemeProvider theme={theme}><CssBaseline/><Box sx={{minHeight:"100dvh",width:"100%",bgcolor:"background.default",color:"text.primary",overflow:"auto"}}>
 {center?<Box sx={{minHeight:"100dvh",display:"grid",placeItems:"center",p:2}}><Paper elevation={0} sx={{p:{xs:3,sm:4},width:"100%",maxWidth:420,border:"1px solid #e2e8f0"}}><Stack spacing={2.5}>{brand}
 {!session.ready?<CircularProgress/>:session.error?<><Alert severity="error">Não foi possível validar a sessão.</Alert><Button onClick={signOutUser}>Sair</Button></>:!session.user?<Box component="form" onSubmit={login}><Stack spacing={2}><Typography variant="h5" fontWeight={700}>Acesse sua conta</Typography>{error&&<Alert severity="error">{error}</Alert>}{message&&<Alert severity="info">{message}</Alert>}<TextField label="E-mail" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/><TextField label="Senha" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/><Button type="submit" variant="contained" disabled={busy}>Entrar</Button><Button onClick={reset}>Esqueci minha senha</Button></Stack></Box>:error?<><Alert severity="warning">{error}</Alert><Button onClick={signOutUser}>Sair</Button></>:<CircularProgress/>}
 <Typography variant="caption" color="text.secondary">Acesso exclusivo para usuários autorizados.</Typography></Stack></Paper></Box>:
 <Workspace access={access} project={project} setProject={setProject} apps={apps} loading={loading} listError={listError} onRefresh={()=>setRefresh(n=>n+1)} session={session} />}
 </Box></ThemeProvider>
}
