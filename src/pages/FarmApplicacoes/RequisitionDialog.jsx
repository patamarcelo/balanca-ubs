import {useEffect,useRef,useState} from "react";
import {Alert,Autocomplete,Box,Button,Dialog,DialogTitle,DialogContent,DialogActions,IconButton,MenuItem,Paper,Stack,TextField,Typography,CircularProgress,InputAdornment,Tooltip} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/DeleteOutline";
import CloseIcon from "@mui/icons-material/Close";
import AssignmentIcon from "@mui/icons-material/AssignmentOutlined";
import {farmRequest} from "../../services/farmApplicacoesApi";
import InputCategory from "./InputCategory";
import {formatUnit} from "./units";
import {validPositiveQuantity} from "./physicalOperationUtils";

const empty=()=>({id:crypto.randomUUID(),product:null,quantity:"",productTouched:false,quantityTouched:false});
const sectionSx={p:{xs:1.5,sm:2},borderColor:"#dce4ed",borderRadius:"6px"};
const fieldSx={
 "& .MuiOutlinedInput-root":{bgcolor:"#fff",minHeight:42,borderRadius:"5px","& fieldset":{borderColor:"#c4d0de"},"&:hover fieldset":{borderColor:"#7f9ab5"},"&.Mui-focused fieldset":{borderColor:"#245783"},"&.Mui-error fieldset, &.Mui-error:hover fieldset, &.Mui-error.Mui-focused fieldset":{borderColor:"#d32f2f"}},
 "& .MuiInputBase-input":{fontSize:14},
 "& .MuiFormHelperText-root":{mx:0,fontSize:11}
};
const outlinedSx={fontWeight:650,borderRadius:"4px",color:"#245783",borderColor:"#91abc4",whiteSpace:"nowrap",minHeight:32,px:1.25};
export default function RequisitionDialog({onClose,onCreated}){
 const [catalog,setCatalog]=useState(null),[warehouse,setWarehouse]=useState(""),[warehouseTouched,setWarehouseTouched]=useState(false),[rows,setRows]=useState(()=>[empty()]),[note,setNote]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false),op=useRef(null);
 useEffect(()=>{let live=true;farmRequest("receipts/requisitions/").then(d=>{if(live)setCatalog(d)}).catch(()=>{if(live)setError("Não foi possível carregar almoxarifados e defensivos.")});return()=>{live=false}},[]);
 const valid=warehouse&&rows.length>0&&rows.every(r=>r.product&&validPositiveQuantity(r.quantity))&&new Set(rows.map(r=>r.product?.id)).size===rows.length;
 const changed=()=>{op.current=null;setError("")};
 const edit=(id,patch)=>{changed();setRows(old=>old.map(r=>r.id===id?{...r,...patch}:r))};
 const touch=(id,field)=>setRows(old=>old.map(r=>r.id===id?{...r,[field]:true}:r));
 const save=async()=>{
  if(lock.current||!valid)return;lock.current=true;setBusy(true);setError("");
  if(!op.current)op.current=crypto.randomUUID();
  try{await farmRequest("receipts/requisitions/","POST",{warehouse_id:warehouse,operation_id:op.current,note,items:rows.map(r=>({product_id:r.product.id,quantity:r.quantity.replace(",",".")}))});onCreated()}
  catch(e){const status=e.response?.status;setUncertain(!status||status>=500);setError(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Não foi possível confirmar a criação. Tente novamente com o mesmo formulário ou confira a lista antes de criar outra requisição.")}
  finally{lock.current=false;setBusy(false)}
 };
 const disabled=busy||uncertain;
 const close=()=>{if(!lock.current)onClose()};
 return <Dialog className="farm-mobile-dialog" open onClose={close} fullWidth maxWidth="md" PaperProps={{sx:{borderRadius:"6px"}}}>
  <DialogTitle sx={{bgcolor:"#142c48",color:"#fff",px:{xs:2,sm:2.5},py:1.75}}>
   <Stack direction="row" alignItems="center" spacing={1.25}><AssignmentIcon fontSize="small"/><Typography fontSize={{xs:16,sm:19}} fontWeight={750} flex={1}>Nova requisição de recebimento</Typography><IconButton aria-label="Fechar requisição" disabled={busy} onClick={close} size="small" sx={{color:"#fff"}}><CloseIcon/></IconButton></Stack>
  </DialogTitle>
  <DialogContent dividers sx={{bgcolor:"#f1f5f9",p:{xs:1.5,sm:2.5}}}><Stack spacing={1.75}>
   <Alert severity="info" sx={{alignItems:"center",fontSize:12.5}}>A requisição gera somente a pendência. O estoque será atualizado após a conferência física.</Alert>
   {error&&<Alert severity="error">{error}</Alert>}
   {!catalog&&!error?<CircularProgress size={24}/>:null}
   <Paper variant="outlined" sx={sectionSx}>
    <TextField fullWidth select variant="outlined" label="Almoxarifado de destino" required size="small" value={warehouse} disabled={disabled||!catalog} onBlur={()=>setWarehouseTouched(true)} error={warehouseTouched&&!warehouse} helperText={warehouseTouched&&!warehouse?"Selecione o destino.":undefined} InputLabelProps={{shrink:true}} sx={fieldSx} onChange={e=>{changed();setWarehouse(e.target.value)}}>
     {(catalog?.warehouses||[]).map(w=><MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}
    </TextField>
   </Paper>
   <Paper variant="outlined" sx={sectionSx}><Stack spacing={1.5}>
    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
     <Box><Typography fontWeight={750} fontSize={14}>Produtos</Typography><Typography variant="caption" color="text.secondary">{rows.length} {rows.length===1?"item":"itens"}</Typography></Box>
     <Button variant="outlined" color="primary" startIcon={<AddIcon/>} size="small" sx={outlinedSx} disabled={disabled||rows.length>=100||!catalog} onClick={()=>{changed();setRows(v=>[...v,empty()])}}>Adicionar produto</Button>
    </Stack>
    {rows.map((r,index)=>{
     const badProduct=!r.product&&(r.productTouched||!!r.quantity.trim());
     const badQuantity=(r.quantityTouched||!!r.quantity.trim())&&!validPositiveQuantity(r.quantity);
     return <Box key={r.id} sx={{display:"grid",gridTemplateColumns:{xs:"minmax(0,1fr) 38px",sm:"minmax(0,1fr) 116px 144px 38px"},alignItems:"start",gap:1.25,pt:index?1.5:0,borderTop:index?"1px solid #e5ebf1":"none"}}>
      <Autocomplete sx={{minWidth:0,gridColumn:{xs:"1 / -1",sm:"auto"}}} size="small" options={(catalog?.products||[]).filter(p=>p.id===r.product?.id||!rows.some(other=>other.product?.id===p.id))} value={r.product} disabled={disabled||!catalog} onChange={(_,v)=>edit(r.id,{product:v,productTouched:true})} onBlur={()=>touch(r.id,"productTouched")} getOptionLabel={p=>p.name+" ("+formatUnit(p.unit)+")"} isOptionEqualToValue={(a,b)=>a.id===b.id} renderInput={params=><TextField {...params} variant="outlined" label="Defensivo" placeholder="Buscar defensivo" required error={badProduct} helperText={badProduct?"Selecione o defensivo.":undefined} InputLabelProps={{...params.InputLabelProps,shrink:true}} sx={fieldSx}/>}/>
      <Box sx={{display:"flex",alignItems:"center",minHeight:{xs:24,sm:42},minWidth:0,gridColumn:{xs:"1 / -1",sm:"auto"}}}>{r.product?<InputCategory name={r.product.category}/>:<Typography variant="caption" color="text.secondary">Categoria</Typography>}</Box>
      <TextField fullWidth variant="outlined" size="small" label="Quantidade" placeholder="0,00" value={r.quantity} required disabled={disabled} error={badQuantity} helperText={badQuantity?"Quantidade positiva, até 6 decimais.":undefined} InputLabelProps={{shrink:true}} inputProps={{inputMode:"decimal",style:{textAlign:"right",fontVariantNumeric:"tabular-nums"}}} InputProps={{endAdornment:r.product?<InputAdornment position="end">{formatUnit(r.product.unit)}</InputAdornment>:null}} onChange={e=>edit(r.id,{quantity:e.target.value})} onBlur={()=>touch(r.id,"quantityTouched")} sx={fieldSx}/>
      <Tooltip title="Remover produto"><span><IconButton aria-label="Remover produto" color="error" disabled={disabled||rows.length===1} onClick={()=>{changed();setRows(v=>v.filter(x=>x.id!==r.id))}} sx={{width:38,height:42,border:"1px solid #e4bcbc",borderRadius:"5px"}}><DeleteIcon fontSize="small"/></IconButton></span></Tooltip>
     </Box>;
    })}
   </Stack></Paper>
   <Paper variant="outlined" sx={sectionSx}><TextField fullWidth variant="outlined" size="small" label="Observação / origem (opcional)" placeholder="Informações sobre o envio" multiline minRows={2} value={note} disabled={disabled} inputProps={{maxLength:1000}} InputLabelProps={{shrink:true}} onChange={e=>{changed();setNote(e.target.value)}} sx={fieldSx}/></Paper>
  </Stack></DialogContent>
  <DialogActions sx={{px:2.5,py:1.5,gap:1}}><Button variant="outlined" sx={outlinedSx} onClick={close} disabled={busy}>Cancelar</Button><Button variant="contained" disabled={busy||!valid} onClick={save} startIcon={busy?<CircularProgress size={15} color="inherit"/>:undefined} sx={{minHeight:32,fontWeight:650}}>{busy?"Gerando…":uncertain?"Verificar / tentar novamente":"Gerar requisição"}</Button></DialogActions>
 </Dialog>
}
