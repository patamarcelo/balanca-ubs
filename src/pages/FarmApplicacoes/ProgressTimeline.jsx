import { useId, useState } from "react";
import { Box, Stack, Typography, Divider, IconButton, Tooltip } from "@mui/material";
import HistoryIcon from "@mui/icons-material/History";
import CalendarIcon from "@mui/icons-material/CalendarTodayOutlined";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import DeleteIcon from "@mui/icons-material/DeleteOutline";
import PersonIcon from "@mui/icons-material/PersonOutline";
import CultureIcon, { plantationCulture } from "./CultureIcon";
import { DetailCollapse, DetailExpandButton } from "./DetailControls";
import { groupProgressPreview, PROGRESS_PREVIEW_LIMIT } from "./detailTableUtils";

const format=n=>Number(n||0).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const cents=n=>Math.round(Number(n||0)*100);
const dayLabel=v=>{const m=String(v||"").match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+"/"+m[2]+"/"+m[1]:"Data não informada"};
const savedTime=v=>{if(!v)return "Horário não informado";const d=new Date(v);return Number.isNaN(d.getTime())?"Horário não informado":new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(d)};
const savedDay=v=>{if(!v)return "";const d=new Date(v);return Number.isNaN(d.getTime())?"":new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(d)};
const progressCents=p=>(p.area??p.applied_area)!=null?cents(p.area??p.applied_area):(p.plantations||[]).reduce((s,r)=>s+cents(r.area??r.applied_area),0);
const formatAuthorName=value=>{
 if(typeof value!=="string")return "";
 const name=value.trim().replace(/\s+/g," ");
 if(name!==name.toLocaleUpperCase("pt-BR")&&name!==name.toLocaleLowerCase("pt-BR"))return name;
 return name.toLocaleLowerCase("pt-BR").split(" ").map((word,i)=>i>0&&["da","das","de","do","dos","e"].includes(word)?word:word.replace(/(^|[-'’])\p{L}/gu,letter=>letter.toLocaleUpperCase("pt-BR"))).join(" ");
};
function ProgressMetadata({progress}){
 const author=formatAuthorName(progress.created_by_name);
 const note=progress.comment||progress.observations;
 const hasNote=typeof note==="string"&&Boolean(note.trim());
 return <Typography component="div" variant="caption" sx={{mt:.7,color:"#53677d",lineHeight:1.6,minWidth:0,overflowWrap:"anywhere"}}>
  <Box component="span" sx={{fontWeight:author?650:400,color:author?"#344c66":"#64748b"}}>
   <PersonIcon aria-hidden="true" sx={{fontSize:16,verticalAlign:"text-bottom",mr:.45}}/>
   {author||"Usuário não identificado"}
  </Box>
  {hasNote&&<><Box component="span" aria-hidden="true" sx={{color:"#71849a"}}>{"\u00a0·\u00a0"}</Box><Box component="span" sx={{whiteSpace:"pre-wrap"}}>{note.trim()}</Box></>}
 </Typography>;
}
function ProgressEntry({ app, p, day, canDelete, onDelete }) {
 const when = savedDay(p.created_at);
 return <Box sx={{position:"relative",pb:1.4,"&:before":{content:'""',position:"absolute",left:-21,top:12,width:9,height:9,borderRadius:"50%",bgcolor:"#397ec6",border:"2px solid white"}}}>
  <Stack direction="row" spacing={1} alignItems="center" sx={{minHeight:32,flexWrap:"wrap"}}>
   <AccessTimeIcon sx={{fontSize:15,color:"#71849a"}}/>
   <Typography fontWeight={700} fontSize={13}>Registro: {savedTime(p.created_at)}</Typography>
   {when&&when!==day&&<Typography variant="caption" color="text.secondary">Registrado em {dayLabel(when)}</Typography>}
   <Box flex={1}/>
   <Typography fontWeight={700} fontSize={13}>{format(progressCents(p)/100)} ha</Typography>
   {canDelete&&p.source==="farmapplicacoes"&&<Tooltip title="Excluir esta progressão"><IconButton size="small" color="error" aria-label="Excluir esta progressão" onClick={()=>onDelete(p.id)}><DeleteIcon fontSize="small"/></IconButton></Tooltip>}
  </Stack>
  <Box sx={{border:"1px solid #e1e7ef",borderRadius:"4px",overflow:"hidden",mt:.3}}>
   {(p.plantations||[]).map((r,j)=>{
    const current=(app.plantations||[]).find(x=>x.plantation?.id===r.plantation_id||x.id===r.id);
    return <Stack key={r.id??j} direction="row" alignItems="center" spacing={1} sx={{px:1.3,py:.8,bgcolor:j%2?"#f7f9fc":"#fff",borderBottom:j===(p.plantations||[]).length-1?"none":"1px solid #e7edf4"}}>
     <CultureIcon culture={plantationCulture(current)} size={17}/>
     <Typography fontWeight={650} fontSize={13}>{r.name||current?.plantation?.name||"Talhão"}</Typography>
     <Box flex={1}/><Typography fontSize={13} sx={{fontVariantNumeric:"tabular-nums"}}>{format(r.area??r.applied_area)} ha</Typography>
    </Stack>;
   })}
   {!(p.plantations||[]).length&&<Typography variant="caption" color="text.secondary" sx={{display:"block",p:1}}>Detalhamento por talhão indisponível.</Typography>}
  </Box>
  <ProgressMetadata progress={p}/>
 </Box>;
}

function ProgressDay({ group, app, canDelete, onDelete, expanded, preview }) {
 const {day, items} = group;
 const subtotal=items.reduce((sum,{p})=>sum+progressCents(p),0);
 const entries = list => list.map(({p,i})=><ProgressEntry key={p.id??i} app={app} p={p} day={day} canDelete={canDelete} onDelete={onDelete}/>);
 return <Box sx={{mb:2}}>
  <Stack direction="row" alignItems="center" spacing={1} sx={{bgcolor:"#eaf0f7",px:1.3,py:1,border:"1px solid #dce4ed",borderRadius:"4px",flexWrap:"wrap"}}>
   <CalendarIcon sx={{fontSize:16,color:"#245783"}}/>
   <Typography fontWeight={700} fontSize={13}>{dayLabel(day)}</Typography>
   <Typography variant="caption" color="text.secondary">· {items.length} {items.length===1?"progressão":"progressões"}</Typography>
   <Box flex={1}/><Typography fontWeight={750} fontSize={14}>Subtotal: {format(subtotal/100)} ha</Typography>
  </Stack>
  <Box sx={{ml:1.5,pl:2,borderLeft:"1px solid #cbd8e6",pt:1}}>
   {entries(preview?group.preview:items)}
   {preview&&group.extra.length>0&&<DetailCollapse open={expanded}>{entries(group.extra)}</DetailCollapse>}
  </Box>
 </Box>;
}

export default function ProgressTimeline({app,progresses,canDelete,onDelete}){
 const [expanded,setExpanded]=useState(false);
 const historyId=useId();
 if(!progresses.length)return <Stack alignItems="center" spacing={1} sx={{py:3.5,px:2,textAlign:"center"}}><HistoryIcon sx={{fontSize:32,color:"#a4b6cb"}}/><Typography fontWeight={650}>Nenhuma progressão registrada</Typography><Typography variant="body2" color="text.secondary">O histórico de execução aparecerá aqui.</Typography></Stack>;
 const sorted=groupProgressPreview(progresses);
 const total=progresses.reduce((sum,p)=>sum+progressCents(p),0);
 const hasMore=progresses.length>PROGRESS_PREVIEW_LIMIT;
 const visibleDays=sorted.filter(group=>group.preview.length>0);
 const remainingDays=sorted.filter(group=>!group.preview.length);
 const dayProps={app,canDelete,onDelete,expanded};
 return <Box sx={{px:{xs:1.5,md:2},py:1.5}}>
  <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap gap={1} sx={{mb:1.5}}>
   <Typography variant="caption" color="text.secondary">{sorted.length} {sorted.length===1?"dia":"dias"} de execução · Horários de Brasília</Typography>
   <Typography fontWeight={750} color="#245783" fontSize={14}>{format(total/100)} ha no histórico da {app.code}</Typography>
  </Stack>
  {hasMore&&<Stack direction={{xs:"column",sm:"row"}} alignItems={{xs:"stretch",sm:"center"}} justifyContent="space-between" gap={1} sx={{mb:1.5}}>
   <Typography variant="caption" color="text.secondary">{expanded?`Exibindo todas as ${progresses.length} progressões`:`Exibindo as ${PROGRESS_PREVIEW_LIMIT} mais recentes de ${progresses.length}`}</Typography>
   <DetailExpandButton expanded={expanded} controls={historyId} onClick={()=>setExpanded(v=>!v)} expandLabel={`Exibir todas as ${progresses.length} progressões`} collapseLabel="Recolher histórico"/>
  </Stack>}
  <Box id={historyId}>
   {visibleDays.map(group=><ProgressDay key={group.day} group={group} {...dayProps} preview/>)}
   {remainingDays.length>0&&<DetailCollapse open={expanded}>{remainingDays.map(group=><ProgressDay key={group.day} group={group} {...dayProps}/>)}</DetailCollapse>}
  </Box>
  <Divider/><Stack direction="row" alignItems="center" justifyContent="space-between" sx={{pt:1.2}}><Typography fontWeight={700} fontSize={13}>Total aplicado nas progressões</Typography><Typography fontWeight={750} color="#245783">{format(total/100)} ha</Typography></Stack>
 </Box>;
}
