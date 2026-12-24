import {useCallback,useEffect,useRef,useState} from "react";
import {Alert,Box,Button as MuiButton,Checkbox,Chip,CircularProgress,LinearProgress,FormControlLabel,MenuItem,Paper,Stack,TextField,Typography,Autocomplete,Dialog,DialogTitle,DialogContent,DialogActions} from "@mui/material";
import {DatePicker} from "@mui/x-date-pickers/DatePicker";
import {LocalizationProvider} from "@mui/x-date-pickers/LocalizationProvider";
import {AdapterDayjs} from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import RequisitionDialog from "./RequisitionDialog";
import {createReceiptReadGate,shouldRefreshReceiptList,retainReceiptSelection} from "./receiptSyncUtils";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import PrintIcon from "@mui/icons-material/PrintOutlined";
import WarningAmberIcon from "@mui/icons-material/WarningAmberOutlined";
import {downloadReceiptReport, downloadPendingReceiptsReport, downloadCombinedReceiptsReport, isPrintableHistoryReceipt, updateHistorySelection, selectedHistoryReceipts, orderedReceiptItems} from "./receiptReport";
import CheckIcon from "@mui/icons-material/Check";
import UndoIcon from "@mui/icons-material/Undo";
import {receiptItemStatus, receiptQuantityNote, missingReceiptProduct, receiptToday, validReceiptDate, displayReceiptDate} from "./receiptFormUtils";
import CloseIcon from "@mui/icons-material/Close";
import ReceiptIcon from "@mui/icons-material/LocalShippingOutlined";
import {farmRequest} from "../../services/farmApplicacoesApi";
import {staleWarehouseStock} from "../../store/farmApplicacoes/cache";
// Compact buttons scoped to the fiscal receiving screen, including dialogs.
function Button({sx, ...props}){
 return <MuiButton {...props} size="small" sx={[
  {minHeight:26,minWidth:0,px:1.1,py:.25,fontSize:11.5,lineHeight:1.45,fontWeight:600,
   "& .MuiButton-startIcon":{mr:.5,ml:0},
   "& .MuiButton-endIcon":{ml:.5,mr:0},
   "& .MuiButton-startIcon > *:nth-of-type(1), & .MuiButton-endIcon > *:nth-of-type(1)":{fontSize:14}},
  ...(Array.isArray(sx)?sx:sx?[sx]:[])
 ]}/>;
}
const labels={unassigned:"Sem destino",pending:"Pendente",partial:"Parcial",review:"Divergência",received:"Recebida",cancelled:"Cancelada"};
const msg=e=>{const d=e.response?.data;return typeof d?.detail==="string"?d.detail:Array.isArray(d)?d.join(" "):"Não foi possível concluir a operação."};
const unit=u=>({l:"L",kg:"Kg",un:"Un"}[u]||u||"");
const inputQty=n=>n==null?"":String(Number(n));
const fiscalDate=d=>d?new Date(d).toLocaleDateString("pt-BR"):"—";
const fmt=n=>n==null?"—":Number(n).toLocaleString("pt-BR",{maximumFractionDigits:6});
function Item({item,receipt,index,total,products,catalogStatus,onRetry,canConfirm,busy,onConfirm,onUndo,onRemove}){
 const manual=receipt.source_type==="requisition";
 const declared=manual?item.requested_quantity:item.fiscal_quantity;
 const reference=item.expected_quantity??declared;
 const fiscalUnit=item.fiscal_unit||item.unit;
 const [product,setProduct]=useState(item.product_id||null),[qty,setQty]=useState(inputQty(reference)),[note,setNote]=useState(""),[checked,setChecked]=useState(false);
 const [movementDate,setMovementDate]=useState(()=>dayjs(receiptToday())),[dateError,setDateError]=useState(null);
 const dateValue=movementDate?.isValid()?movementDate.format("YYYY-MM-DD"):"";
 const dateValid=!dateError&&validReceiptDate(dateValue,receiptToday());
 const chosen=products.find(p=>p.id===product)||null;
 const stockUnit=item.confirmed?(item.received_unit||item.unit):(chosen?.unit||item.unit);
 const unitDiff=!!stockUnit&&String(fiscalUnit||'').toLowerCase()!==String(stockUnit).toLowerCase();
 const referenceReady=catalogStatus==="ready";
 const awaitingReference=canConfirm&&catalogStatus==="loading";
 const actual=item.confirmed?item.received_quantity:qty;
 const difference=reference!=null&&actual!=null&&actual!==""&&Number.isFinite(Number(actual))?Math.round((Number(actual)-Number(reference))*1e6)/1e6:null;
 const n=Number(qty),expected=Number(reference);
 const quantityValid=qty.trim()!==""&&/^(?:\d+(?:\.\d{1,6})?|\.\d{1,6})$/.test(qty)&&Number.isFinite(n)&&n>=0&&n<=expected;
 const missingProduct=missingReceiptProduct(item.confirmed,canConfirm,referenceReady,chosen);
 const itemStatus=receiptItemStatus(item);
 const statusColor=itemStatus==="Conferido"?"#267343":itemStatus==="Não recebido"?"#b32626":"#855308";
 const statusBg=itemStatus==="Conferido"?"#e6f4ea":itemStatus==="Não recebido"?"#fce8e8":"#fff0cd";
 const changeQuantity=value=>{setQty(value);setNote(previous=>receiptQuantityNote(previous,value,manual));setChecked(false)};
 const valid=dateValid&&referenceReady&&reference!=null&&chosen&&quantityValid&&(n===expected||note.trim())&&checked;
 return <Box className="farm-receipt-item" sx={{border:"1px solid",borderColor:itemStatus==="Não recebido"?"#d89999":item.confirmed?"#dce4ed":"#e0a64c",borderRadius:1,p:{xs:1.25,sm:2},minWidth:0}}>
 <Stack spacing={{xs:1,sm:1.5}}>
 <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}><Typography fontWeight={700} sx={{fontSize:{xs:14,sm:16},minWidth:0,overflowWrap:"anywhere",lineHeight:1.35}}>{item.description}</Typography><Chip size="small" icon={itemStatus==="Conferido"?<CheckIcon/>:itemStatus==="Não recebido"?<CloseIcon/>:<WarningAmberIcon/>} label={itemStatus+" · "+(index+1)+" / "+total} sx={{fontWeight:700,fontSize:11,flexShrink:0,bgcolor:statusBg,color:statusColor,"& .MuiChip-icon":{color:"inherit",fontSize:15}}}/></Stack>
 <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="caption" color="text.secondary">{manual?"Quantidade requisitada":("Código Protheus "+item.code+" · Quantidade fiscal")} {fmt(declared)} {unit(fiscalUnit)}</Typography>{manual&&!item.confirmed&&onRemove&&<Button color="error" variant="outlined" startIcon={<DeleteOutlineIcon/>} disabled={busy} onClick={()=>onRemove(receipt,item)}>Remover produto</Button>}</Stack>
 <Box sx={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:{xs:.7,sm:1.5},bgcolor:"#f1f5f9",p:{xs:1,sm:1.5},borderRadius:1}}>
 <Box><Typography variant="caption" color="text.secondary">{manual?"Qt. Requisitada":"Qt. Enviada"}</Typography><Typography fontWeight={750} sx={{fontSize:{xs:15,sm:20},lineHeight:1.3,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere"}}>{fmt(declared)} {unit(fiscalUnit)||(!manual?"unid. NF":"")}</Typography></Box>
 <Box><Typography variant="caption" color="text.secondary">{item.confirmed?"Recebida":"A conferir"}</Typography><Typography fontWeight={750} sx={{fontSize:{xs:15,sm:20},lineHeight:1.3,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere"}}>{actual===""?"—":fmt(actual)} {unit(stockUnit)}</Typography></Box>
 <Box sx={{borderLeft:"1px solid #dce4ed",pl:{xs:1,sm:1.5}}}><Typography variant="caption" color="text.secondary">Diferença</Typography>{difference===0?<Stack direction="row" alignItems="center" spacing={.6} sx={{color:"#267343"}}><DoneAllIcon sx={{fontSize:{xs:16,sm:20},flexShrink:0}}/><Typography variant="caption" fontWeight={700} sx={{fontSize:11,lineHeight:1.2}}>Igual</Typography></Stack>:<Typography fontWeight={750} sx={{fontSize:{xs:15,sm:20},lineHeight:1.3,fontVariantNumeric:"tabular-nums",color:difference<0?"#b32626":difference>0?"#245783":"text.secondary",overflowWrap:"anywhere"}}>{difference==null?"—":(difference>0?"+":"")+fmt(difference)+" "+unit(stockUnit)}</Typography>}</Box>
 </Box>
 {!manual&&unitDiff&&<Typography variant="caption" color="text.secondary">NF em {unit(fiscalUnit)||"unidade fiscal não identificada"} · Estoque em {unit(stockUnit)} · Regra 1:1 (mesma quantidade numérica).</Typography>}
 {reference!=null&&Number(reference)!==Number(declared)&&<Typography variant="caption" color="text.secondary">Referência física revisada anteriormente: {fmt(reference)} {unit(stockUnit)}</Typography>}
 {item.confirmed?<><Stack direction={{xs:"column",sm:"row"}} justifyContent="space-between" spacing={.5}><Typography variant="body2" fontWeight={650}>Defensivo vinculado ao estoque: {item.product||"—"}</Typography>{item.movement_date&&<Typography variant="body2" color="text.secondary">{itemStatus==="Não recebido"?"Data da conferência":"Data efetiva"}: <Box component="span" fontWeight={700}>{displayReceiptDate(item.movement_date)}</Box></Typography>}</Stack><Alert severity={itemStatus==="Não recebido"?"error":itemStatus==="Conferido"?"success":"warning"}>{itemStatus}: {fmt(item.received_quantity)} {unit(stockUnit)} {item.note&&" — "+item.note}</Alert>{onUndo&&<Box sx={{display:"flex",justifyContent:"flex-end"}}><Button color="warning" variant="outlined" startIcon={<UndoIcon/>} disabled={busy} onClick={()=>onUndo(receipt,item)}>Desfazer conferência</Button></Box>}</>:<>
 {reference==null&&<Alert severity="warning">Unidade ou quantidade física pendente de validação fiscal.</Alert>}
 <Box sx={{display:"grid",gridTemplateColumns:{xs:"minmax(0,1fr)",sm:"minmax(0,1fr) minmax(180px,220px)"},gap:{xs:1,sm:1.25},alignItems:"start"}}>
 <Autocomplete options={products} value={chosen} loading={awaitingReference} loadingText="Buscando referência..." noOptionsText="Nenhum defensivo encontrado" getOptionLabel={p=>p.name+" ("+unit(p.unit)+")"} isOptionEqualToValue={(a,b)=>a.id===b.id} onChange={(_,v)=>{setProduct(v?.id??null);setChecked(false)}} disabled={manual||!canConfirm||busy||!referenceReady} renderInput={params=><TextField {...params} size="small" required error={missingProduct} sx={missingProduct?{"&& .MuiOutlinedInput-root .MuiOutlinedInput-notchedOutline":{borderColor:"#b32626 !important",borderWidth:"1.5px !important"}}:undefined} helperText={missingProduct?"Selecione o defensivo correspondente para continuar.":undefined} label="Defensivo correspondente" placeholder={awaitingReference?"Buscando referência...":!chosen&&referenceReady?"Selecione manualmente":""} InputLabelProps={{...params.InputLabelProps,shrink:true}} InputProps={{...params.InputProps,endAdornment:<>{awaitingReference&&<CircularProgress color="inherit" size={18}/>} {params.InputProps.endAdornment}</>}}/>}/>
 <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="pt-br"><DatePicker label="Data efetiva" inputFormat="DD/MM/YYYY" value={movementDate} maxDate={dayjs(receiptToday())} onError={setDateError} disabled={!canConfirm||busy} onChange={value=>{setMovementDate(value);setChecked(false)}} renderInput={params=><TextField {...params} required fullWidth size="small" error={!!params.error||!dateValid} helperText={!dateValid?"Informe uma data válida, não futura.":qty.trim()!==""&&n===0?"Data da conferência física":"Data real do recebimento"} sx={{"& .MuiInputBase-input":{fontVariantNumeric:"tabular-nums"}}}/>}/></LocalizationProvider>
 </Box>
 {awaitingReference&&<Typography variant="caption" color="text.secondary" role="status">Buscando referência no cadastro de defensivos...</Typography>}
 {canConfirm&&catalogStatus==="error"&&<Alert severity="error" action={<Button color="inherit" size="small" onClick={onRetry}>Tentar novamente</Button>}>Não foi possível consultar o cadastro de defensivos.</Alert>}
 {!canConfirm&&item.product&&<Typography variant="body2">Defensivo sugerido: {item.product}</Typography>}
 <Stack direction={{xs:"column",sm:"row"}} spacing={1} alignItems={{xs:"stretch",sm:"center"}}><TextField size="small" type="number" label={"Quantidade recebida ("+unit(stockUnit)+")"} value={qty} disabled={!canConfirm||busy} onChange={e=>changeQuantity(e.target.value)} inputProps={{min:0,step:"0.000001"}}/><Box sx={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:.75}}><Button sx={{minHeight:32,alignSelf:"stretch",whiteSpace:"nowrap"}} variant="outlined" color="success" startIcon={<CheckIcon/>} disabled={!canConfirm||busy||reference==null} onClick={()=>changeQuantity(inputQty(reference))}>Integral</Button><Button sx={{minHeight:32,alignSelf:"stretch",whiteSpace:"nowrap"}} variant="outlined" color="error" startIcon={<CloseIcon/>} disabled={!canConfirm||busy} onClick={()=>changeQuantity("0")}>Não recebido</Button></Box></Stack>
 <TextField size="small" label="Observação / motivo da divergência" value={note} disabled={!canConfirm||busy} onChange={e=>setNote(e.target.value)} inputProps={{maxLength:1000}}/>
 <FormControlLabel sx={{m:0,alignItems:"center","& .MuiFormControlLabel-label":{fontSize:12,lineHeight:1.4},"& .MuiCheckbox-root":{p:1},"& .MuiSvgIcon-root":{fontSize:20}}} control={<Checkbox checked={checked} disabled={!canConfirm||busy} onChange={e=>setChecked(e.target.checked)}/>} label="Conferi fisicamente o produto e a quantidade"/>
 {canConfirm&&chosen&&reference!=null&&qty!==""&&!quantityValid&&<Typography variant="caption" color="error">Informe uma quantidade entre 0 e {fmt(expected)} {unit(stockUnit)}, com até 6 casas decimais.</Typography>}
 {canConfirm&&quantityValid&&n!==expected&&!note.trim()&&<Typography variant="caption" color="warning.main">Informe o motivo da divergência para confirmar.</Typography>}
 <Button className="farm-receipt-confirm" sx={{minHeight:40,py:.75,fontSize:12}} variant="contained" color={qty.trim()!==""&&n===0?"warning":"primary"} disabled={!valid||!canConfirm||busy} onClick={()=>onConfirm(receipt,item,product,qty,note,dateValue)}>{qty.trim()!==""&&n===0?"Confirmar não recebimento":"Confirmar entrada de "+fmt(qty)+" "+unit(stockUnit)}</Button>
 </>}
 </Stack></Box>
}
export default function ReceiptsPanel({project,admin,onChanged,receiptSummary,receiptSyncVersion}){
 const [mode,setMode]=useState(project?"project":"admin"),[rows,setRows]=useState([]),[products,setProducts]=useState([]),[warehouses,setWarehouses]=useState([]),[events,setEvents]=useState([]),[doc,setDoc]=useState(""),[search,setSearch]=useState(""),[history,setHistory]=useState(false),[canConfirm,setCanConfirm]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[success,setSuccess]=useState(""),[selected,setSelected]=useState(null),[target,setTarget]=useState(""),[reason,setReason]=useState("");
 const [permanent,setPermanent]=useState(false),[reverseTarget,setReverseTarget]=useState(null),[reverseReason,setReverseReason]=useState(""),[reverseItem,setReverseItem]=useState(null);
 const [catalogStatus,setCatalogStatus]=useState("idle"),[catalogRetry,setCatalogRetry]=useState(0);
 const [warehouseFilter,setWarehouseFilter]=useState("all"),[projectWarehouses,setProjectWarehouses]=useState([]);
 const [printing,setPrinting]=useState(null),[newReq,setNewReq]=useState(false),[removeTarget,setRemoveTarget]=useState(null),[removeReason,setRemoveReason]=useState("");
 const [historySelection,setHistorySelection]=useState({key:null,ids:[]});
 const readGate=useRef(null),mutationLock=useRef(false),lastSync=useRef(receiptSyncVersion);
 if(!readGate.current)readGate.current=createReceiptReadGate();
 const load=useCallback(async(document="",silent=false)=>{
  if(silent&&mutationLock.current)return;
  const gate=readGate.current,g=gate.start(silent);
  if(g===null)return;
  if(!silent){setLoading(true);setError("");setRows([]);setEvents([]);setProducts([]);setCatalogStatus("idle");setSelected(null);}
  try{
   if(mode==="admin"&&admin){
    const d=await farmRequest("receipts/admin/?document="+encodeURIComponent(document));
    if(!gate.isCurrent(g))return;setRows(d.receipts||[]);setWarehouses(d.warehouses||[]);setEvents(d.events||[]);
   }else if(project){
    const params=new URLSearchParams({view:history?"history":"pending"});
    if(warehouseFilter!=="all")params.set("warehouse_id",warehouseFilter);
    const d=await farmRequest("projects/"+project+"/receipts/?"+params.toString());
    if(!gate.isCurrent(g))return;
    const receipts=d.receipts||[];
    setRows(receipts);setCanConfirm(d.can_confirm===true);
    if(silent)setSelected(previous=>retainReceiptSelection(previous,receipts));
    setProjectWarehouses(Array.isArray(d.warehouses)?d.warehouses:[...new Map(receipts.filter(r=>r.warehouse_id).map(r=>[String(r.warehouse_id),{id:r.warehouse_id,name:r.warehouse||"Almoxarifado"}])).values()]);

   }
  }catch(e){if(gate.isCurrent(g)&&!silent)setError(msg(e))}finally{if(gate.finish(g)&&!silent)setLoading(false)}
 },[mode,project,admin,history,warehouseFilter]);
 useEffect(()=>{load();return()=>{readGate.current.invalidate()}},[load]);
 useEffect(()=>{
  if(!shouldRefreshReceiptList({mode,project,busy,loading,version:receiptSyncVersion,lastVersion:lastSync.current}))return;
  lastSync.current=receiptSyncVersion;
  load("",true);
 },[mode,project,busy,loading,receiptSyncVersion,load]);
 const receipt=rows.find(r=>r.id===selected);
 useEffect(()=>{
  let live=true;setProducts([]);
  if(mode==="project"&&project&&receipt?.warehouse_id&&canConfirm){
   setCatalogStatus("loading");
   farmRequest("projects/"+project+"/warehouses/"+receipt.warehouse_id+"/stock/catalog/").then(d=>{if(live){setProducts(d.products||[]);setCatalogStatus("ready")}}).catch(()=>{if(live)setCatalogStatus("error")});
  }else setCatalogStatus("idle");
  return()=>{live=false};
 },[mode,project,receipt?.warehouse_id,canConfirm,catalogRetry]);
 async function mutate(path,data,warehouse){
  if(mutationLock.current)return false;mutationLock.current=true;readGate.current.invalidate();setBusy(true);setError("");setSuccess("");
  try{const result=await farmRequest(path,"POST",data);if(warehouse)staleWarehouseStock(warehouse);setSuccess("Operação registrada.");setReverseTarget(null);onChanged?.();if(mode==="project"&&result?.id){setRows(old=>old.map(r=>r.id===result.id?result:r));}else await load(mode==="admin"?doc:"");return true}
  catch(e){setError(msg(e));return false}finally{mutationLock.current=false;setBusy(false)}
 }
 function beginUndo(r,item=null){setError("");setReverseTarget(r);setReverseItem(item);setReverseReason("")}
 async function confirmUndo(){if(!reverseTarget)return;const r=reverseTarget,item=reverseItem;const items=item?[item]:r.items.filter(i=>i.confirmed);const path="receipts/"+r.id+(item?"/items/"+item.id:"")+"/reopen/";const ok=await mutate(path,{confirm_reverse:true,reason:reverseReason,expected_confirmations:Object.fromEntries(items.map(i=>[String(i.id),i.confirmed_at]))},r.warehouse_id);if(ok&&mode==="project"&&history)setHistory(false)}
 async function printReceipt(r){setPrinting(r.id);setError("");try{await downloadReceiptReport(r)}catch(e){setError("Não foi possível gerar o relatório do recebimento.")}finally{setPrinting(null)}}
 function beginRemove(r,item){setRemoveTarget({r,item});setRemoveReason("");setError("")}
 async function confirmRemove(){if(!removeTarget)return;const {r,item}=removeTarget;const ok=await mutate("receipts/requisitions/"+r.id+"/items/"+item.id+"/remove/",{reason:removeReason});if(ok)setRemoveTarget(null)}
 async function printPending(){if(printing!==null||busy||!project)return;setPrinting("all");setError("");try{const params=new URLSearchParams();if(activeWarehouseFilter!=="all")params.set("warehouse_id",activeWarehouseFilter);const data=await farmRequest("projects/"+project+"/receipts/pending-report/?"+params.toString());if(!data.receipts?.length){setSuccess("Nenhum recebimento pendente de conferência.");onChanged?.();return}await downloadPendingReceiptsReport(data.scope,data.receipts)}catch(e){setError(typeof e.response?.data?.detail==="string"?e.response.data.detail:"Não foi possível gerar o relatório de pendências.")}finally{setPrinting(null)}}
 const pendingByWarehouse=receiptSummary?.by_warehouse;
 const pendingByProject=receiptSummary?.by_project;
 const countForWarehouse=id=>pendingByWarehouse?pendingByWarehouse[String(id)]??0:null;
 const pendingCount=warehouseFilter==="all"?(pendingByProject?pendingByProject[String(project)]??0:null):countForWarehouse(warehouseFilter);
 const activeWarehouseFilter=projectWarehouses.some(w=>String(w.id)===warehouseFilter)?warehouseFilter:"all";
 useEffect(()=>{if(!loading&&mode==="project"&&warehouseFilter!=="all"&&activeWarehouseFilter==="all")setWarehouseFilter("all")},[loading,mode,warehouseFilter,activeWarehouseFilter]);
 const historyScope=mode+":"+project+":"+history+":"+warehouseFilter;
 const selectedIds=historySelection.key===historyScope?historySelection.ids:[];
 const canSelectHistory=r=>mode==="project"&&history&&isPrintableHistoryReceipt(r,warehouseFilter);
 const shown=rows.filter(r=>(mode==="admin"||((selected===r.id||history===(r.status==="received"||r.status==="review"||r.status==="cancelled"))&&(warehouseFilter==="all"||String(r.warehouse_id)===warehouseFilter)))&&(!search||[r.document,r.warehouse,...r.items.map(i=>i.description)].join(" ").toLowerCase().includes(search.toLowerCase())));
 const historyDocuments=mode==="project"&&history?selectedHistoryReceipts(rows,historySelection,historyScope,warehouseFilter):[];
 const visibleHistory=shown.filter(canSelectHistory);
 const selectedVisible=visibleHistory.filter(r=>selectedIds.includes(r.id)).length;
 function toggleHistory(ids,checked){
  setHistorySelection(previous=>updateHistorySelection(previous,historyScope,ids,checked));
 }
 async function printHistory(){
  if(printing!==null||busy||!historyDocuments.length)return;
  setPrinting("history");setError("");
  try{
   const destinations=[...new Set(historyDocuments.map(r=>r.warehouse).filter(Boolean))];
   const scope=destinations.length===1?destinations[0]:"Almoxarifados dos documentos selecionados";
   await downloadCombinedReceiptsReport(scope,historyDocuments,true);
  }catch(e){setError("Não foi possível gerar o relatório dos recebimentos selecionados.")}
  finally{setPrinting(null)}
 }
 return <Stack className="farm-receipts" spacing={2} sx={{p:{xs:1.5,md:2.5},maxWidth:1200,mx:"auto","&& .MuiButton-root:not(.farm-receipt-confirm)":{minHeight:{xs:34,sm:26}}}}>
 <Stack direction={{xs:"column",sm:"row"}} alignItems={{xs:"stretch",sm:"center"}} justifyContent="space-between" spacing={1}><Box><Typography fontSize={{xs:19,sm:23}} fontWeight={750}>Recebimentos</Typography><Typography variant="body2" color="text.secondary">Conferência de notas fiscais, requisições e entrada física</Typography></Box><Stack direction="row" spacing={1}>{admin&&<Button variant="contained" startIcon={<AddIcon/>} disabled={busy} onClick={()=>setNewReq(true)}>Nova requisição</Button>}<Button variant="outlined" color="success" disabled={busy||loading} onClick={()=>{onChanged?.();load(mode==="admin"?doc:"")}}>Atualizar</Button></Stack></Stack>
 {admin&&<Stack direction="row" spacing={1}><Button disabled={busy||!project} variant={mode==="project"?"contained":"outlined"} onClick={()=>{setMode("project");setSuccess("")}}>Meu projeto</Button><Button disabled={busy} variant={mode==="admin"?"contained":"outlined"} onClick={()=>{setMode("admin");setSuccess("")}}>Administração</Button></Stack>}
 {mode==="admin"&&admin&&<Paper sx={{p:2,border:"1px solid #dce4ed"}}><Stack spacing={1.5}><Typography fontWeight={700}>Importar evento fiscal manualmente</Typography><Stack direction={{xs:"column",sm:"row"}} spacing={1}><TextField size="small" label="Número da NF" value={doc} onChange={e=>setDoc(e.target.value)} disabled={busy}/><Button variant="outlined" disabled={!doc.trim()||busy||loading} onClick={()=>load(doc)}>Buscar evento</Button></Stack>{events.map(e=><Stack key={e.id} direction="row" alignItems="center" justifyContent="space-between"><Typography variant="body2">NF {e.document} · Origem {e.origin} · Evento #{e.id}</Typography><Button disabled={busy} onClick={()=>mutate("receipts/admin/",{event_id:e.id})}>Importar pendência</Button></Stack>)}</Stack></Paper>}
 {error&&!selected&&<Alert severity="error">{error}</Alert>}{success&&!selected&&<Alert severity="success">{success}</Alert>}
 {mode==="project"&&<Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap><Stack direction="row" spacing={1}><Button disabled={busy} variant={!history?"contained":"outlined"} onClick={()=>{setHistory(false);setSelected(null)}}>Pendentes{pendingCount!==null?" ("+pendingCount+")":""}</Button><Button disabled={busy} variant={history?"contained":"outlined"} onClick={()=>{setHistory(true);setSelected(null)}}>Histórico</Button></Stack><Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">{(pendingCount>0||(pendingCount===null&&rows.some(r=>["pending","partial"].includes(r.status))))&&<Button variant="outlined" color="success" startIcon={<PrintIcon/>} title="Imprimir todas as pendências do destino selecionado" disabled={busy||loading||printing!==null} onClick={printPending}>{printing==="all"?"Gerando…":"Imprimir pendências"}</Button>}{history&&<Button variant="outlined" color="primary" startIcon={<PrintIcon/>} disabled={busy||loading||printing!==null||!historyDocuments.length} onClick={printHistory}>{printing==="history"?"Gerando…":"Imprimir selecionados ("+historyDocuments.length+")"}</Button>}</Stack></Stack>}
 <Stack direction={{xs:"column",sm:"row"}} spacing={1} alignItems={{sm:"center"}}>
 {mode==="project"&&projectWarehouses.length>1&&<TextField select size="small" label="Almoxarifado" value={activeWarehouseFilter} disabled={busy||loading} onChange={e=>{setWarehouseFilter(e.target.value);setSelected(null)}} sx={{minWidth:0,width:{xs:"100%",sm:300},"& .MuiSelect-select":{display:"flex",alignItems:"center",gap:.75}}}>
 <MenuItem value="all">Todos os almoxarifados</MenuItem>{projectWarehouses.map(w=>{const count=countForWarehouse(w.id);return <MenuItem key={w.id} value={String(w.id)} sx={{display:"flex",alignItems:"center",gap:.75,whiteSpace:"normal"}}><Box component="span" sx={{flex:1,minWidth:0,overflowWrap:"anywhere"}}>{w.name}</Box>{count>0&&<Box component="span" title={count+" recebimentos pendentes"} sx={{display:"inline-flex",alignItems:"center",gap:.35,color:"#a8640b",fontWeight:750,flexShrink:0,fontSize:12}}><ReceiptIcon sx={{fontSize:16}}/>{count}</Box>}</MenuItem>})}
 </TextField>}
 <TextField size="small" label="Buscar NF, requisição, produto ou almoxarifado" value={search} onChange={e=>setSearch(e.target.value)} sx={{flex:1,minWidth:0,width:{xs:"100%",sm:"auto"}}}/>
 </Stack>
 {mode==="project"&&history&&!loading&&(visibleHistory.length>0||historyDocuments.length>0)&&<Paper variant="outlined" sx={{px:1.25,py:.5,borderColor:"#dce4ed"}}><Stack direction="row" alignItems="center" justifyContent="space-between" useFlexGap flexWrap="wrap"><FormControlLabel sx={{m:0,"& .MuiFormControlLabel-label":{fontSize:12}}} control={<Checkbox size="small" checked={visibleHistory.length>0&&selectedVisible===visibleHistory.length} indeterminate={selectedVisible>0&&selectedVisible<visibleHistory.length} disabled={busy||printing!==null||!visibleHistory.length} onChange={e=>toggleHistory(visibleHistory.map(r=>r.id),e.target.checked)}/>} label="Selecionar visíveis"/><Stack direction="row" spacing={1} alignItems="center"><Typography variant="caption" color="text.secondary">{historyDocuments.length} selecionado(s)</Typography>{historyDocuments.length>0&&<Button variant="outlined" disabled={busy||printing!==null} onClick={()=>setHistorySelection({key:historyScope,ids:[]})}>Limpar seleção</Button>}</Stack></Stack></Paper>}
 {loading?<Box sx={{p:4,textAlign:"center"}}><CircularProgress size={28}/></Box>:!shown.length?<Alert severity="info">Nenhum recebimento encontrado.</Alert>:shown.map(r=>{const confirmed=r.items.filter(i=>i.confirmed).length,total=r.items.length,pct=total?confirmed/total*100:0,complete=total>0&&confirmed===total,progressColor=complete?(r.status==="review"?"#b7791f":"#267343"):confirmed?"#245783":"#9caabd";return <Paper key={r.id} sx={{p:{xs:1.25,sm:2},minWidth:0,border:"1px solid",borderColor:canSelectHistory(r)&&selectedIds.includes(r.id)?"#6a98c4":"#dce4ed",boxShadow:"0 2px 5px rgba(24,44,66,0.08)"}}><Stack spacing={{xs:1,sm:1.5}}>
 <Box sx={{position:selected===r.id?"sticky":"static",top:0,zIndex:5,bgcolor:"background.paper",pt:.75,pb:1,boxShadow:selected===r.id?"0 3px 5px rgba(24,44,66,.08)":"none",borderBottom:selected===r.id?"1px solid #dce4ed":"none"}}>
 <Stack direction="row" alignItems="center" spacing={1} useFlexGap sx={{flexWrap:{xs:"wrap",sm:"nowrap"}}}>{canSelectHistory(r)&&<Checkbox size="small" checked={selectedIds.includes(r.id)} disabled={busy||printing!==null} onChange={e=>toggleHistory([r.id],e.target.checked)} inputProps={{"aria-label":"Selecionar "+r.document+" para impressão"}} sx={{p:.5,flexShrink:0}}/>}<Box flex={1} sx={{minWidth:0,flexBasis:{xs:canSelectHistory(r)?"calc(100% - 40px)":"100%",sm:"auto"}}}><Typography fontWeight={750} sx={{fontSize:{xs:14,sm:16}}}>{r.source_type==="requisition"?r.document:("NF "+r.document+" · Série "+r.series)}</Typography><Typography variant="body2" color="text.secondary" sx={{fontSize:{xs:12,sm:14},overflowWrap:"anywhere"}}>{r.warehouse||"Destino não identificado"} · {r.source_type==="requisition"?"Requisição de ":"Fiscal "+r.destination+" · Evento de "}{fiscalDate(r.date)} · {r.items.length} item(ns){r.request_note&&" · "+r.request_note}</Typography></Box>{r.source_type==="requisition"&&<Chip size="small" label="Requisição" sx={{bgcolor:"#ede8fa",color:"#614995",fontWeight:700,fontSize:11}}/>}<Chip size="small" sx={{fontSize:11,height:22}} color={r.status==="received"?"success":r.status==="cancelled"?"error":["pending","partial","review","unassigned"].includes(r.status)?"warning":"default"} label={labels[r.status]||r.status}/><Button variant="outlined" startIcon={<PrintIcon/>} title="Gerar relatório PDF da conferência" aria-label={"Relatório "+r.document} disabled={!total||printing!==null||busy||r.status==="cancelled"} onClick={()=>printReceipt(r)}>{printing===r.id?"Gerando...":"Relatório"}</Button><Button variant="outlined" color={selected===r.id?"error":"success"} disabled={busy} onClick={()=>{setError("");setSuccess("");setSelected(selected===r.id?null:r.id);setTarget(r.warehouse_id||"");setReason("");setPermanent(false)}}>{selected===r.id?"Fechar":"Detalhes"}</Button></Stack>
 <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{mt:.75,mb:.4}}><Typography variant="caption" fontWeight={700} sx={{color:progressColor}}>{confirmed} de {total} conferidos</Typography><Typography variant="caption" fontWeight={700} sx={{color:progressColor}}>{Math.round(pct)}%</Typography></Stack>
 <LinearProgress variant="determinate" value={pct} aria-label={confirmed+" de "+total+" itens conferidos"} sx={{height:6,borderRadius:4,bgcolor:"#e5ebf1","& .MuiLinearProgress-bar":{borderRadius:4,bgcolor:progressColor}}}/>
 {selected===r.id&&error&&<Alert severity="error" sx={{mt:.75,py:0}} onClose={()=>setError("")}>{error}</Alert>}
 </Box>
 {selected===r.id&&<>{r.status==="cancelled"?<><Alert severity="error">Recebimento cancelado. Nenhuma conferência pode ser realizada.{r.cancellation_reason&&" Motivo: "+r.cancellation_reason}</Alert><Stack spacing={.5}>{r.items.map(i=><Typography key={i.id} variant="body2">{i.description} · {fmt(i.requested_quantity??i.fiscal_quantity)} {unit(i.fiscal_unit||i.unit)}</Typography>)}</Stack></>:mode==="admin"?<><Stack spacing={.5}>{orderedReceiptItems(r.items).map(i=><Stack key={i.id} direction={{xs:"column",sm:"row"}} alignItems={{sm:"center"}} justifyContent="space-between" spacing={1}><Box><Typography variant="body2">{i.description} · {fmt(i.expected_quantity??i.requested_quantity??i.fiscal_quantity)} {unit(i.unit)} · {receiptItemStatus(i)}{i.confirmed?": "+fmt(i.received_quantity)+" "+unit(i.received_unit||i.unit):""}</Typography>{i.confirmed&&<Typography variant="caption" color="text.secondary">Defensivo vinculado: {i.product||"—"}{i.movement_date&&" · Data efetiva: "+displayReceiptDate(i.movement_date)}</Typography>}</Box>{r.source_type==="requisition"&&!i.confirmed&&admin&&<Button color="error" variant="outlined" startIcon={<DeleteOutlineIcon/>} disabled={busy} onClick={()=>beginRemove(r,i)}>Remover produto</Button>}{i.confirmed&&admin&&<Button color="warning" variant="outlined" startIcon={<UndoIcon/>} disabled={busy} onClick={()=>beginUndo(r,i)}>Desfazer conferência</Button>}</Stack>)}</Stack>
 {r.items.some(i=>i.confirmed)&&<Button color="error" variant="outlined" disabled={busy} onClick={()=>{beginUndo(r)}}>Estornar conferência e reabrir</Button>}
 {["pending","unassigned"].includes(r.status)&&<><TextField select size="small" label="Almoxarifado de destino" value={target} disabled={busy} onChange={e=>setTarget(e.target.value)}>{warehouses.map(w=><MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}</TextField><TextField size="small" label="Motivo da alteração" value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}/>{r.source_type!=="requisition"&&<FormControlLabel control={<Checkbox checked={permanent} disabled={busy} onChange={e=>setPermanent(e.target.checked)}/>} label={"Salvar vínculo fiscal "+r.destination+" para futuras NFs"}/> }<Button variant="outlined" disabled={busy||!target||!reason.trim()} onClick={()=>mutate("receipts/"+r.id+"/redirect/",{warehouse_id:target,reason,permanent})}>Confirmar destino</Button></>}</>:orderedReceiptItems(r.items).map(i=><Item key={i.id+":"+i.unit+":"+i.expected_quantity+":"+i.product_id+":"+(i.confirmed_at||"pending")} item={i} receipt={r} index={r.items.findIndex(original=>original.id===i.id)} total={r.items.length} products={products} catalogStatus={catalogStatus==="idle"&&canConfirm?"loading":catalogStatus} onRetry={()=>setCatalogRetry(v=>v+1)} busy={busy} canConfirm={canConfirm} onUndo={admin?beginUndo:null} onRemove={admin?beginRemove:null} onConfirm={(receipt,item,product,qty,note,date)=>mutate("projects/"+project+"/receipts/"+receipt.id+"/confirm/",{warehouse_id:receipt.warehouse_id,item_id:item.id,product_id:product,quantity:qty,note,movement_date:date,confirm_physical:true},receipt.warehouse_id)}/>)}</>}
 </Stack></Paper>})}
 {newReq&&<RequisitionDialog onClose={()=>setNewReq(false)} onCreated={()=>{setNewReq(false);onChanged?.();if(mode==="admin")load("");else{setMode("admin");setHistory(false)}}}/>}
 <Dialog open={!!removeTarget} onClose={()=>{if(!busy)setRemoveTarget(null)}} fullWidth maxWidth="sm"><DialogTitle>Remover produto da requisição</DialogTitle><DialogContent><Stack spacing={2}><Alert severity="warning">O item ainda não conferido será retirado da pendência, sem movimentar o estoque. O histórico da remoção será preservado. Se for o último item, a requisição será cancelada.</Alert><Typography fontWeight={700}>{removeTarget?.item.description}</Typography><TextField size="small" required label="Motivo (ex.: substituição por nota fiscal)" value={removeReason} onChange={e=>setRemoveReason(e.target.value)} inputProps={{maxLength:1000}} disabled={busy}/>{error&&<Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions><Button disabled={busy} onClick={()=>setRemoveTarget(null)}>Cancelar</Button><Button color="error" variant="contained" disabled={busy||!removeReason.trim()} onClick={confirmRemove}>Remover produto</Button></DialogActions></Dialog>
 <Dialog className="farm-mobile-dialog" open={!!reverseTarget} onClose={()=>{if(!busy)setReverseTarget(null)}} fullWidth maxWidth="sm"><DialogTitle>{reverseItem?"Desfazer conferência do produto":"Estornar conferência do recebimento"} {reverseTarget?.document}</DialogTitle><DialogContent><Stack spacing={2}><Alert severity="warning">{reverseItem?"Somente este produto será reaberto e sua entrada, se houver, estornada. Os demais itens continuam conferidos.":"Os itens confirmados serão estornados do estoque e o recebimento voltará para pendentes."} O histórico de auditoria será preservado.</Alert>{reverseItem&&<Typography variant="body2" fontWeight={700}>{reverseItem.description} · {reverseItem.product||"—"} · {fmt(reverseItem.received_quantity)} {unit(reverseItem.received_unit||reverseItem.unit)}</Typography>}<TextField autoFocus multiline minRows={2} label="Motivo do estorno" value={reverseReason} onChange={e=>setReverseReason(e.target.value)} inputProps={{maxLength:1000}} disabled={busy}/>{error&&<Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions><Button disabled={busy} onClick={()=>setReverseTarget(null)}>Cancelar</Button><Button color="error" variant="contained" disabled={busy||!reverseReason.trim()} onClick={confirmUndo}>{reverseItem?"Desfazer item":"Estornar e reabrir"}</Button></DialogActions></Dialog>
 </Stack>
}
