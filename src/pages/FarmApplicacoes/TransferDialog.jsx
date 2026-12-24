import {useState,useEffect,useRef} from "react";
import {Alert,Box,Button,Dialog,DialogTitle,DialogContent,DialogActions,IconButton,InputAdornment,MenuItem,Paper,Stack,TextField,Typography,CircularProgress} from "@mui/material";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import CloseIcon from "@mui/icons-material/Close";
import {DatePicker} from "@mui/x-date-pickers/DatePicker";
import {LocalizationProvider} from "@mui/x-date-pickers/LocalizationProvider";
import {AdapterDayjs} from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import {farmRequest} from "../../services/farmApplicacoesApi";
import {formatUnit} from "./units";
import {receiptToday,validReceiptDate} from "./receiptFormUtils";
import {validPositiveQuantity} from "./physicalOperationUtils";
import {sectionSx,fieldSx,outlinedSx} from "./physicalOperationStyles";

const fmt=n=>Number(n).toLocaleString("pt-BR",{maximumFractionDigits:6});
export default function TransferDialog({product,source,base,onClose,onSaved}){
 const [destinations,setDestinations]=useState(null),[destination,setDestination]=useState(""),[amount,setAmount]=useState(""),[date,setDate]=useState(()=>dayjs(receiptToday())),[dateError,setDateError]=useState(null),[note,setNote]=useState("");
 const [destinationTouched,setDestinationTouched]=useState(false),[amountTouched,setAmountTouched]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false),op=useRef(null);
 useEffect(()=>{let live=true;farmRequest(base+"transfer/").then(d=>{if(live)setDestinations(d.warehouses||[])}).catch(()=>{if(live)setError("Não foi possível consultar os destinos autorizados.")});return()=>{live=false}},[base]);
 const dateValue=date?.isValid()?date.format("YYYY-MM-DD"):"";
 const dateValid=!dateError&&validReceiptDate(dateValue);
 const amountValid=validPositiveQuantity(amount,product.quantity);
 const disabled=busy||uncertain,valid=!!destination&&amountValid&&dateValid;
 const badDestination=!destination&&(destinationTouched||!!amount.trim())&&!!destinations?.length;
 const badAmount=(amountTouched||!!amount.trim())&&!amountValid;
 const u=formatUnit(product.unit);
 const changed=()=>{op.current=null;setError("")};
 const change=setter=>e=>{changed();setter(e.target.value)};
 const close=()=>{if(!lock.current)onClose()};
 const save=async()=>{
  if(!valid||lock.current)return;lock.current=true;setBusy(true);setError("");
  if(!op.current)op.current=crypto.randomUUID();
  try{const result=await farmRequest(base+"transfer/","POST",{operation_id:op.current,destination_id:destination,product_id:product.product_id,quantity:amount.replace(",","."),movement_date:dateValue,note});onSaved(result)}
  catch(e){const status=e.response?.status;setUncertain(!status||status>=500);setError(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Não foi possível confirmar a transferência. Confira o extrato antes de repetir ou tente novamente neste formulário.")}
  finally{lock.current=false;setBusy(false)}
 };
 return <Dialog className="farm-mobile-dialog" open fullWidth maxWidth="sm" onClose={close} PaperProps={{sx:{borderRadius:"6px"}}}>
  <DialogTitle sx={{bgcolor:"#142c48",color:"#fff",px:{xs:2,sm:2.5},py:1.75}}>
   <Stack direction="row" alignItems="center" spacing={1.25}><SwapHorizIcon fontSize="small"/><Typography fontSize={{xs:16,sm:19}} fontWeight={750} flex={1}>Transferência de estoque</Typography><IconButton aria-label="Fechar transferência" disabled={busy} onClick={close} size="small" sx={{color:"#fff"}}><CloseIcon/></IconButton></Stack>
  </DialogTitle>
  <DialogContent dividers sx={{bgcolor:"#f1f5f9",p:{xs:1.5,sm:2.5}}}><Stack spacing={1.75}>
   <Paper variant="outlined" sx={sectionSx}>
    <Stack spacing={.75}>
     <Typography fontWeight={750} fontSize={15}>{product.product}</Typography>
     <Typography variant="body2" color="text.secondary">Origem: {source?.farm} · {source?.name}</Typography>
     <Box sx={{bgcolor:"#eaf4ed",borderRadius:"4px",px:1.25,py:.75,display:"flex",alignItems:"center",justifyContent:"space-between",gap:1}}><Typography variant="caption" fontWeight={650} color="#236b40">Saldo disponível</Typography><Typography fontSize={16} color="#236b40" fontWeight={750} sx={{fontVariantNumeric:"tabular-nums"}}>{fmt(product.quantity)} {u}</Typography></Box>
    </Stack>
   </Paper>
   {error&&<Alert severity="error">{error}</Alert>}
   {!destinations&&!error&&<CircularProgress size={24}/>}
   {destinations?.length===0&&<Alert severity="info">Nenhum outro almoxarifado ativo autorizado.</Alert>}
   <Paper variant="outlined" sx={sectionSx}>
    <TextField fullWidth select variant="outlined" label="Almoxarifado de destino" required size="small" disabled={disabled||!destinations?.length} value={destination} onChange={change(setDestination)} onBlur={()=>setDestinationTouched(true)} error={badDestination} helperText={badDestination?"Selecione o destino.":undefined} InputLabelProps={{shrink:true}} sx={fieldSx}>
     {(destinations||[]).map(w=><MenuItem key={w.id} value={w.id}>{w.farm} · {w.name}</MenuItem>)}
    </TextField>
   </Paper>
   <Paper variant="outlined" sx={sectionSx}>
    <Stack spacing={1.5}>
     <Typography fontWeight={750} fontSize={14}>Quantidade e data efetiva</Typography>
     <Box sx={{display:"grid",gridTemplateColumns:{xs:"minmax(0,1fr)",sm:"minmax(0,1fr) 158px"},gap:1.25,alignItems:"start"}}>
      <Box sx={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",gap:1,alignItems:"start"}}>
       <TextField fullWidth required variant="outlined" size="small" label="Quantidade" placeholder="0,00" value={amount} disabled={disabled} onChange={change(setAmount)} onBlur={()=>setAmountTouched(true)} inputProps={{inputMode:"decimal",style:{textAlign:"right",fontVariantNumeric:"tabular-nums"}}} InputLabelProps={{shrink:true}} InputProps={{endAdornment:<InputAdornment position="end">{u}</InputAdornment>}} error={badAmount} helperText={badAmount?"Informe um valor positivo até o saldo disponível.":"Máximo: "+fmt(product.quantity)+" "+u} sx={fieldSx}/>
       <Button variant="outlined" color="primary" size="small" disabled={disabled} onClick={()=>{changed();setAmount(String(product.quantity).replace(".",","));setAmountTouched(true)}} sx={{...outlinedSx,height:42}}>Total</Button>
      </Box>
      <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="pt-br">
       <DatePicker label="Data efetiva" inputFormat="DD/MM/YYYY" value={date} maxDate={dayjs(receiptToday())} onError={setDateError} disabled={disabled} onChange={value=>{changed();setDate(value)}} renderInput={params=><TextField {...params} required fullWidth size="small" variant="outlined" error={!!params.error||!dateValid} helperText={!dateValid?"Informe uma data válida até hoje.":undefined} sx={fieldSx}/>}/>
      </LocalizationProvider>
     </Box>
    </Stack>
   </Paper>
   <Paper variant="outlined" sx={sectionSx}>
    <TextField fullWidth multiline minRows={2} variant="outlined" size="small" label="Observação (opcional)" placeholder="Informações sobre a transferência" value={note} disabled={disabled} onChange={change(setNote)} inputProps={{maxLength:1000}} InputLabelProps={{shrink:true}} sx={fieldSx}/>
   </Paper>
   <Alert severity="info" sx={{alignItems:"center",fontSize:12.5}}>A confirmação registra saída na origem e entrada no destino imediatamente, sem nova pendência de recebimento.</Alert>
  </Stack></DialogContent>
  <DialogActions sx={{px:{xs:1.5,sm:2.5},py:1.5,gap:1,flexWrap:"wrap"}}><Button variant="outlined" sx={outlinedSx} disabled={busy} onClick={close}>Cancelar</Button><Button variant="contained" startIcon={busy?<CircularProgress size={15} color="inherit"/>:<SwapHorizIcon/>} disabled={busy||!valid} onClick={save} sx={{minHeight:32,fontWeight:650}}>{busy?"Transferindo…":uncertain?"Verificar / tentar novamente":"Confirmar transferência"}</Button></DialogActions>
 </Dialog>
}
