import { Alert, Box, IconButton, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import LoadingButton from "@mui/lab/LoadingButton";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import MailOutline from "@mui/icons-material/MailOutline";
import LockOutlined from "@mui/icons-material/LockOutlined";
import { Formik } from "formik";
import * as yup from "yup";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { authUser } from "../../utils/firebase/firebase";
import { setIsAuthUser, setUser } from "../../store/user/user.action";
import { setSafraCilco } from "../../store/plantio/plantio.actions";
import { selectSafraCiclo } from "../../store/plantio/plantio.selector";
import PasswordReset from "./password-reset";
import background from "../../utils/assets/img/background.jpg";
import Logo from "../../utils/assets/img/logo-2.png";

const loginTheme = createTheme({
 palette:{mode:"light",primary:{main:"#245783"},error:{main:"#b32626"},background:{paper:"#ffffff"}},
 typography:{fontFamily:'"Source Sans Pro", sans-serif',button:{textTransform:"none",fontWeight:600}},
 shape:{borderRadius:8},
});
const initialValues={username:"",password:""};
const schema=yup.object({
 username:yup.string().trim().email("Informe um e-mail válido.").required("Informe o e-mail."),
 password:yup.string().required("Informe a senha."),
});
const fieldSx={
 "& .MuiOutlinedInput-root":{bgcolor:"#fff",color:"#172d43",minHeight:50,
  "& fieldset":{borderColor:"#cbd5e1"},
  "&:hover fieldset":{borderColor:"#7795b0"},
  "&.Mui-focused":{boxShadow:"0 0 0 3px #24578318"},
  "&.Mui-focused fieldset":{borderColor:"#245783",borderWidth:2},
  "&.Mui-error fieldset":{borderColor:"#b32626"}},
 "& .MuiInputBase-input":{caretColor:"#172d43",fontSize:16},
 "& .MuiInputBase-input:-webkit-autofill":{WebkitBoxShadow:"0 0 0 1000px #fff inset",WebkitTextFillColor:"#172d43",caretColor:"#172d43"},
 "& .MuiInputLabel-root":{color:"#52677e"},
 "& .MuiInputLabel-root.Mui-focused":{color:"#245783"},
 "& .MuiInputLabel-root.Mui-error":{color:"#b32626"},
};
function authError(error){
 switch(error?.code){
  case "auth/network-request-failed":return "Não foi possível conectar. Verifique sua internet e tente novamente.";
  case "auth/too-many-requests":return "Muitas tentativas. Aguarde um momento e tente novamente.";
  case "auth/user-disabled":return "Conta desativada. Entre em contato com o administrador.";
  default:return "Não foi possível entrar. Verifique seu e-mail e sua senha.";
 }
}
export default function Auth(){
 const dispatch=useDispatch(),navigate=useNavigate();
 const safraCiclo=useSelector(selectSafraCiclo);
 const [showPassword,setShowPassword]=useState(false),[error,setError]=useState("");
 const submitting=useRef(false);
 useEffect(()=>{
  if(safraCiclo.safra===""||safraCiclo.ciclo==="")dispatch(setSafraCilco({safra:"2023/2024",ciclo:"3"}));
 },[dispatch,safraCiclo.safra,safraCiclo.ciclo]);
 async function submit(values){
  if(submitting.current)return;
  submitting.current=true;setError("");
  try{
   const credential=await authUser(values.username.trim().toLowerCase(),values.password);
   if(!credential?.user){setError("Informe seu e-mail e sua senha.");return;}
   await dispatch(setIsAuthUser(true));
   await dispatch(setUser(credential.user));
   toast.success("Login efetuado com sucesso.");
   navigate("/");
  }catch(e){setError(authError(e))}
  finally{submitting.current=false}
 }
 return <ThemeProvider theme={loginTheme}>
  <Box sx={{minHeight:"100vh","@supports (height: 100dvh)":{minHeight:"100dvh"},boxSizing:"border-box",width:"100%",display:"flex",alignItems:"center",justifyContent:"center",p:{xs:2,sm:4},
   backgroundImage:`linear-gradient(rgba(10,29,47,.46),rgba(10,29,47,.58)),url(${background})`,backgroundSize:"cover",backgroundPosition:"center"}}>
   <Box sx={{width:"100%",maxWidth:430,bgcolor:"#fff",color:"#172d43",borderRadius:2,p:{xs:3,sm:4},boxShadow:"0 16px 48px rgba(8,25,42,.28)",boxSizing:"border-box"}}>
    <Stack spacing={3}>
     <Stack alignItems="center" spacing={1.5}>
      <Box sx={{bgcolor:"#1275b5",px:2,py:1.25,borderRadius:1.25,maxWidth:"100%"}}><Box component="img" src={Logo} alt="Diamante Agrícola" sx={{display:"block",width:"auto",height:"auto",maxHeight:62,maxWidth:"100%",objectFit:"contain"}}/></Box>
      <Box textAlign="center"><Typography component="h1" sx={{fontSize:25,fontWeight:700,color:"#172d43"}}>Acesse sua conta</Typography><Typography variant="body2" sx={{color:"#52677e",mt:.5}}>Informe suas credenciais para continuar.</Typography></Box>
     </Stack>
     <Formik initialValues={initialValues} validationSchema={schema} onSubmit={submit}>
      {({values,errors,touched,handleChange,handleBlur,handleSubmit,isSubmitting})=><Box component="form" noValidate onSubmit={handleSubmit} aria-busy={isSubmitting}>
       <Stack spacing={2}>
        {error&&<Alert severity="error" role="alert">{error}</Alert>}
        <TextField id="login-email" name="username" label="E-mail" type="email" autoComplete="username" autoFocus fullWidth variant="outlined" value={values.username} onChange={e=>{handleChange(e);if(error)setError("")}} onBlur={handleBlur} disabled={isSubmitting}
         error={Boolean(touched.username&&errors.username)} helperText={touched.username&&errors.username} inputProps={{inputMode:"email",autoCapitalize:"none",spellCheck:false}} sx={fieldSx}
         InputProps={{startAdornment:<InputAdornment position="start"><MailOutline fontSize="small" sx={{color:"#60778e"}}/></InputAdornment>}}/>
        <TextField id="login-password" name="password" label="Senha" type={showPassword?"text":"password"} autoComplete="current-password" fullWidth variant="outlined" value={values.password} onChange={e=>{handleChange(e);if(error)setError("")}} onBlur={handleBlur} disabled={isSubmitting}
         error={Boolean(touched.password&&errors.password)} helperText={touched.password&&errors.password} sx={fieldSx}
         InputProps={{startAdornment:<InputAdornment position="start"><LockOutlined fontSize="small" sx={{color:"#60778e"}}/></InputAdornment>,endAdornment:<InputAdornment position="end"><IconButton type="button" edge="end" aria-label={showPassword?"Ocultar senha":"Mostrar senha"} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)} onMouseDown={e=>e.preventDefault()} disabled={isSubmitting} sx={{color:"#52677e"}}>{showPassword?<VisibilityOff/>:<Visibility/>}</IconButton></InputAdornment>}}/>
        <LoadingButton loading={isSubmitting} loadingPosition="center" type="submit" fullWidth variant="contained" disabled={isSubmitting} sx={{minHeight:44,fontSize:15,bgcolor:"#245783",color:"#fff",boxShadow:"none","&:hover":{bgcolor:"#1a456c",boxShadow:"none"}}}>{isSubmitting?"Entrando...":"Entrar"}</LoadingButton>
        {isSubmitting&&<Typography role="status" variant="caption" textAlign="center" color="text.secondary">Autenticando sua conta...</Typography>}
        <PasswordReset initialEmail={values.username} disabled={isSubmitting}/>
       </Stack>
      </Box>}
     </Formik>
    </Stack>
   </Box>
  </Box>
 </ThemeProvider>
}
