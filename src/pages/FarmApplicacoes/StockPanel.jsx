import {useEffect,useState,useRef} from "react";
import {Alert,Box,Button,Chip,CircularProgress,Dialog,DialogTitle,DialogContent,DialogActions,MenuItem,Paper,Stack,Table,TableBody,TableCell,TableContainer,TableHead,TableRow,TextField,Typography,Autocomplete,InputAdornment,IconButton} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import FileDownloadIcon from "@mui/icons-material/FileDownloadOutlined";
import Tooltip from "@mui/material/Tooltip";
import InventoryIcon from "@mui/icons-material/Inventory2Outlined";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import RemoveIcon from "@mui/icons-material/Remove";
import CloseIcon from "@mui/icons-material/Close";
import WarehouseIcon from "@mui/icons-material/WarehouseOutlined";
import {farmRequest} from "../../services/farmApplicacoesApi";
import InputCategory from "./InputCategory";
const types={opening:"Saldo inicial",entry:"Entrada",exit:"Saída",adjustment_in:"Ajuste positivo",adjustment_out:"Ajuste negativo"};
const operationStyles={
 opening:{icon:InventoryIcon,color:"#245783",tint:"#eaf2fb",description:"Inventário inicial"},
 entry:{icon:ArrowDownwardIcon,color:"#278449",tint:"#e8f5e9",description:"Recebimento de insumos"},
 exit:{icon:ArrowUpwardIcon,color:"#b83232",tint:"#fcecec",description:"Saída do almoxarifado"},
 adjustment_in:{icon:AddIcon,color:"#087f78",tint:"#e4f5f2",description:"Correção para maior"},
 adjustment_out:{icon:RemoveIcon,color:"#a87318",tint:"#fff2da",description:"Correção para menor"}
};
const historyTypes={...types,ap_exit:"Retirada AP",ap_return:"Devolução AP"};
const outgoing=k=>["exit","adjustment_out"].includes(k);
const fmt=n=>Number(n).toLocaleString("pt-BR",{maximumFractionDigits:6});
const errorText=e=>{const d=e.response?.data;return Array.isArray(d)?d.join(" "):d?.detail||"Não foi possível concluir a operação."};
const tableSx={
 borderCollapse:"separate !important",borderSpacing:"0 !important",width:"100%",
 "&& .MuiTableCell-root":{padding:"8px 12px !important",border:"0 !important",borderBottom:"1px solid #e7edf4 !important",color:"#24384d !important",fontSize:13,lineHeight:1.4,fontVariantNumeric:"tabular-nums",verticalAlign:"middle",backgroundImage:"none !important"},
 "&& .MuiTableCell-head":{height:"38px !important",boxSizing:"border-box",padding:"9px 12px !important",backgroundColor:"#e4eee7 !important",color:"#36594a !important",fontWeight:"750 !important",fontSize:"12px !important",lineHeight:"18px !important",textTransform:"none",whiteSpace:"nowrap",borderBottom:"1px solid #d2e2d7 !important"},
 "&& .MuiTableBody-root .MuiTableRow-root:nth-of-type(odd) .MuiTableCell-root":{backgroundColor:"#fff !important"},
 "&& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even) .MuiTableCell-root":{backgroundColor:"#f7f9fc !important"},
 "&& .MuiTableBody-root .MuiTableRow-root:hover .MuiTableCell-root":{backgroundColor:"#edf4fc !important"},
 "&& .MuiTableCell-alignRight":{textAlign:"right",whiteSpace:"nowrap"}
};
const panelSx={border:"1px solid #dce4ed",borderRadius:"6px",boxShadow:"none",overflow:"hidden",minWidth:0};
const headingSx={px:2,py:1.5,bgcolor:"#f0f5f1",color:"#36594a",borderBottom:"1px solid #d7e5dc",fontSize:14};
const filterSx={bgcolor:"#fff",minWidth:200,"& .MuiInputBase-input":{color:"#24384d"},"& .MuiOutlinedInput-notchedOutline":{borderColor:"#c5d2e0"},"&:hover .MuiOutlinedInput-notchedOutline":{borderColor:"#245783"}};

