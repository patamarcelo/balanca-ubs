import {useCallback,useEffect,useRef,useState} from "react";
import {Alert,Box,Button as MuiButton,Checkbox,Chip,CircularProgress,LinearProgress,FormControlLabel,MenuItem,Paper,Stack,TextField,Typography,Autocomplete,Dialog,DialogTitle,DialogContent,DialogActions} from "@mui/material";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import CheckIcon from "@mui/icons-material/Check";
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
const labels={unassigned:"Sem destino",pending:"Pendente",partial:"Parcial",review:"Divergência",received:"Recebida"};
const msg=e=>{const d=e.response?.data;return typeof d?.detail==="string"?d.detail:Array.isArray(d)?d.join(" "):"Não foi possível concluir a operação."};
const unit=u=>({l:"L",kg:"Kg",un:"Un"}[u]||u||"");
const unitOneToOne=(a,b)=>(a==="l"&&b==="kg")||(a==="kg"&&b==="l");
const inputQty=n=>n==null?"":String(Number(n));
const fiscalDate=d=>d?new Date(d).toLocaleDateString("pt-BR"):"—";
const fmt=n=>n==null?"—":Number(n).toLocaleString("pt-BR",{maximumFractionDigits:6});
function Item({item,receipt,index,total,products,catalogStatus,onRetry,canConfirm,manualReady,busy,onConfirm,onRevise}){
 const [product,setProduct]=useState(item.product_id||null),[qty,setQty]=useState(inputQty(item.expected_quantity)),[note,setNote]=useState(""),[checked,setChecked]=useState(false);
 const chosen=products.find(p=>p.id===product)||null;
 const stockUnit=item.confirmed?(item.received_unit||item.unit):(chosen?.unit||item.unit);
 const oneToOne=unitOneToOne(item.unit,stockUnit);
 const incompatible=!item.confirmed&&!!chosen&&chosen.unit!==item.unit&&!oneToOne;
 const referenceReady=catalogStatus==="ready";
 const awaitingReference=canConfirm&&catalogStatus==="loading";
 const actual=item.confirmed?item.received_quantity:qty;
 const difference=!incompatible&&item.expected_quantity!=null&&actual!=null&&actual!==""&&Number.isFinite(Number(actual))?Math.round((Number(actual)-Number(item.expected_quantity))*1e6)/1e6:null;
 const n=Number(qty),expected=Number(item.expected_quantity);
 const quantityValid=qty.trim()!==""&&/^(?:\d+(?:\.\d{1,6})?|\.\d{1,6})$/.test(qty)&&Number.isFinite(n)&&n>=0&&n<=expected;
 const valid=referenceReady&&item.expected_quantity!=null&&chosen&&!incompatible&&quantityValid&&(n===expected||note.trim())&&checked&&manualReady;
 return <Box className="farm-receipt-item" sx={{border:"1px solid #dce4ed",borderRadius:1,p:{xs:1.25,sm:2},minWidth:0}}>
 <Stack spacing={{xs:1,sm:1.5}}>
 <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}><Typography fontWeight={700} sx={{fontSize:{xs:14,sm:16},minWidth:0,overflowWrap:"anywhere",lineHeight:1.35}}>{item.description}</Typography><Typography variant="caption" fontWeight={700} sx={{color:item.confirmed?"#267343":"#52677e",whiteSpace:"nowrap",bgcolor:item.confirmed?"#e6f4ea":"#edf2f7",fontSize:11,px:.75,py:.3,borderRadius:1}}>{item.confirmed?"✓ Conferido · ":""}Item {index+1} / {total}</Typography></Stack>
 <Typography variant="caption" color="text.secondary">Código Protheus {item.code} · Quantidade fiscal {fmt(item.fiscal_quantity)}</Typography>
 <Box sx={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:{xs:.7,sm:1.5},bgcolor:"#f1f5f9",p:{xs:1,sm:1.5},borderRadius:1}}>
 <Box><Typography variant="caption" color="text.secondary">Qt. Enviada</Typography><Typography fontWeight={750} sx={{fontSize:{xs:15,sm:20},lineHeight:1.3,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere"}}>{fmt(item.expected_quantity)} {unit(item.unit)}</Typography></Box>
 <Box><Typography variant="caption" color="text.secondary">{item.confirmed?"Recebida":"A conferir"}</Typography><Typography fontWeight={750} sx={{fontSize:{xs:15,sm:20},lineHeight:1.3,fontVariantNumeric:"tabular-nums",overflowWrap:"anywhere"}}>{actual===""?"—":fmt(actual)} {unit(stockUnit)}</Typography></Box>
 <Box sx={{borderLeft:"1px solid #dce4ed",pl:{xs:1,sm:1.5}}}><Typography variant="caption" color="text.secondary">Diferença</Typography>{difference===0?<Stack direction="row" alignItems="center" spacing={.6} sx={{color:"#267343"}}><DoneAllIcon sx={{fontSize:{xs:16,sm:20},flexShrink:0}}/><Typography variant="caption" fontWeight={700} sx={{fontSize:11,lineHeight:1.2}}>Igual</Typography></Stack>:<Typography fontWeight={750} sx={{fontSize:{xs:15,sm:20},lineHeight:1.3,fontVariantNumeric:"tabular-nums",color:difference<0?"#b32626":difference>0?"#245783":"text.secondary",overflowWrap:"anywhere"}}>{difference==null?"—":(difference>0?"+":"")+fmt(difference)+" "+unit(stockUnit)}</Typography>}</Box>
 </Box>
 {oneToOne&&<Typography variant="caption" color="text.secondary">NF em {unit(item.unit)} · Estoque em {unit(stockUnit)} · Regra 1:1 (mesma quantidade numérica).</Typography>}
 {item.confirmed?<Alert severity={Number(item.received_quantity)===expected?"success":"warning"}>Conferido: {fmt(item.received_quantity)} {unit(stockUnit)} {item.note&&" — "+item.note}</Alert>:<>
 {item.expected_quantity==null&&<Alert severity="warning">Unidade ou quantidade física pendente de validação fiscal.</Alert>}
 <Autocomplete options={products} value={chosen} loading={awaitingReference} loadingText="Buscando referência..." noOptionsText="Nenhum defensivo encontrado" getOptionLabel={p=>p.name+" ("+unit(p.unit)+")"} isOptionEqualToValue={(a,b)=>a.id===b.id} onChange={(_,v)=>{setProduct(v?.id??null);setChecked(false)}} disabled={!canConfirm||busy||!referenceReady} renderInput={params=><TextField {...params} size="small" label="Defensivo correspondente" placeholder={awaitingReference?"Buscando referência...":!chosen&&referenceReady?"Selecione manualmente":""} InputLabelProps={{...params.InputLabelProps,shrink:true}} InputProps={{...params.InputProps,endAdornment:<>{awaitingReference&&<CircularProgress color="inherit" size={18}/>} {params.InputProps.endAdornment}</>}}/>}/>
 {awaitingReference&&<Typography variant="caption" color="text.secondary" role="status">Buscando referência no cadastro de defensivos...</Typography>}
 {incompatible&&<Alert severity="warning">A NF está registrada em {unit(item.unit)||"unidade não validada"}, mas {chosen.name} está cadastrado em {unit(chosen.unit)}. Selecione um defensivo compatível ou solicite revisão fiscal. Não é possível converter automaticamente.</Alert>}
 {canConfirm&&onRevise&&chosen&&(incompatible||item.expected_quantity==null)&&<Button color="warning" variant="outlined" disabled={busy} onClick={()=>onRevise(receipt,item,chosen)}>Revisar unidade e quantidade física</Button>}
 {canConfirm&&referenceReady&&!chosen&&<Alert severity="warning">Nenhuma referência automática selecionada. Selecione o defensivo manualmente.</Alert>}
 {canConfirm&&catalogStatus==="error"&&<Alert severity="error" action={<Button color="inherit" size="small" onClick={onRetry}>Tentar novamente</Button>}>Não foi possível consultar o cadastro de defensivos.</Alert>}
 {!canConfirm&&item.product&&<Typography variant="body2">Defensivo sugerido: {item.product}</Typography>}
 <Stack direction={{xs:"column",sm:"row"}} spacing={1} alignItems={{xs:"stretch",sm:"center"}}><TextField size="small" type="number" label={"Quantidade recebida ("+unit(stockUnit)+")"} value={qty} disabled={!canConfirm||busy} onChange={e=>{setQty(e.target.value);setChecked(false)}} inputProps={{min:0,step:"0.000001"}}/><Box sx={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:.75}}><Button sx={{minHeight:32,alignSelf:"stretch",whiteSpace:"nowrap"}} variant="outlined" color="success" startIcon={<CheckIcon/>} disabled={!canConfirm||busy||item.expected_quantity==null} onClick={()=>{setQty(inputQty(item.expected_quantity));setChecked(false)}}>Integral</Button><Button sx={{minHeight:32,alignSelf:"stretch",whiteSpace:"nowrap"}} variant="outlined" color="error" startIcon={<CloseIcon/>} disabled={!canConfirm||busy} onClick={()=>{setQty("0");setChecked(false)}}>Não recebido</Button></Box></Stack>
 <TextField size="small" label="Observação / motivo da divergência" value={note} disabled={!canConfirm||busy} onChange={e=>setNote(e.target.value)} inputProps={{maxLength:1000}}/>
 <FormControlLabel sx={{m:0,alignItems:"center","& .MuiFormControlLabel-label":{fontSize:12,lineHeight:1.4},"& .MuiCheckbox-root":{p:1},"& .MuiSvgIcon-root":{fontSize:20}}} control={<Checkbox checked={checked} disabled={!canConfirm||busy} onChange={e=>setChecked(e.target.checked)}/>} label="Conferi fisicamente o produto e a quantidade"/>
 {canConfirm&&chosen&&!incompatible&&item.expected_quantity!=null&&qty!==""&&!quantityValid&&<Typography variant="caption" color="error">Informe uma quantidade entre 0 e {fmt(expected)} {unit(stockUnit)}, com até 6 casas decimais.</Typography>}
 {canConfirm&&!manualReady&&<Typography variant="caption" color="warning.main">Confirme o recebimento em estoque manual no cabeçalho da NF.</Typography>}
 {canConfirm&&quantityValid&&n!==expected&&!note.trim()&&<Typography variant="caption" color="warning.main">Informe o motivo da divergência para confirmar.</Typography>}
 <Button className="farm-receipt-confirm" sx={{minHeight:40,py:.75,fontSize:12}} variant="contained" disabled={!valid||!canConfirm||busy} onClick={()=>onConfirm(receipt,item,product,qty,note)}>Confirmar entrada de {fmt(qty)} {unit(stockUnit)}</Button>
 </>}
 </Stack></Box>
}
export default function ReceiptsPanel({project,admin,onChanged,receiptSummary}){
 const [mode,setMode]=useState(project?"project":"admin"),[rows,setRows]=useState([]),[products,setProducts]=useState([]),[warehouses,setWarehouses]=useState([]),[events,setEvents]=useState([]),[doc,setDoc]=useState(""),[search,setSearch]=useState(""),[history,setHistory]=useState(false),[canConfirm,setCanConfirm]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[success,setSuccess]=useState(""),[selected,setSelected]=useState(null),[target,setTarget]=useState(""),[reason,setReason]=useState("");
 const [permanent,setPermanent]=useState(false),[reverseTarget,setReverseTarget]=useState(null),[reverseReason,setReverseReason]=useState("");
 const [catalogStatus,setCatalogStatus]=useState("idle"),[catalogRetry,setCatalogRetry]=useState(0);
 const [warehouseFilter,setWarehouseFilter]=useState("all"),[projectWarehouses,setProjectWarehouses]=useState([]);
 const [manualAck,setManualAck]=useState(false),[revision,setRevision]=useState(null),[revisionQty,setRevisionQty]=useState(""),[revisionReason,setRevisionReason]=useState(""),[revisionChecked,setRevisionChecked]=useState(false);
 const generation=useRef(0),mutationLock=useRef(false);
 const load=useCallback(async(document="")=>{
  const g=++generation.current;setLoading(true);setError("");setRows([]);setEvents([]);setProducts([]);setCatalogStatus("idle");setSelected(null);
  try{
   if(mode==="admin"&&admin){
    const d=await farmRequest("receipts/admin/?document="+encodeURIComponent(document));
    if(g!==generation.current)return;setRows(d.receipts||[]);setWarehouses(d.warehouses||[]);setEvents(d.events||[]);
   }else if(project){
    const params=new URLSearchParams({view:history?"history":"pending"});
    if(warehouseFilter!=="all")params.set("warehouse_id",warehouseFilter);
    const d=await farmRequest("projects/"+project+"/receipts/?"+params.toString());
    if(g!==generation.current)return;
    const receipts=d.receipts||[];
    setRows(receipts);setCanConfirm(d.can_confirm===true);
    setProjectWarehouses(Array.isArray(d.warehouses)?d.warehouses:[...new Map(receipts.filter(r=>r.warehouse_id).map(r=>[String(r.warehouse_id),{id:r.warehouse_id,name:r.warehouse||"Almoxarifado"}])).values()]);

   }
  }catch(e){if(g===generation.current)setError(msg(e))}finally{if(g===generation.current)setLoading(false)}
 },[mode,project,admin,history,warehouseFilter]);
 useEffect(()=>{load();return()=>{generation.current++}},[load]);
 const receipt=rows.find(r=>r.id===selected);
 useEffect(()=>{setManualAck(false)},[selected,receipt?.warehouse_id]);
 useEffect(()=>{
  let live=true;setProducts([]);
  if(mode==="project"&&project&&receipt?.warehouse_id&&canConfirm){
   setCatalogStatus("loading");
   farmRequest("projects/"+project+"/warehouses/"+receipt.warehouse_id+"/stock/catalog/").then(d=>{if(live){setProducts(d.products||[]);setCatalogStatus("ready")}}).catch(()=>{if(live)setCatalogStatus("error")});
  }else setCatalogStatus("idle");
  return()=>{live=false};
 },[mode,project,receipt?.warehouse_id,canConfirm,catalogRetry]);
 async function mutate(path,data,warehouse){
  if(mutationLock.current)return false;mutationLock.current=true;setBusy(true);setError("");setSuccess("");
  try{const result=await farmRequest(path,"POST",data);if(warehouse)staleWarehouseStock(warehouse);setSuccess("Operação registrada.");setReverseTarget(null);onChanged?.();if(mode==="project"&&result?.id){setRows(old=>old.map(r=>r.id===result.id?result:r));}else await load(mode==="admin"?doc:"");return true}
  catch(e){setError(msg(e));return false}finally{mutationLock.current=false;setBusy(false)}
 }
 const pendingByWarehouse=receiptSummary?.by_warehouse;
 const pendingByProject=receiptSummary?.by_project;
 const countForWarehouse=id=>pendingByWarehouse?pendingByWarehouse[String(id)]??0:null;
 const pendingCount=warehouseFilter==="all"?(pendingByProject?pendingByProject[String(project)]??0:null):countForWarehouse(warehouseFilter);
 const activeWarehouseFilter=projectWarehouses.some(w=>String(w.id)===warehouseFilter)?warehouseFilter:"all";
 useEffect(()=>{if(!loading&&mode==="project"&&warehouseFilter!=="all"&&activeWarehouseFilter==="all")setWarehouseFilter("all")},[loading,mode,warehouseFilter,activeWarehouseFilter]);
 const shown=rows.filter(r=>(mode==="admin"||((selected===r.id||history===(r.status==="received"||r.status==="review"))&&(warehouseFilter==="all"||String(r.warehouse_id)===warehouseFilter)))&&(!search||[r.document,r.warehouse,...r.items.map(i=>i.description)].join(" ").toLowerCase().includes(search.toLowerCase())));
 return <Stack className="farm-receipts" spacing={2} sx={{p:{xs:1.5,md:2.5},maxWidth:1200,mx:"auto","&& .MuiButton-root:not(.farm-receipt-confirm)":{minHeight:{xs:34,sm:26}}}}>
 <Stack direction="row" alignItems="center" justifyContent="space-between"><Box><Typography fontSize={{xs:19,sm:23}} fontWeight={750}>Recebimentos</Typography><Typography variant="body2" color="text.secondary">Conferência de notas fiscais e entrada física</Typography></Box><Button variant="outlined" color="success" disabled={busy||loading} onClick={()=>{onChanged?.();load(mode==="admin"?doc:"")}}>Atualizar</Button></Stack>
 {admin&&<Stack direction="row" spacing={1}><Button disabled={busy||!project} variant={mode==="project"?"contained":"outlined"} onClick={()=>{setMode("project");setSuccess("")}}>Meu projeto</Button><Button disabled={busy} variant={mode==="admin"?"contained":"outlined"} onClick={()=>{setMode("admin");setSuccess("")}}>Administração fiscal</Button></Stack>}
 {mode==="admin"&&admin&&<Paper sx={{p:2,border:"1px solid #dce4ed"}}><Stack spacing={1.5}><Typography fontWeight={700}>Importar evento fiscal manualmente</Typography><Stack direction={{xs:"column",sm:"row"}} spacing={1}><TextField size="small" label="Número da NF" value={doc} onChange={e=>setDoc(e.target.value)} disabled={busy}/><Button variant="outlined" disabled={!doc.trim()||busy||loading} onClick={()=>load(doc)}>Buscar evento</Button></Stack>{events.map(e=><Stack key={e.id} direction="row" alignItems="center" justifyContent="space-between"><Typography variant="body2">NF {e.document} · Origem {e.origin} · Evento #{e.id}</Typography><Button disabled={busy} onClick={()=>mutate("receipts/admin/",{event_id:e.id})}>Importar pendência</Button></Stack>)}</Stack></Paper>}
 {error&&!selected&&<Alert severity="error">{error}</Alert>}{success&&!selected&&<Alert severity="success">{success}</Alert>}
 {mode==="project"&&<Stack direction="row" spacing={1} alignItems="center"><Button disabled={busy} variant={!history?"contained":"outlined"} onClick={()=>{setHistory(false);setSelected(null)}}>Pendentes{pendingCount!==null?" ("+pendingCount+")":""}</Button><Button disabled={busy} variant={history?"contained":"outlined"} onClick={()=>{setHistory(true);setSelected(null)}}>Histórico</Button></Stack>}
 <Stack direction={{xs:"column",sm:"row"}} spacing={1} alignItems={{sm:"center"}}>
 {mode==="project"&&projectWarehouses.length>1&&<TextField select size="small" label="Almoxarifado" value={activeWarehouseFilter} disabled={busy||loading} onChange={e=>{setWarehouseFilter(e.target.value);setSelected(null)}} sx={{minWidth:0,width:{xs:"100%",sm:300},"& .MuiSelect-select":{display:"flex",alignItems:"center",gap:.75}}}>
 <MenuItem value="all">Todos os almoxarifados</MenuItem>{projectWarehouses.map(w=>{const count=countForWarehouse(w.id);return <MenuItem key={w.id} value={String(w.id)} sx={{display:"flex",alignItems:"center",gap:.75,whiteSpace:"normal"}}><Box component="span" sx={{flex:1,minWidth:0,overflowWrap:"anywhere"}}>{w.name}</Box>{count>0&&<Box component="span" title={count+" recebimentos pendentes"} sx={{display:"inline-flex",alignItems:"center",gap:.35,color:"#a8640b",fontWeight:750,flexShrink:0,fontSize:12}}><ReceiptIcon sx={{fontSize:16}}/>{count}</Box>}</MenuItem>})}
 </TextField>}
 <TextField size="small" label="Buscar NF, produto ou almoxarifado" value={search} onChange={e=>setSearch(e.target.value)} sx={{flex:1,minWidth:0,width:{xs:"100%",sm:"auto"}}}/>
 </Stack>
 {loading?<Box sx={{p:4,textAlign:"center"}}><CircularProgress size={28}/></Box>:!shown.length?<Alert severity="info">Nenhum recebimento encontrado.</Alert>:shown.map(r=>{const confirmed=r.items.filter(i=>i.confirmed).length,total=r.items.length,pct=total?confirmed/total*100:0,complete=total>0&&confirmed===total,progressColor=complete?(r.status==="review"?"#b7791f":"#267343"):confirmed?"#245783":"#9caabd";return <Paper key={r.id} sx={{p:{xs:1.25,sm:2},minWidth:0,border:"1px solid #dce4ed",boxShadow:"0 2px 5px rgba(24,44,66,0.08)"}}><Stack spacing={{xs:1,sm:1.5}}>
 <Box sx={{position:selected===r.id?"sticky":"static",top:0,zIndex:5,bgcolor:"background.paper",pt:.75,pb:1,boxShadow:selected===r.id?"0 3px 5px rgba(24,44,66,.08)":"none",borderBottom:selected===r.id?"1px solid #dce4ed":"none"}}>
 <Stack direction="row" alignItems="center" spacing={1} useFlexGap sx={{flexWrap:{xs:"wrap",sm:"nowrap"}}}><Box flex={1} sx={{minWidth:0,flexBasis:{xs:"100%",sm:"auto"}}}><Typography fontWeight={750} sx={{fontSize:{xs:14,sm:16}}}>NF {r.document} · Série {r.series}</Typography><Typography variant="body2" color="text.secondary" sx={{fontSize:{xs:12,sm:14},overflowWrap:"anywhere"}}>{r.warehouse||"Destino não identificado"} · Fiscal {r.destination} · Evento de {fiscalDate(r.date)} · {r.items.length} item(ns)</Typography></Box><Chip size="small" sx={{fontSize:11,height:22}} color={r.status==="received"?"success":["pending","partial","review","unassigned"].includes(r.status)?"warning":"default"} label={labels[r.status]||r.status}/><Button variant="outlined" color={selected===r.id?"error":"success"} disabled={busy} onClick={()=>{setError("");setSuccess("");setManualAck(false);setSelected(selected===r.id?null:r.id);setTarget(r.warehouse_id||"");setReason("");setPermanent(false)}}>{selected===r.id?"Fechar":"Detalhes"}</Button></Stack>
 <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{mt:.75,mb:.4}}><Typography variant="caption" fontWeight={700} sx={{color:progressColor}}>{confirmed} de {total} conferidos</Typography><Typography variant="caption" fontWeight={700} sx={{color:progressColor}}>{Math.round(pct)}%</Typography></Stack>
 <LinearProgress variant="determinate" value={pct} aria-label={confirmed+" de "+total+" itens conferidos"} sx={{height:6,borderRadius:4,bgcolor:"#e5ebf1","& .MuiLinearProgress-bar":{borderRadius:4,bgcolor:progressColor}}}/>
 {selected===r.id&&mode==="project"&&canConfirm&&r.stock_enabled===false&&!complete&&<Box sx={{mt:1,p:.75,borderRadius:1,bgcolor:"#fff6e5",color:"#79510b"}}><Typography variant="caption" display="block" fontWeight={600}>Controle automático das APs inativo. O recebimento entra no estoque manual; não lance a mesma entrada novamente.</Typography><FormControlLabel sx={{m:0,"& .MuiFormControlLabel-label":{fontSize:12},"& .MuiCheckbox-root":{p:.5}}} control={<Checkbox size="small" checked={manualAck} onChange={e=>setManualAck(e.target.checked)} disabled={busy}/>} label="Confirmo recebimento em estoque manual"/></Box>}
 {selected===r.id&&error&&!revision&&<Alert severity="error" sx={{mt:.75,py:0}} onClose={()=>setError("")}>{error}</Alert>}
 </Box>
 {selected===r.id&&<>{mode==="admin"?<><Stack spacing={.5}>{r.items.map(i=><Typography key={i.id} variant="body2">{i.description} · {fmt(i.expected_quantity??i.fiscal_quantity)} {unit(i.unit)} · {i.confirmed?"Conferido: "+fmt(i.received_quantity)+" "+unit(i.received_unit||i.unit):"Pendente"}</Typography>)}</Stack>
 {r.items.some(i=>i.confirmed)&&<Button color="error" variant="outlined" disabled={busy} onClick={()=>{setReverseTarget(r);setReverseReason("")}}>Excluir conferência e reabrir NF</Button>}
 {["pending","unassigned"].includes(r.status)&&<><TextField select size="small" label="Almoxarifado de destino" value={target} disabled={busy} onChange={e=>setTarget(e.target.value)}>{warehouses.map(w=><MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}</TextField><TextField size="small" label="Motivo da alteração" value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}/><FormControlLabel control={<Checkbox checked={permanent} disabled={busy} onChange={e=>setPermanent(e.target.checked)}/>} label={"Salvar vínculo fiscal "+r.destination+" para futuras NFs"}/><Button variant="outlined" disabled={busy||!target||!reason.trim()} onClick={()=>mutate("receipts/"+r.id+"/redirect/",{warehouse_id:target,reason,permanent})}>Confirmar destino</Button></>}</>:r.items.map((i,index)=><Item key={i.id+":"+i.unit+":"+i.expected_quantity+":"+i.product_id} item={i} receipt={r} index={index} total={r.items.length} products={products} catalogStatus={catalogStatus==="idle"&&canConfirm?"loading":catalogStatus} onRetry={()=>setCatalogRetry(v=>v+1)} busy={busy} canConfirm={canConfirm} manualReady={r.stock_enabled!==false||manualAck} onRevise={admin?(receipt,item,product)=>{setError("");setRevision({receipt,item,product});setRevisionQty("");setRevisionReason("");setRevisionChecked(false)}:null} onConfirm={(receipt,item,product,qty,note)=>mutate("projects/"+project+"/receipts/"+receipt.id+"/confirm/",{warehouse_id:receipt.warehouse_id,item_id:item.id,product_id:product,quantity:qty,note,confirm_physical:true,confirm_manual_stock:manualAck},receipt.warehouse_id)}/>)}</>}
 </Stack></Paper>})}
 <Dialog className="farm-mobile-dialog" open={!!revision} onClose={()=>{if(!busy){setRevision(null);setError("")}}} fullWidth maxWidth="sm"><DialogTitle>Revisar referência fiscal</DialogTitle><DialogContent><Stack spacing={2}>
 {revision&&<><Alert severity="warning">Confirme a unidade e a quantidade física esperada na NF e na embalagem. Não converta L em kg sem uma referência comprovada. A quantidade fiscal original permanecerá no histórico.</Alert><Typography variant="body2">NF {revision.receipt.document} · {revision.item.description} · Fiscal: {fmt(revision.item.fiscal_quantity)} · Referência atual: {fmt(revision.item.expected_quantity)} {unit(revision.item.unit)}</Typography><Typography fontWeight={700}>{revision.product.name} ({unit(revision.product.unit)})</Typography><TextField size="small" type="number" label={"Quantidade física esperada ("+unit(revision.product.unit)+")"} value={revisionQty} onChange={e=>setRevisionQty(e.target.value)} inputProps={{min:0,step:"0.000001"}} disabled={busy}/><TextField size="small" multiline minRows={2} label="Justificativa / referência conferida" value={revisionReason} onChange={e=>setRevisionReason(e.target.value)} inputProps={{maxLength:1000}} disabled={busy}/><FormControlLabel control={<Checkbox checked={revisionChecked} onChange={e=>setRevisionChecked(e.target.checked)} disabled={busy}/>} label="Conferi a referência fiscal e a unidade física do produto"/></>}
 {error&&<Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions><Button disabled={busy} onClick={()=>{setRevision(null);setError("")}}>Cancelar</Button><Button variant="contained" disabled={busy||!revisionChecked||!revisionReason.trim()||!/^\d+(?:\.\d{1,6})?$/.test(revisionQty)||Number(revisionQty)<=0||Number(revisionQty)>=1e12} onClick={async()=>{if(!revision)return;const {receipt,item,product}=revision;const ok=await mutate("projects/"+project+"/receipts/"+receipt.id+"/revise-item/",{warehouse_id:receipt.warehouse_id,item_id:item.id,product_id:product.id,unit:product.unit,expected_quantity:revisionQty,reason:revisionReason,confirm_reference:true});if(ok)setRevision(null)}}>Salvar revisão</Button></DialogActions></Dialog>
 <Dialog className="farm-mobile-dialog" open={!!reverseTarget} onClose={()=>{if(!busy)setReverseTarget(null)}} fullWidth maxWidth="sm"><DialogTitle>Excluir conferência da NF {reverseTarget?.document}</DialogTitle><DialogContent><Stack spacing={2}><Alert severity="warning">Os itens confirmados serão estornados do estoque e a NF voltará para pendentes. O histórico de auditoria será preservado.</Alert><TextField autoFocus multiline minRows={2} label="Motivo do estorno" value={reverseReason} onChange={e=>setReverseReason(e.target.value)} inputProps={{maxLength:1000}} disabled={busy}/>{error&&<Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions><Button disabled={busy} onClick={()=>setReverseTarget(null)}>Cancelar</Button><Button color="error" variant="contained" disabled={busy||!reverseReason.trim()} onClick={()=>mutate("receipts/"+reverseTarget.id+"/reopen/",{confirm_reverse:true,reason:reverseReason,expected_confirmations:Object.fromEntries(reverseTarget.items.filter(i=>i.confirmed).map(i=>[String(i.id),i.confirmed_at]))},reverseTarget.warehouse_id)}>Estornar e reabrir</Button></DialogActions></Dialog>
 </Stack>
}
