import { Box, Chip, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import CalendarIcon from "@mui/icons-material/CalendarTodayOutlined";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PersonIcon from "@mui/icons-material/PersonOutline";
import WarehouseIcon from "@mui/icons-material/WarehouseOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import InputCategory from "./InputCategory";
import { formatUnit } from "./units";
import { groupMovementTimeline } from "./movementTimelineUtils";

const fmt = n => Number(n || 0).toLocaleString("pt-BR", {maximumFractionDigits: 6});
const dayLabel = day => day ? day.split("-").reverse().join("/") : "Data não informada";
const countLabel = (n, singular, plural) => n + " " + (n === 1 ? singular : plural);

export default function MovementTimeline({moves, rows, warehouses, canDelete, busy, onDelete}) {
  const days = groupMovementTimeline(moves);
  const products = new Map(rows.map(row => [row.input.id, row.input]));
  const warehouseNames = new Map(warehouses.map(w => [w.id, w.name]));
  return <Box sx={{minWidth:0}}>
    <Typography variant="caption" color="text.secondary" sx={{display:"block",mb:1.5}}>
      {countLabel(days.length,"dia","dias")} de movimentações · Horários de Brasília
    </Typography>
    {days.map(({day, events, productCount}) => <Box key={day} sx={{mb:2}}>
      <Stack direction="row" alignItems="center" useFlexGap gap={1} sx={{bgcolor:"#eaf3ed",px:1.3,py:1,border:"1px solid #dce8e0",borderRadius:"4px",flexWrap:"wrap"}}>
        <CalendarIcon sx={{fontSize:16,color:"#37604b"}}/>
        <Typography fontWeight={700} fontSize={13}>{dayLabel(day)}</Typography>
        <Box flex={1}/>
        <Typography variant="caption" color="text.secondary">{countLabel(events.length,"movimentação","movimentações")} · {countLabel(productCount,"produto","produtos")}</Typography>
      </Stack>
      <Box sx={{ml:1.5,pl:2,borderLeft:"1px solid #cadbd1",pt:1}}>
        {events.map(event => {
          const removed = event.kind === "removed";
          const warehouse = warehouseNames.get(event.storageId) || (event.storageId == null ? "Almoxarifado não informado" : "Almoxarifado " + event.storageId);
          return <Box key={event.key} role="group" aria-label={`Movimentação às ${event.time}`} sx={{position:"relative",pb:1.5,"&:before":{content:'""',position:"absolute",left:-21,top:12,width:9,height:9,borderRadius:"50%",bgcolor:"#4a8063",border:"2px solid white"}}}>
            <Stack direction="row" alignItems="center" useFlexGap gap={1} sx={{minHeight:32,flexWrap:"wrap"}}>
              <AccessTimeIcon sx={{fontSize:15,color:"#71849a"}}/>
              <Typography fontWeight={700} fontSize={13}>Registro: {event.time}</Typography>
              <Chip size="small" label={removed?"Retirada":event.kind==="returned"?"Devolução":"Movimentação"} sx={{height:22,fontSize:11,fontWeight:650,borderRadius:"4px",bgcolor:removed?"#fff2d9":"#e1f3e8",color:removed?"#946314":"#236b40"}}/>
              <Box flex={1}/>
              <Typography variant="caption" color="text.secondary" sx={{display:"flex",alignItems:"center",gap:.5,overflowWrap:"anywhere"}}><WarehouseIcon sx={{fontSize:15}}/>{warehouse}</Typography>
            </Stack>
            <Box sx={{border:"1px solid #e1e7ef",borderRadius:"4px",overflow:"hidden",mt:.3}}>
              {event.items.map((m,i) => {
                const product = products.get(m.input_id);
                const name = product?.name || String(m.input_id ?? "Produto não identificado");
                return <Box key={m.id??i} sx={{display:"grid",gridTemplateColumns:{xs:"minmax(0,1fr) auto",sm:canDelete?"minmax(0,1fr) minmax(0,1fr) auto auto":"minmax(0,1fr) minmax(0,1fr) auto"},alignItems:"center",gap:{xs:0.6,sm:1.5},px:1.3,py:.8,bgcolor:i%2?"#f7f9fc":"#fff",borderBottom:i===event.items.length-1?"none":"1px solid #e7edf4"}}>
                  <Typography fontWeight={650} fontSize={13} sx={{overflowWrap:"anywhere"}}>{name}</Typography>
                  <Box sx={{gridColumn:{xs:1,sm:"auto"},gridRow:{xs:2,sm:"auto"},minWidth:0}}><InputCategory name={product?.input_type_name} compact/></Box>
                  <Typography fontSize={13} fontWeight={650} sx={{gridColumn:{xs:2,sm:"auto"},gridRow:{xs:1,sm:"auto"},textAlign:"right",whiteSpace:"nowrap",fontVariantNumeric:"tabular-nums"}}>{fmt(m.value)} {formatUnit(m.unit)}</Typography>
                  {canDelete&&<Box sx={{gridColumn:{xs:2,sm:"auto"},gridRow:{xs:2,sm:"auto"},textAlign:"right"}}><Tooltip title="Excluir movimentação"><span><IconButton size="small" color="error" disabled={busy} onClick={()=>onDelete(m)} aria-label="Excluir movimentação"><DeleteOutlineIcon fontSize="small"/></IconButton></span></Tooltip></Box>}
                </Box>;
              })}
            </Box>
            <Typography component="div" variant="caption" sx={{mt:.7,color:event.author?"#344c66":"#64748b",fontWeight:event.author?650:400,overflowWrap:"anywhere"}}>
              <PersonIcon aria-hidden="true" sx={{fontSize:16,verticalAlign:"text-bottom",mr:.45}}/>{event.author||"Usuário não identificado"}
            </Typography>
          </Box>;
        })}
      </Box>
    </Box>)}
  </Box>;
}