export default function StockPanel({project}){
 const [warehouses,setWarehouses]=useState([]),[warehouse,setWarehouse]=useState(""),[data,setData]=useState(null),[catalog,setCatalog]=useState([]),[search,setSearch]=useState(""),[selected,setSelected]=useState(null),[kind,setKind]=useState("opening"),[amount,setAmount]=useState(""),[note,setNote]=useState(""),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[modalError,setModalError]=useState(""),[refresh,setRefresh]=useState(0);
 const lock=useRef(false),op=useRef(null),catalogGeneration=useRef(0);
 const [catalogLoading,setCatalogLoading]=useState(false);
 const base="projects/"+project+"/warehouses/"+Math.abs(warehouse)+"/stock/";
 useEffect(()=>{let live=true;setLoading(true);farmRequest("projects/"+project+"/warehouses/").then(r=>{if(!live)return;const list=r.warehouses||[];setWarehouses(list);setWarehouse(list.find(w=>w.active&&w.is_default)?.id??list.find(w=>w.active)?.id??list[0]?.id??"");}).catch(e=>{if(live)setError(errorText(e))}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[project]);
 useEffect(()=>{if(warehouse==="")return;let live=true;setLoading(true);setData(null);setError("");farmRequest(base).then(r=>{if(live)setData(r)}).catch(e=>{if(live)setError(errorText(e))}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[base,warehouse,refresh]);
 const loadCatalog=async()=>{const generation=++catalogGeneration.current;setCatalogLoading(true);setModalError("");try{const r=await farmRequest(base+"catalog/");if(generation===catalogGeneration.current)setCatalog(r.products||[])}catch(e){if(generation===catalogGeneration.current)setModalError(errorText(e))}finally{if(generation===catalogGeneration.current)setCatalogLoading(false)}};
 const close=()=>{if(!lock.current){catalogGeneration.current++;setCatalogLoading(false);setOpen(false)}};
 const begin=()=>{setSelected(null);setKind("opening");setAmount("");setNote("");setCatalog([]);op.current=crypto.randomUUID();setOpen(true);loadCatalog()};
 const existing=(data?.balances||[]).find(b=>b.product_id===selected?.id);
 const current=Number(existing?.quantity||0);
 const numeric=Number(amount.replace(",","."));
 const amountValid=/^\d+(?:,\d{1,6})?$/.test(amount)&&Number.isFinite(numeric)&&numeric>0&&numeric<1e12;
 const projected=current+(outgoing(kind)?-numeric:numeric);
 const invalidOpening=kind==="opening"&&!!existing;
 const insufficient=outgoing(kind)&&amountValid&&projected<-1e-9;
 const unit=selected?.unit==="l"?"L":selected?.unit||"";
 const style=operationStyles[kind];
 const valid=amountValid&&!!selected&&!invalidOpening&&!insufficient&&!catalogLoading&&projected<1e12&&(!existing||existing.unit===selected.unit);
 const save=async()=>{if(lock.current||!valid)return;lock.current=true;setBusy(true);setModalError("");try{await farmRequest(base,"POST",{product_id:selected.id,kind,quantity:amount.replace(",","."),note,operation_id:op.current});setOpen(false);setRefresh(n=>n+1)}catch(e){setModalError(errorText(e))}finally{lock.current=false;setBusy(false)}};
 const change=fn=>v=>{op.current=crypto.randomUUID();fn(v)};
 const balances=(data?.balances||[]).filter(b=>b.product.toLowerCase().includes(search.toLowerCase()));
 const history=(data?.movements||[]).filter(m=>m.product.toLowerCase().includes(search.toLowerCase()));
 const exportHistory=async()=>{try{const XLSX=await import("xlsx");const rows=history.map(m=>({"Data":new Date(m.created_at).toLocaleString("pt-BR"),"Almoxarifado":data?.warehouse?.name||"","Produto":m.product,"Categoria":m.category||"","Tipo":historyTypes[m.kind]||m.kind,"AP":m.application||"","Quantidade":Number(m.quantity),"Unidade":m.unit,"Saldo após":m.balance_after==null?null:Number(m.balance_after),"Baixa física":m.affects_stock===false?"Não":"Sim","Observação":m.note||""}));const sheet=XLSX.utils.json_to_sheet(rows);sheet["!cols"]=[22,22,36,22,22,12,16,12,16,16,48].map(wch=>({wch}));const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,"Extrato");XLSX.writeFile(book,"Extrato_"+(data?.warehouse?.name||"almoxarifado").replace(/[^a-zA-Z0-9_-]/g,"_")+"_"+new Date().toISOString().slice(0,10)+".xlsx")}catch(e){setError("Não foi possível exportar o extrato.")}};
 return <Stack spacing={2} sx={{minWidth:0,pb:2}}><Typography fontSize={21} fontWeight={750} color="#182c42">Gestão de almoxarifados</Typography>
 {error&&<Alert severity="error">{error}</Alert>}
 <Alert severity="info">As movimentações das APs aparecem no extrato, mas ainda não alteram o saldo físico.</Alert>
 <Stack direction={{xs:"column",sm:"row"}} spacing={2}><TextField select size="small" label="Almoxarifado" value={warehouse} disabled={busy||open} onChange={e=>setWarehouse(e.target.value)} sx={{...filterSx,minWidth:{xs:0,sm:220}}}>{warehouses.map(w=><MenuItem key={w.id} value={w.id}>{w.name}{w.is_default?" (padrão)":""}{w.active?"":" (inativo)"}</MenuItem>)}</TextField><TextField size="small" label="Buscar produto" sx={{...filterSx,flex:{sm:1},maxWidth:{sm:340}}} value={search} onChange={e=>setSearch(e.target.value)}/><Box flex={1}/><Button variant="outlined" onClick={()=>setRefresh(n=>n+1)} disabled={loading||!warehouse}>Atualizar</Button><Button variant="contained" startIcon={<AddIcon/>} disabled={loading||!data?.warehouse?.active||open} onClick={begin}>Nova movimentação</Button></Stack>
 {loading&&<CircularProgress size={24}/>}
 <Paper elevation={0} sx={panelSx}><Typography sx={headingSx} fontWeight={700}>Saldo físico ({balances.length})</Typography><TableContainer><Table size="small" sx={{...tableSx,minWidth:420}}><TableHead><TableRow><TableCell>Produto</TableCell><TableCell>Categoria</TableCell><TableCell align="right">Saldo físico</TableCell></TableRow></TableHead><TableBody>{balances.map(b=><TableRow key={b.product_id}><TableCell>{b.product}</TableCell><TableCell><InputCategory name={b.category}/></TableCell><TableCell align="right">{fmt(b.quantity)} {b.unit}</TableCell></TableRow>)}</TableBody></Table></TableContainer>{!loading&&!balances.length&&<Typography sx={{px:2,py:2.5,textAlign:"center"}} variant="body2" color="text.secondary">{search?"Nenhum produto encontrado.":"Nenhum saldo cadastrado."}</Typography>}</Paper>
 <Paper elevation={0} sx={panelSx}><Stack direction="row" alignItems="center" justifyContent="space-between" sx={headingSx}><Typography fontSize={14} fontWeight={700}>Extrato — últimas 200 movimentações</Typography><Button variant="outlined" size="small" startIcon={<FileDownloadIcon/>} disabled={loading||!history.length} onClick={exportHistory} sx={{color:"#36594a",borderColor:"#8eaf9a"}}>Excel</Button></Stack>{data?.application_history_error&&<Alert severity="warning">Não foi possível consultar as movimentações das APs. Atualize para tentar novamente.</Alert>}<TableContainer><Table size="small" sx={{...tableSx,minWidth:720}}><TableHead><TableRow><TableCell>Data</TableCell><TableCell>Produto</TableCell><TableCell>Tipo</TableCell><TableCell>AP</TableCell><TableCell align="right">Quantidade</TableCell><TableCell align="right">Saldo após</TableCell><TableCell>Observação</TableCell></TableRow></TableHead><TableBody>{history.map(m=><TableRow key={m.id}><TableCell>{new Date(m.created_at).toLocaleString("pt-BR")}</TableCell><TableCell>{m.product}</TableCell><TableCell><Chip size="small" label={historyTypes[m.kind]||m.kind} color={["exit","adjustment_out","ap_exit"].includes(m.kind)?"error":m.kind==="opening"?"primary":"success"} variant="outlined"/></TableCell><TableCell>{m.application||"—"}</TableCell><TableCell align="right">{fmt(m.quantity)} {m.unit}</TableCell><TableCell align="right">{m.affects_stock===false?<Tooltip title="Movimentação da AP ainda não contabilizada no estoque físico"><Chip size="small" variant="outlined" label="Não contabilizada" color="warning"/></Tooltip>:fmt(m.balance_after)+" "+m.unit}</TableCell><TableCell>{m.note||"—"}</TableCell></TableRow>)}</TableBody></Table></TableContainer>{!loading&&!history.length&&<Typography sx={{px:2,py:2.5,textAlign:"center"}} variant="body2" color="text.secondary">Nenhuma movimentação encontrada.</Typography>}</Paper>
 <Dialog open={open} fullWidth maxWidth="md" onClose={close} disableEscapeKeyDown={busy} PaperProps={{sx:{borderRadius:"6px",m:{xs:1,sm:3},width:{xs:"calc(100% - 16px)",sm:"100%"}}}}>
  <DialogTitle sx={{bgcolor:"#142c48",color:"#fff",px:2.5,py:1.5}}><Stack direction="row" alignItems="center" spacing={1.3}><WarehouseIcon/><Box flex={1}><Typography fontSize={19} fontWeight={750}>Nova movimentação de estoque</Typography><Typography variant="caption" sx={{color:"#c3d3e4"}}>{warehouses.find(w=>w.id===warehouse)?.name||"Almoxarifado"}</Typography></Box><IconButton aria-label="Fechar" onClick={close} disabled={busy} sx={{color:"#fff"}}><CloseIcon/></IconButton></Stack></DialogTitle>
  <DialogContent dividers sx={{p:{xs:1.5,sm:2.5},bgcolor:"#f3f6fa"}}><Stack spacing={2}>
   {modalError&&<Alert severity="error" action={!catalog.length&&!catalogLoading?<Button color="inherit" size="small" onClick={loadCatalog}>Tentar novamente</Button>:undefined}>{modalError}</Alert>}
   <Paper elevation={0} sx={{...panelSx,p:2}}><Typography fontWeight={700} fontSize={14} mb={1.25}>Tipo de movimentação</Typography>
    <Box role="group" aria-label="Tipo de movimentação" sx={{display:"grid",gridTemplateColumns:"repeat(5,minmax(116px,1fr))",overflowX:"auto",gap:.75,pb:.5}}>{Object.entries(operationStyles).map(([value,s])=>{const Icon=s.icon,active=kind===value;return <Tooltip key={value} title={s.description}><span><Button fullWidth type="button" variant="outlined" disabled={busy} aria-pressed={active} onClick={()=>{if(!active)change(setKind)(value)}} startIcon={<Icon sx={{fontSize:20}}/>} sx={{justifyContent:"center",textAlign:"center",alignItems:"center",minHeight:36,px:.75,py:.6,whiteSpace:"nowrap",fontSize:12,"& .MuiButton-startIcon":{mr:.5,ml:0},color:s.color,borderColor:active?s.color:s.color+"80",bgcolor:active?s.tint:"#fff",boxShadow:active?"inset 0 0 0 1px "+s.color:"none","&:hover":{borderColor:s.color,bgcolor:s.tint},"&.Mui-disabled":{borderColor:"#dce4ed",color:"#94a3b8"}}}>{types[value]}</Button></span></Tooltip>})}</Box>
   </Paper>
   <Paper elevation={0} sx={{...panelSx,p:2}}><Typography fontWeight={700} fontSize={14} mb={1.5}>Produto e quantidade</Typography>
    <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",sm:"minmax(0,2fr) minmax(140px,1fr)"},gap:1.5}}>
     <Autocomplete options={catalog} value={selected} loading={catalogLoading} loadingText="Consultando defensivos…" noOptionsText="Nenhum defensivo encontrado" getOptionLabel={p=>p.name} isOptionEqualToValue={(a,b)=>a.id===b.id} disabled={busy} onChange={(_,v)=>change(setSelected)(v)} renderOption={(props,p)=><Box component="li" {...props} key={p.id}><Stack direction="row" alignItems="center" spacing={1} width="100%"><Typography fontSize={13} flex={1}>{p.name}</Typography><InputCategory name={p.category}/><Typography variant="caption" color="text.secondary">{p.unit==="l"?"L":p.unit}</Typography></Stack></Box>} renderInput={params=><TextField {...params} size="small" label="Buscar defensivo" placeholder="Digite o nome do produto" InputProps={{...params.InputProps,endAdornment:<>{catalogLoading&&<CircularProgress size={16}/>}{params.InputProps.endAdornment}</>}}/>}/>
     <TextField size="small" label="Quantidade" value={amount} disabled={busy} error={insufficient||!!amount&&!amountValid} inputProps={{inputMode:"decimal"}} InputProps={{endAdornment:unit?<InputAdornment position="end">{unit}</InputAdornment>:undefined}} onChange={e=>change(setAmount)(e.target.value.replace(/\./g,","))}/>
    </Box>
    {selected&&<Stack direction="row" alignItems="center" spacing={1} sx={{mt:1.5}}><InputCategory name={selected.category}/><Typography variant="caption" color="text.secondary">Unidade: {unit}</Typography></Stack>}
    {selected&&<Box sx={{mt:1.5,p:1.5,bgcolor:"#f7f9fc",border:"1px solid #dce4ed",borderRadius:"4px",display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:1}}>{[["Saldo atual",fmt(current)],["Movimentação",amountValid?(outgoing(kind)?"− ":"+ ")+fmt(numeric):"—"],["Saldo após",amountValid?fmt(projected):"—"]].map(([label,value],i)=><Box key={label}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography fontWeight={750} fontSize={17} color={i===2&&insufficient?"#b83232":i===1?style.color:"#24384d"} sx={{overflowWrap:"anywhere"}}>{value}{value!=="—"?" "+unit:""}</Typography></Box>)}</Box>}
    {invalidOpening&&<Alert severity="warning" sx={{mt:1.5}}>Este produto já tem saldo cadastrado. Utilize entrada ou ajuste.</Alert>}
    {insufficient&&<Alert severity="error" sx={{mt:1.5}}>Saldo físico insuficiente para esta movimentação.</Alert>}
    {existing&&selected&&existing.unit!==selected.unit&&<Alert severity="error" sx={{mt:1.5}}>A unidade do cadastro diverge da unidade do saldo.</Alert>}
   </Paper>
   <Paper elevation={0} sx={{...panelSx,p:2}}><Typography fontWeight={700} fontSize={14} mb={1.25}>Observação (opcional)</Typography><TextField fullWidth size="small" label="Observação" placeholder="Ex.: inventário inicial, recebimento ou correção de estoque" multiline minRows={2} value={note} disabled={busy} inputProps={{maxLength:2000}} onChange={e=>change(setNote)(e.target.value)}/></Paper>
  </Stack></DialogContent>
  <DialogActions sx={{px:2.5,py:1.5}}><Button type="button" disabled={busy} onClick={close}>Cancelar</Button><Button type="button" variant="contained" disabled={busy||!valid} startIcon={busy?<CircularProgress size={16} color="inherit"/>:undefined} onClick={save} sx={{bgcolor:style.color,"&:hover":{bgcolor:style.color,filter:"brightness(.9)"}}}>{busy?"Registrando…":"Confirmar "+types[kind].toLowerCase()}</Button></DialogActions>
 </Dialog></Stack>
}
