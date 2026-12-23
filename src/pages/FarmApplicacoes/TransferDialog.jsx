import {useState,useEffect,useRef} from "react";
import {Alert,Box,Button,Dialog,DialogTitle,DialogContent,DialogActions,MenuItem,Stack,TextField,Typography,CircularProgress} from "@mui/material";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import {farmRequest} from "../../services/farmApplicacoesApi";
import {formatUnit} from "./units";
import {receiptToday,validReceiptDate} from "./receiptFormUtils";
import {validPositiveQuantity} from "./physicalOperationUtils";
const fmt=n=>Number(n).toLocaleString("pt-BR",{maximumFractionDigits:6});
export default function TransferDialog({product,source,base,onClose,onSaved}){
 const [destinations,setDestinations]=useState(null),[destination,setDestination]=useState(""),[amount,setAmount]=useState(""),[date,setDate]=useState(receiptToday),[note,setNote]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false),op=useRef(null);
 useEffect(()=>{let live=true;farmRequest(base+"transfer/").then(d=>{if(live)setDestinations(d.warehouses||[])}).catch(()=>{if(live)setError("Não foi possível consultar os destinos autorizados.")});return()=>{live=false}},[base]);
 const disabled=busy||uncertain,valid=!!destination&&validPositiveQuantity(amount,product.quantity)&&validReceiptDate(date);
 const change=setter=>e=>{op.current=null;setter(e.target.value);setError("")};
 const save=async()=>{
  if(!valid||lock.current)return;lock.current=true;setBusy(true);setError("");
  if(!op.current)op.current=crypto.randomUUID();
  try{const result=await farmRequest(base+"transfer/","POST",{operation_id:op.current,destination_id:destination,product_id:product.product_id,quantity:amount.replace(",","."),movement_date:date,note});onSaved(result)}
  catch(e){const status=e.response?.status;setUncertain(!status||status>=500);setError(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Não foi possível confirmar a transferência. Confira o extrato antes de repetir ou tente novamente neste formulário.")}
  finally{lock.current=false;setBusy(false)}
 };
 return <Dialog open fullWidth maxWidth="sm" onClose={()=>{if(!lock.current)onClose()}}><DialogTitle sx={{bgcolor:"#142c48",color:"#fff"}}><Stack direction="row" alignItems="center" spacing={1}><SwapHorizIcon/><Typography fontWeight={700}>Transferência de estoque</Typography></Stack></DialogTitle><DialogContent dividers sx={{p:2.5,bgcolor:"#f1f5f9"}}><Stack spacing={2}>
 <Box sx={{p:1.5,bgcolor:"#fff",borderRadius:1,border:"1px solid #dce4ed"}}><Typography fontWeight={700}>{product.product}</Typography><Typography variant="body2" color="text.secondary">Origem: {source?.farm} · {source?.name}</Typography><Typography fontWeight={700} color="#236b40">Disponível: {fmt(product.quantity)} {formatUnit(product.unit)}</Typography></Box>
 {error&&<Alert severity="error">{error}</Alert>}{!destinations&&!error&&<CircularProgress size={24}/>}
 {destinations?.length===0&&<Alert severity="info">Nenhum outro almoxarifado ativo autorizado.</Alert>}
 <TextField select label="Almoxarifado de destino" required size="small" disabled={disabled||!destinations?.length} value={destination} onChange={change(setDestination)}>{(destinations||[]).map(w=><MenuItem key={w.id} value={w.id}>{w.farm} · {w.name}</MenuItem>)}</TextField>
 <Stack direction={{xs:"column",sm:"row"}} spacing={1}><TextField fullWidth required size="small" label={"Quantidade ("+formatUnit(product.unit)+")"} value={amount} disabled={disabled} onChange={change(setAmount)} inputProps={{inputMode:"decimal"}} error={!!amount&&!validPositiveQuantity(amount,product.quantity)} helperText={"Máximo: "+fmt(product.quantity)}/><Button size="small" variant="outlined" disabled={disabled} onClick={()=>{op.current=null;setAmount(String(product.quantity).replace(".",","))}}>Total</Button><TextField type="date" required size="small" label="Data efetiva" value={date} disabled={disabled} onChange={change(setDate)} InputLabelProps={{shrink:true}} inputProps={{max:receiptToday()}} sx={{minWidth:155}}/></Stack>
 <TextField multiline minRows={2} size="small" label="Observação (opcional)" value={note} disabled={disabled} onChange={change(setNote)} inputProps={{maxLength:1000}}/>
 <Alert severity="info">A confirmação registra saída na origem e entrada no destino imediatamente, sem nova pendência de recebimento.</Alert>
 </Stack></DialogContent><DialogActions><Button disabled={busy} onClick={onClose}>Cancelar</Button><Button variant="contained" startIcon={<SwapHorizIcon/>} disabled={busy||!valid} onClick={save}>{busy?"Transferindo…":uncertain?"Verificar / tentar novamente":"Confirmar transferência"}</Button></DialogActions></Dialog>
}
