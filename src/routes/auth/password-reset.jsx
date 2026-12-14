import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, TextField } from "@mui/material";
import LoadingButton from "@mui/lab/LoadingButton";
import { useRef, useState } from "react";
import * as yup from "yup";
import toast from "react-hot-toast";
import { triggerResetEmail } from "../../utils/firebase/firebase";

const emailSchema=yup.string().trim().email().required();
export default function PasswordReset({initialEmail="",disabled=false}){
 const [open,setOpen]=useState(false),[email,setEmail]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const sending=useRef(false);
 function close(){if(!sending.current)setOpen(false)}
 async function send(event){
  event.preventDefault();
  if(sending.current)return;
  const address=email.trim().toLowerCase();
  if(!emailSchema.isValidSync(address)){setError("Informe um e-mail válido.");return;}
  sending.current=true;setBusy(true);setError("");
  try{
   await triggerResetEmail(address);
   setOpen(false);
   toast.success("Se o e-mail estiver cadastrado, você receberá as instruções de redefinição.");
  }catch(e){
   if(e?.code==="auth/user-not-found"){
    setOpen(false);
    toast.success("Se o e-mail estiver cadastrado, você receberá as instruções de redefinição.");
   }else setError(e?.code==="auth/network-request-failed"?"Verifique sua conexão e tente novamente.":"Não foi possível enviar as instruções. Tente novamente.");
  }finally{sending.current=false;setBusy(false)}
 }
 return <Box sx={{textAlign:"center"}}>
  <Button type="button" disabled={disabled} onClick={()=>{setEmail(initialEmail.trim());setError("");setOpen(true)}} sx={{color:"#245783",fontSize:13,fontWeight:600}}>Esqueci minha senha</Button>
  <Dialog open={open} onClose={close} fullWidth maxWidth="xs" onClick={e=>e.stopPropagation()}>
   <Box component="form" noValidate onSubmit={e=>{e.stopPropagation();send(e)}}>
    <DialogTitle sx={{fontWeight:700}}>Redefinir senha</DialogTitle>
    <DialogContent><Stack spacing={2}>
     <DialogContentText>Informe seu e-mail de cadastro. Enviaremos um link de redefinição de senha. Confira também a caixa de spam.</DialogContentText>
     <TextField autoFocus fullWidth size="small" id="reset-email" label="E-mail" type="email" autoComplete="email" value={email} disabled={busy} onChange={e=>{setEmail(e.target.value);setError("")}} error={!!error&&error==="Informe um e-mail válido."} inputProps={{autoCapitalize:"none",spellCheck:false}}/>
     {error&&<Alert severity="error">{error}</Alert>}
    </Stack></DialogContent>
    <DialogActions><Button type="button" disabled={busy} onClick={close}>Cancelar</Button><LoadingButton type="submit" variant="contained" loading={busy} disabled={busy||!email.trim()}>Enviar link</LoadingButton></DialogActions>
   </Box>
  </Dialog>
 </Box>
}
