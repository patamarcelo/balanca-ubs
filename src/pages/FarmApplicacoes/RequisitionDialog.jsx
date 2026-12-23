import {useEffect,useRef,useState} from "react";
import {Alert,Autocomplete,Box,Button,Dialog,DialogTitle,DialogContent,DialogActions,IconButton,MenuItem,Paper,Stack,TextField,Typography,CircularProgress} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/DeleteOutline";
import {farmRequest} from "../../services/farmApplicacoesApi";
import InputCategory from "./InputCategory";
import {formatUnit} from "./units";
import {validPositiveQuantity} from "./physicalOperationUtils";

const empty=()=>({id:crypto.randomUUID(),product:null,quantity:""});
export default function RequisitionDialog({onClose,onCreated}){
 const [catalog,setCatalog]=useState(null),[warehouse,setWarehouse]=useState(""),[rows,setRows]=useState(()=>[empty()]),[note,setNote]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false),op=useRef(null);
 useEffect(()=>{let live=true;farmRequest("receipts/requisitions/").then(d=>{if(live)setCatalog(d)}).catch(()=>{if(live)setError("Não foi possível carregar almoxarifados e defensivos.")});return()=>{live=false}},[]);
 const valid=warehouse&&rows.length>0&&rows.every(r=>r.product&&validPositiveQuantity(r.quantity))&&new Set(rows.map(r=>r.product?.id)).size===rows.length;
 const changed=()=>{op.current=null;setError("")};
 const edit=(id,patch)=>{changed();setRows(old=>old.map(r=>r.id===id?{...r,...patch}:r))};
 const save=async()=>{
  if(lock.current||!valid)return;lock.current=true;setBusy(true);setError("");
  if(!op.current)op.current=crypto.randomUUID();
  try{await farmRequest("receipts/requisitions/","POST",{warehouse_id:warehouse,operation_id:op.current,note,items:rows.map(r=>({product_id:r.product.id,quantity:r.quantity.replace(",",".")}))});onCreated()}
  catch(e){const status=e.response?.status;setUncertain(!status||status>=500);setError(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Não foi possível confirmar a criação. Tente novamente com o mesmo formulário ou confira a lista antes de criar outra requisição.")}
  finally{lock.current=false;setBusy(false)}
 };
 const disabled=busy||uncertain;
 return <Dialog open onClose={()=>{if(!lock.current)onClose()}} fullWidth maxWidth="md"><DialogTitle sx={{bgcolor:"#142c48",color:"#fff",fontWeight:700}}>Nova requisição de recebimento</DialogTitle><DialogContent dividers sx={{bgcolor:"#f1f5f9",p:2.5}}><Stack spacing={2}>
 <Alert severity="info">A requisição gera somente a pendência. O estoque será atualizado após a conferência física.</Alert>{error&&<Alert severity="error">{error}</Alert>}
 {!catalog&&!error?<CircularProgress size={24}/>:null}
 <Paper variant="outlined" sx={{p:2}}><TextField fullWidth select label="Almoxarifado de destino" required size="small" value={warehouse} disabled={disabled||!catalog} onChange={e=>{changed();setWarehouse(e.target.value)}}>{(catalog?.warehouses||[]).map(w=><MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}</TextField></Paper>
 <Paper variant="outlined" sx={{p:2}}><Stack spacing={1.5}><Stack direction="row" justifyContent="space-between" alignItems="center"><Typography fontWeight={700}>Produtos</Typography><Button startIcon={<AddIcon/>} size="small" disabled={disabled||rows.length>=100} onClick={()=>{changed();setRows(v=>[...v,empty()])}}>Adicionar produto</Button></Stack>
 {rows.map(r=><Stack key={r.id} direction={{xs:"column",sm:"row"}} spacing={1} alignItems={{sm:"center"}}><Autocomplete sx={{flex:1}} size="small" options={(catalog?.products||[]).filter(p=>p.id===r.product?.id||!rows.some(other=>other.product?.id===p.id))} value={r.product} disabled={disabled||!catalog} onChange={(_,v)=>edit(r.id,{product:v})} getOptionLabel={p=>p.name+" ("+formatUnit(p.unit)+")"} isOptionEqualToValue={(a,b)=>a.id===b.id} renderInput={params=><TextField {...params} label="Defensivo" required/>}/><Box sx={{minWidth:100}}>{r.product&&<InputCategory name={r.product.category}/>}</Box><TextField size="small" label={"Quantidade ("+formatUnit(r.product?.unit)+")"} value={r.quantity} required disabled={disabled} inputProps={{inputMode:"decimal"}} onChange={e=>edit(r.id,{quantity:e.target.value})} sx={{width:{xs:"100%",sm:150}}}/><IconButton aria-label="Remover produto" color="error" disabled={disabled||rows.length===1} onClick={()=>{changed();setRows(v=>v.filter(x=>x.id!==r.id))}}><DeleteIcon/></IconButton></Stack>)}
 </Stack></Paper><TextField label="Observação / origem (opcional)" multiline minRows={2} value={note} disabled={disabled} inputProps={{maxLength:1000}} onChange={e=>{changed();setNote(e.target.value)}} sx={{bgcolor:"#fff"}}/>
 </Stack></DialogContent><DialogActions><Button onClick={onClose} disabled={busy}>Cancelar</Button><Button variant="contained" disabled={busy||!valid} onClick={save}>{busy?"Gerando…":uncertain?"Verificar / tentar novamente":"Gerar requisição"}</Button></DialogActions></Dialog>
}
