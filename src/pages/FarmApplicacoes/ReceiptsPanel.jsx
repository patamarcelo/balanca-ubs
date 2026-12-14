import {useCallback,useEffect,useRef,useState} from "react";
import {Alert,Box,Button,Checkbox,Chip,CircularProgress,FormControlLabel,MenuItem,Paper,Stack,TextField,Typography,Autocomplete,Divider,Dialog,DialogTitle,DialogContent,DialogActions} from "@mui/material";
import {farmRequest} from "../../services/farmApplicacoesApi";
import {staleWarehouseStock} from "../../store/farmApplicacoes/cache";
const labels={unassigned:"Sem destino",pending:"Pendente",partial:"Parcial",review:"Divergência",received:"Recebida"};
const msg=e=>{const d=e.response?.data;return typeof d?.detail==="string"?d.detail:Array.isArray(d)?d.join(" "):"Não foi possível concluir a operação."};
const unit=u=>({l:"L",kg:"Kg",un:"Un"}[u]||u||"");
const inputQty=n=>n==null?"":String(Number(n));
const fiscalDate=d=>d?new Date(d).toLocaleDateString("pt-BR"):"—";
const fmt=n=>n==null?"—":Number(n).toLocaleString("pt-BR",{maximumFractionDigits:6});
function Item({item,receipt,products,canConfirm,busy,onConfirm}){
 const [product,setProduct]=useState(item.product_id||null),[qty,setQty]=useState(inputQty(item.expected_quantity)),[note,setNote]=useState(""),[checked,setChecked]=useState(false);
 const chosen=products.find(p=>p.id===product);
 const n=Number(qty),expected=Number(item.expected_quantity);
 const valid=item.expected_quantity!=null&&chosen&&chosen.unit===item.unit&&qty!==""&&Number.isFinite(n)&&n>=0&&n<=expected&&(n===expected||note.trim())&&checked;
 return <Box sx={{border:"1px solid #dce4ed",borderRadius:1,p:2}}>
 <Stack spacing={1.5}>
 <Typography fontWeight={700}>{item.description}</Typography><Typography variant="caption" color="text.secondary">Código Protheus {item.code} · Quantidade fiscal {fmt(item.fiscal_quantity)}</Typography><Box sx={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:1.5,bgcolor:"#f1f5f9",p:1.5,borderRadius:1}}><Box><Typography variant="caption" color="text.secondary">Quantidade enviada</Typography><Typography fontWeight={750} fontSize={23}>{fmt(item.expected_quantity)} {unit(item.unit)}</Typography></Box><Box><Typography variant="caption" color="text.secondary">{item.confirmed?"Recebida":"A conferir"}</Typography><Typography fontWeight={750} fontSize={23}>{fmt(item.confirmed?item.received_quantity:qty)} {unit(item.unit)}</Typography></Box></Box>
 {item.confirmed?<Alert severity={Number(item.received_quantity)===expected?"success":"warning"}>Conferido: {fmt(item.received_quantity)} {unit(item.unit)} {item.note&&" — "+item.note}</Alert>:<>
 {item.expected_quantity==null&&<Alert severity="warning">Unidade ou conversão pendente de validação. Entrada bloqueada nesta versão.</Alert>}
 <Autocomplete options={products} value={chosen||null} getOptionLabel={p=>p.name+" ("+unit(p.unit)+")"} isOptionEqualToValue={(a,b)=>a.id===b.id} onChange={(_,v)=>{setProduct(v?.id??null);setChecked(false)}} disabled={!canConfirm||busy} renderInput={params=><TextField {...params} size="small" label="Defensivo correspondente"/>}/>
 <Stack direction={{xs:"column",sm:"row"}} spacing={1}><TextField size="small" type="number" label={"Quantidade recebida ("+unit(item.unit)+")"} value={qty} disabled={!canConfirm||busy} onChange={e=>{setQty(e.target.value);setChecked(false)}} inputProps={{min:0,step:"0.000001"}}/><Button disabled={!canConfirm||busy} onClick={()=>{setQty(inputQty(item.expected_quantity));setChecked(false)}}>Integral</Button><Button disabled={!canConfirm||busy} onClick={()=>{setQty("0");setChecked(false)}}>Não recebido</Button></Stack>
 <TextField size="small" label="Observação / motivo da divergência" value={note} disabled={!canConfirm||busy} onChange={e=>setNote(e.target.value)} inputProps={{maxLength:1000}}/>
 <FormControlLabel control={<Checkbox checked={checked} disabled={!canConfirm||busy} onChange={e=>setChecked(e.target.checked)}/>} label="Conferi fisicamente o produto e a quantidade"/>
 <Button variant="contained" disabled={!valid||!canConfirm||busy} onClick={()=>onConfirm(receipt,item,product,qty,note)}>Confirmar entrada de {fmt(qty)} {unit(item.unit)}</Button>
 </>}
 </Stack></Box>
}
export default function ReceiptsPanel({project,admin,onChanged}){
 const [mode,setMode]=useState(project?"project":"admin"),[rows,setRows]=useState([]),[products,setProducts]=useState([]),[warehouses,setWarehouses]=useState([]),[events,setEvents]=useState([]),[doc,setDoc]=useState(""),[search,setSearch]=useState(""),[history,setHistory]=useState(false),[canConfirm,setCanConfirm]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[success,setSuccess]=useState(""),[selected,setSelected]=useState(null),[target,setTarget]=useState(""),[reason,setReason]=useState("");
 const [permanent,setPermanent]=useState(false),[reverseTarget,setReverseTarget]=useState(null),[reverseReason,setReverseReason]=useState("");
 const generation=useRef(0);
 const load=useCallback(async(document="")=>{
  const g=++generation.current;setLoading(true);setError("");setRows([]);setEvents([]);setProducts([]);setSelected(null);
  try{
   if(mode==="admin"&&admin){
    const d=await farmRequest("receipts/admin/?document="+encodeURIComponent(document));
    if(g!==generation.current)return;setRows(d.receipts||[]);setWarehouses(d.warehouses||[]);setEvents(d.events||[]);
   }else if(project){
    const d=await farmRequest("projects/"+project+"/receipts/");
    if(g!==generation.current)return;setRows(d.receipts||[]);setCanConfirm(d.can_confirm===true);
   }
  }catch(e){if(g===generation.current)setError(msg(e))}finally{if(g===generation.current)setLoading(false)}
 },[mode,project,admin]);
 useEffect(()=>{load();return()=>{generation.current++}},[load]);
 const receipt=rows.find(r=>r.id===selected);
 useEffect(()=>{
  let live=true;setProducts([]);
  if(mode==="project"&&project&&receipt?.warehouse_id&&canConfirm)farmRequest("projects/"+project+"/warehouses/"+receipt.warehouse_id+"/stock/catalog/").then(d=>{if(live)setProducts(d.products||[])}).catch(e=>{if(live)setError(msg(e))});
  return()=>{live=false};
 },[mode,project,receipt?.warehouse_id,canConfirm]);
 async function mutate(path,data,warehouse){
  setBusy(true);setError("");setSuccess("");
  try{await farmRequest(path,"POST",data);if(warehouse)staleWarehouseStock(warehouse);setSuccess("Operação registrada.");setReverseTarget(null);onChanged?.();await load(mode==="admin"?doc:"")}
  catch(e){setError(msg(e))}finally{setBusy(false)}
 }
 const shown=rows.filter(r=>(mode==="admin"||history===(r.status==="received"||r.status==="review"))&&(!search||[r.document,r.warehouse,...r.items.map(i=>i.description)].join(" ").toLowerCase().includes(search.toLowerCase())));
 return <Stack spacing={2} sx={{p:{xs:1.5,md:2.5},maxWidth:1200,mx:"auto"}}>
 <Stack direction="row" alignItems="center" justifyContent="space-between"><Box><Typography fontSize={23} fontWeight={750}>Recebimentos</Typography><Typography variant="body2" color="text.secondary">Conferência de notas fiscais e entrada física</Typography></Box><Button disabled={busy||loading} onClick={()=>load(mode==="admin"?doc:"")}>Atualizar</Button></Stack>
 {admin&&<Stack direction="row" spacing={1}><Button disabled={busy||!project} variant={mode==="project"?"contained":"outlined"} onClick={()=>{setMode("project");setSuccess("")}}>Meu projeto</Button><Button disabled={busy} variant={mode==="admin"?"contained":"outlined"} onClick={()=>{setMode("admin");setSuccess("")}}>Administração fiscal</Button></Stack>}
 {mode==="admin"&&admin&&<Paper sx={{p:2,border:"1px solid #dce4ed"}}><Stack spacing={1.5}><Typography fontWeight={700}>Importar evento fiscal manualmente</Typography><Stack direction={{xs:"column",sm:"row"}} spacing={1}><TextField size="small" label="Número da NF" value={doc} onChange={e=>setDoc(e.target.value)} disabled={busy}/><Button variant="outlined" disabled={!doc.trim()||busy||loading} onClick={()=>load(doc)}>Buscar evento</Button></Stack>{events.map(e=><Stack key={e.id} direction="row" alignItems="center" justifyContent="space-between"><Typography variant="body2">NF {e.document} · Origem {e.origin} · Evento #{e.id}</Typography><Button disabled={busy} onClick={()=>mutate("receipts/admin/",{event_id:e.id})}>Importar pendência</Button></Stack>)}</Stack></Paper>}
 {error&&<Alert severity="error">{error}</Alert>}{success&&<Alert severity="success">{success}</Alert>}
 {mode==="project"&&<Stack direction="row" spacing={1}><Button variant={!history?"contained":"outlined"} onClick={()=>{setHistory(false);setSelected(null)}}>Pendentes</Button><Button variant={history?"contained":"outlined"} onClick={()=>{setHistory(true);setSelected(null)}}>Histórico</Button></Stack>}
 <TextField size="small" label="Buscar NF, produto ou almoxarifado" value={search} onChange={e=>setSearch(e.target.value)}/>
 {loading?<Box sx={{p:4,textAlign:"center"}}><CircularProgress size={28}/></Box>:!shown.length?<Alert severity="info">Nenhum recebimento encontrado.</Alert>:shown.map(r=><Paper key={r.id} sx={{p:2,border:"1px solid #dce4ed",boxShadow:"0 2px 5px rgba(24,44,66,0.08)"}}><Stack spacing={1.5}>
 <Stack direction="row" alignItems="center" spacing={1}><Box flex={1}><Typography fontWeight={750}>NF {r.document} · Série {r.series}</Typography><Typography variant="body2" color="text.secondary">{r.warehouse||"Destino não identificado"} · Fiscal {r.destination} · Evento de {fiscalDate(r.date)} · {r.items.length} item(ns)</Typography></Box><Chip size="small" color={r.status==="received"?"success":["pending","partial","review","unassigned"].includes(r.status)?"warning":"default"} label={labels[r.status]||r.status}/><Button disabled={busy} onClick={()=>{setSelected(selected===r.id?null:r.id);setTarget(r.warehouse_id||"");setReason("");setPermanent(false)}}>{selected===r.id?"Fechar":"Detalhes"}</Button></Stack>
 {selected===r.id&&<><Divider/>{mode==="admin"?<><Stack spacing={.5}>{r.items.map(i=><Typography key={i.id} variant="body2">{i.description} · {fmt(i.expected_quantity??i.fiscal_quantity)} {unit(i.unit)} · {i.confirmed?"Conferido: "+fmt(i.received_quantity)+" "+unit(i.unit):"Pendente"}</Typography>)}</Stack>
 {r.items.some(i=>i.confirmed)&&<Button color="error" variant="outlined" disabled={busy} onClick={()=>{setReverseTarget(r);setReverseReason("")}}>Excluir conferência e reabrir NF</Button>}
 {["pending","unassigned"].includes(r.status)&&<><TextField select size="small" label="Almoxarifado de destino" value={target} disabled={busy} onChange={e=>setTarget(e.target.value)}>{warehouses.map(w=><MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}</TextField><TextField size="small" label="Motivo da alteração" value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}/><FormControlLabel control={<Checkbox checked={permanent} disabled={busy} onChange={e=>setPermanent(e.target.checked)}/>} label={"Salvar vínculo fiscal "+r.destination+" para futuras NFs"}/><Button variant="outlined" disabled={busy||!target||!reason.trim()} onClick={()=>mutate("receipts/"+r.id+"/redirect/",{warehouse_id:target,reason,permanent})}>Confirmar destino</Button></>}</>:r.items.map(i=><Item key={i.id} item={i} receipt={r} products={products} busy={busy} canConfirm={canConfirm} onConfirm={(receipt,item,product,qty,note)=>mutate("projects/"+project+"/receipts/"+receipt.id+"/confirm/",{warehouse_id:receipt.warehouse_id,item_id:item.id,product_id:product,quantity:qty,note,confirm_physical:true},receipt.warehouse_id)}/>)}</>}
 </Stack></Paper>)}
 <Dialog open={!!reverseTarget} onClose={()=>{if(!busy)setReverseTarget(null)}} fullWidth maxWidth="sm"><DialogTitle>Excluir conferência da NF {reverseTarget?.document}</DialogTitle><DialogContent><Stack spacing={2}><Alert severity="warning">Os itens confirmados serão estornados do estoque e a NF voltará para pendentes. O histórico de auditoria será preservado.</Alert><TextField autoFocus multiline minRows={2} label="Motivo do estorno" value={reverseReason} onChange={e=>setReverseReason(e.target.value)} inputProps={{maxLength:1000}} disabled={busy}/>{error&&<Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions><Button disabled={busy} onClick={()=>setReverseTarget(null)}>Cancelar</Button><Button color="error" variant="contained" disabled={busy||!reverseReason.trim()} onClick={()=>mutate("receipts/"+reverseTarget.id+"/reopen/",{confirm_reverse:true,reason:reverseReason,expected_confirmations:Object.fromEntries(reverseTarget.items.filter(i=>i.confirmed).map(i=>[String(i.id),i.confirmed_at]))},reverseTarget.warehouse_id)}>Estornar e reabrir</Button></DialogActions></Dialog>
 </Stack>
}
