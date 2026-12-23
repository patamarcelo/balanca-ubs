import ResponsiveFarmTable from "./ResponsiveFarmTable";
import { useState, useRef } from "react";
import { Alert, Box, Button, Dialog, DialogTitle, DialogContent, DialogActions, Stack, TextField, Typography, TableHead, TableBody, TableRow, TableCell, TableContainer, IconButton, Tooltip, InputAdornment, Divider, useMediaQuery, CircularProgress } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { farmRequest } from "../../services/farmApplicacoesApi";
import { saveProgress } from "./progressSave";
import CultureIcon, { plantationCulture } from "./CultureIcon";
import CloseIcon from "@mui/icons-material/Close";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import LayersIcon from "@mui/icons-material/LayersOutlined";
import CalendarIcon from "@mui/icons-material/CalendarTodayOutlined";

const cents=n=>Math.round(Number(n||0)*100);
const remaining=r=>Math.max(0,cents(r.sought_area)-cents(r.applied_area));
const fmt=n=>(n/100).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const parse=v=>{const str=String(v??"").trim();if(!str)return 0;if(!/^\d+(?:[,.]\d{0,2})?$/.test(str))return NaN;return Math.round(Number(str.replace(",","."))*100)};
const inputValue=n=>(n/100).toFixed(2).replace(".",",");
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const tableStyle={
 "&& .MuiTableCell-root":{padding:"9px 12px !important",border:"0 !important",borderBottom:"1px solid #e0e7ef !important",color:"#20354b !important",fontVariantNumeric:"tabular-nums",fontSize:13,verticalAlign:"middle"},
 "&& .MuiTableCell-head":{backgroundColor:"#eaf0f7 !important",color:"#344c66 !important",fontWeight:750,whiteSpace:"nowrap",fontSize:12,padding:"12px !important"},
 "&& .MuiTableCell-alignRight":{textAlign:"right",whiteSpace:"nowrap"}
};
export default function ProgressDraft({app,project,onClose,onSaved}){
 const theme=useTheme(), fullScreen=useMediaQuery(theme.breakpoints.down("sm"));
 const rows=app.plantations||[];
 const [areas,setAreas]=useState({});
 const [date,setDate]=useState(today);
 const [note,setNote]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const op=useRef(null),lock=useRef(false);
 const [uncertain,setUncertain]=useState(false);
 const validValue=r=>{const n=parse(areas[r.id]);return Number.isFinite(n)&&n>=0&&n<=remaining(r)};
 const selected=rows.filter(r=>validValue(r)&&parse(areas[r.id])>0);
 const total=selected.reduce((s,r)=>s+parse(areas[r.id]),0);
 const balance=rows.reduce((s,r)=>s+remaining(r),0);
 const invalid=rows.some(r=>!validValue(r));
 const pending=rows.filter(r=>remaining(r)>0).length;
 const change=(id,value)=>{if(lock.current||uncertain)return;if(parse(areas[id])!==parse(value))op.current=null;setAreas(v=>({...v,[id]:value}))};
 const fill=r=>change(r.id,inputValue(remaining(r)));
 const clear=r=>change(r.id,"0,00");
 const fillAll=()=>{op.current=null;setAreas(Object.fromEntries(rows.map(r=>[r.id,inputValue(remaining(r))])));};
 const clearAll=()=>{op.current=null;setAreas(Object.fromEntries(rows.map(r=>[r.id,"0,00"])))};
 const close=()=>{if(lock.current)return;if(uncertain)onSaved(null);else onClose()};
 const save=async()=>{
  if(lock.current||invalid||!total||!date)return;
  lock.current=true;setBusy(true);setError("");
  try{
   if(!op.current)op.current={action:"progress",operation_id:crypto.randomUUID(),version:app.updated_at,date,observations:note,plantations:selected.map(r=>({id:r.id,applied_area:parse(areas[r.id])/100}))};
   const updated=await saveProgress(farmRequest,project,app.id,op.current);
   onSaved(updated);
  }catch(e){setUncertain(Boolean(e.uncertain));setError(e.message||"Não foi possível registrar a progressão.")}
  finally{lock.current=false;setBusy(false)}
 };
 return <Dialog className="farm-mobile-dialog farm-full-dialog notranslate" translate="no" lang="pt-BR" open onClose={close} disableEscapeKeyDown={busy} maxWidth="lg" fullWidth fullScreen={fullScreen} PaperProps={{sx:{borderRadius:fullScreen?0:"6px",overflow:"hidden"}}}>
  <DialogTitle sx={{bgcolor:"#142c48",color:"#fff",py:1.6,px:2.5}}>
   <Stack direction="row" alignItems="center" justifyContent="space-between"><Box><Typography fontWeight={750} fontSize={19}>Nova progressão na {app.code}</Typography><Typography variant="caption" sx={{color:"#c3d3e4"}}>Registro de áreas aplicadas</Typography></Box><IconButton aria-label="Fechar progressão" disabled={busy} onClick={close} sx={{color:"#fff"}}><CloseIcon/></IconButton></Stack>
  </DialogTitle>
  <DialogContent dividers sx={{bgcolor:"#f3f6fa",p:{xs:1.5,sm:2.5}}}>
   <Stack spacing={2}>
    {error&&<Alert severity="error">{error}</Alert>}
    <Stack direction={{xs:"column",sm:"row"}} justifyContent="space-between" alignItems={{sm:"center"}} spacing={1.5}>
     <Box><Typography fontWeight={750} fontSize={17}>Áreas aplicadas</Typography><Typography variant="body2" color="text.secondary">Informe a área executada nesta progressão. O saldo é calculado a partir do total já aplicado.</Typography></Box>
     <TextField type="date" label="Data da execução" size="small" value={date} disabled={busy||uncertain} onChange={e=>{op.current=null;setDate(e.target.value)}} InputLabelProps={{shrink:true}} InputProps={{startAdornment:<InputAdornment position="start"><CalendarIcon fontSize="small"/></InputAdornment>}} sx={{minWidth:185,bgcolor:"#fff"}}/>
    </Stack>
    <Box sx={{border:"1px solid #dce4ed",borderRadius:"6px",bgcolor:"#fff",overflow:"hidden"}}>
     <Stack direction={{xs:"column",sm:"row"}} justifyContent="space-between" alignItems={{sm:"center"}} spacing={1} sx={{p:1.5}}>
      <Stack direction="row" alignItems="center" spacing={1}><LayersIcon sx={{color:"#245783"}}/><Typography fontWeight={700}>Talhões ({rows.length})</Typography><Typography variant="caption" color="text.secondary">{pending} com saldo</Typography></Stack>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap><Button size="small" variant="outlined" color="error" startIcon={<CloseIcon/>} onClick={clearAll} disabled={busy||uncertain||!pending}>Limpar</Button><Button size="small" variant="contained" startIcon={<DoneAllIcon/>} onClick={fillAll} disabled={busy||uncertain||!pending}>Selecionar todos</Button></Stack>
     </Stack>
     <Divider/>
     <TableContainer className="farm-card-table-wrap" sx={{maxHeight:440}}><ResponsiveFarmTable className="farm-card-table farm-progress-table" stickyHeader size="small" aria-label="Áreas da nova progressão" sx={{...tableStyle,minWidth:760}}>
      <TableHead><TableRow><TableCell>Talhão</TableCell><TableCell align="right">Já aplicado (ha)</TableCell><TableCell align="right">Solicitada (ha)</TableCell><TableCell align="right">Saldo (ha)</TableCell><TableCell>Área aplicada nesta progressão</TableCell><TableCell align="center">Ações</TableCell></TableRow></TableHead>
      <TableBody>{rows.map((r,i)=>{const rem=remaining(r),n=parse(areas[r.id]),bad=!validValue(r),filled=!bad&&n>0,done=rem===0;const name=r.plantation?.name||"—";return <TableRow key={r.id??i} data-farm-tone={bad?"invalid":filled?"filled":done?"done":"pending"} sx={{"& .MuiTableCell-root":{backgroundColor:(bad?"#fff0ef":filled?"#e8f1fc":i%2?"#f8fafd":"#fff")+" !important"},"& .MuiTableCell-root:first-of-type":{boxShadow:bad?"inset 4px 0 #c94c45":rem>0?"inset 4px 0 #397ec6":"none"}}}>
       <TableCell><Stack direction="row" alignItems="center" spacing={.8}><CultureIcon culture={plantationCulture(r)} size={20}/><Box><Typography fontWeight={750} fontSize={14}>{name}</Typography>{done&&<Typography variant="caption" color="text.secondary">Concluído</Typography>}</Box></Stack></TableCell>
       <TableCell align="right">{fmt(cents(r.applied_area))}</TableCell><TableCell align="right">{fmt(cents(r.sought_area))}</TableCell><TableCell align="right">{fmt(rem)}</TableCell>
       <TableCell><TextField size="small" value={areas[r.id]??"0,00"} disabled={busy||uncertain||done} onChange={e=>change(r.id,e.target.value)} onFocus={e=>e.target.select()} onBlur={()=>{if(validValue(r))change(r.id,inputValue(parse(areas[r.id])))}} error={bad} helperText={bad?"Área inválida ou acima do saldo":undefined} inputProps={{inputMode:"decimal","aria-label":"Área aplicada "+name}} InputProps={{endAdornment:<InputAdornment position="end">ha</InputAdornment>}} sx={{width:160,bgcolor:"#fff","& input":{textAlign:"right",fontVariantNumeric:"tabular-nums"}}}/></TableCell>
       <TableCell><Stack direction="row" justifyContent="center" spacing={.5}><Tooltip title="Zerar área"><span><IconButton size="small" aria-label={"Zerar área "+name} disabled={busy||uncertain||done||(!bad&&!n)} onClick={()=>clear(r)} sx={{color:"#b93636"}}><CloseIcon fontSize="small"/></IconButton></span></Tooltip><Tooltip title={done?"Área já totalmente aplicada":"Preencher área restante"}><span><IconButton size="small" aria-label={"Preencher saldo "+name} disabled={busy||uncertain||done} onClick={()=>fill(r)} sx={{bgcolor:"#e5f4eb",color:"#25834c",borderRadius:"4px",border:"1px solid #c9e7d4","&:hover":{bgcolor:"#d4eddf"}}}><DoneAllIcon fontSize="small"/></IconButton></span></Tooltip></Stack></TableCell>
      </TableRow>})}</TableBody>
     </ResponsiveFarmTable></TableContainer>
     <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{p:1.5}}>{[["#e8f1fc","Preenchido"],["#397ec6","Pendente"],["#e2e7ed","Concluído"]].map(([c,l])=><Stack key={l} direction="row" spacing={.6} alignItems="center"><Box sx={{width:11,height:11,bgcolor:c,border:"1px solid #b8c8d9",borderRadius:.5}}/><Typography variant="caption" color="text.secondary">{l}</Typography></Stack>)}</Stack>
    </Box>
    <TextField label="Observações" multiline minRows={2} value={note} disabled={busy||uncertain} onChange={e=>{op.current=null;setNote(e.target.value)}} sx={{bgcolor:"#fff"}}/>
    {invalid&&<Alert severity="error">Revise as áreas destacadas. Não é possível exceder o saldo de um talhão.</Alert>}
   </Stack>
  </DialogContent>
  <DialogActions sx={{p:2,bgcolor:"#fff",display:"flex",flexWrap:"wrap",gap:1,justifyContent:"space-between"}}>
   <Box><Typography variant="caption" color="text.secondary">{selected.length} de {rows.length} talhões · saldo após progressão: {fmt(Math.max(0,balance-total))} ha</Typography><Typography fontSize={21} fontWeight={750} color="#245783">{fmt(total)} ha <Typography component="span" fontSize={12} color="text.secondary">nesta progressão</Typography></Typography></Box>
   <Stack direction="row" spacing={1}><Button disabled={busy} onClick={close}>{uncertain?"Fechar e atualizar":"Cancelar"}</Button><Button disabled={busy||invalid||!total||!date} variant="contained" onClick={save} startIcon={busy?<CircularProgress size={16} color="inherit"/>:undefined} aria-busy={busy}>{busy?"Registrando…":uncertain?"Verificar / tentar novamente":"Registrar progressão"}</Button></Stack>
  </DialogActions>
 </Dialog>
}
