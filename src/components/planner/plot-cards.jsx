import { memo, useLayoutEffect, useRef, useState } from "react";
import { Box, ButtonBase, Checkbox, IconButton, Stack, Typography } from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { getCropIcon } from "./crop-icons";
import { toPath, formatArea } from "./geometry";
import { executedArea, plannedArea, remainingArea, statusLabel, isInProgress } from "./progress";

const areaText = n => Number(n || 0).toLocaleString("pt-BR", {minimumFractionDigits:2,maximumFractionDigits:2});
const cardSx = selected => ({
  width:"100%",minWidth:0,boxSizing:"border-box",border:"1px solid",
  borderColor:selected?"primary.main":"divider",borderRadius:1,
  bgcolor:selected?"action.selected":theme=>`var(--planner-plot-card-bg, ${theme.palette.background.paper})`,
  p:.75,textAlign:"left",
});
// Alternate complete visual rows, not individual cards. Read the actual
// responsive grid tracks so stripes also follow sidebar/window resizing.
export function PlotGrid({minCardWidth,children}) {
  const ref=useRef(null);
  const [columns,setColumns]=useState(1);
  useLayoutEffect(()=>{
    const node=ref.current;
    if(!node)return;
    const measure=()=>{
      const tracks=window.getComputedStyle(node).gridTemplateColumns.trim();
      const count=tracks&&tracks!=="none"?tracks.split(/\s+/).length:1;
      setColumns(Math.max(1,count));
    };
    measure();
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;
    observer?.observe(node);
    window.addEventListener("resize",measure);
    return ()=>{observer?.disconnect();window.removeEventListener("resize",measure);};
  },[minCardWidth]);
  const alternate=Array.from({length:columns},(_,i)=>`& > :nth-child(${columns*2}n+${columns+i+1})`).join(", ");
  return <Box ref={ref} sx={theme=>({
    display:"grid",gridTemplateColumns:`repeat(auto-fill,minmax(min(100%,${minCardWidth}px),1fr))`,
    gap:.75,alignItems:"stretch",
    "--planner-plot-card-bg":theme.palette.background.paper,
    [alternate]:{"--planner-plot-card-bg":theme.palette.mode==="dark"?"#29465c":"#e5edf4"},
  })}>{children}</Box>;
}

function MetricCells({items}) {
  return <Box sx={{display:"grid",gridTemplateColumns:`repeat(${items.length},minmax(0,1fr))`,gap:.4,minWidth:0,width:"100%"}}>
    {items.map(({label,short=label,value,color="text.primary"})=>
      <Box key={label} title={label+": "+formatArea(value)}
        sx={{minWidth:0,border:"1px solid",borderColor:"divider",borderRadius:0,bgcolor:"background.default",px:.25,py:.4,textAlign:"center"}}>
        <Typography component="div" sx={{fontSize:9,lineHeight:1.25,color:"text.secondary",whiteSpace:"nowrap"}}>{short}</Typography>
        <Typography component="div" sx={{fontSize:11,lineHeight:1.4,fontWeight:700,color,fontVariantNumeric:"tabular-nums",
          overflowWrap:"anywhere"}}>{areaText(value)}</Typography>
      </Box>)}
  </Box>;
}

export const BasePlotCard = memo(function BasePlotCard({row,selected,occupied,disabled,onChange,onEdit}) {
  const hasPolygon=toPath(row.map_geo_points).length>=3;
  const status=occupied?(hasPolygon?"Planejado":"Planejado · sem polígono"):hasPolygon?"Disponível":disabled?"Sem polígono":"Disponível · sem polígono";
  return <Box component="label" sx={{...cardSx(selected),cursor:disabled?"default":"pointer",
    "&:hover":{borderColor:disabled?(selected?"primary.main":"divider"):"primary.main"}}}>
    <Stack spacing={.5}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={.5}>
        <Typography fontWeight={700} variant="body2" noWrap title={row.id_talhao}>{row.id_talhao}</Typography>
        <Stack direction="row" alignItems="center" spacing={.25}>
          {onEdit&&<IconButton size="small" aria-label={"Editar desenho "+row.id_talhao} title="Editar desenho base" onClick={e=>{e.preventDefault();e.stopPropagation();onEdit();}} sx={{p:.25}}><EditOutlinedIcon fontSize="small"/></IconButton>}
          <Checkbox size="small" checked={selected} disabled={disabled} onChange={onChange}
            inputProps={{"aria-label":"Selecionar talhão "+row.id_talhao}} sx={{p:.15}}/>
        </Stack>
      </Stack>
      <MetricCells items={[{label:"Área oficial",short:"Área base (ha)",value:row.area_total}]}/>
      <Typography component="div" sx={{fontSize:10,lineHeight:1.35,fontWeight:500,color:!occupied&&!disabled?(hasPolygon?"success.main":"warning.main"):"text.secondary"}}>{status}</Typography>
    </Stack>
  </Box>;
});

export const PlantioCard = memo(function PlantioCard({row,mode,selected,disabled,onClick}) {
  const executed=mode==="executado";
  const cropIcon=getCropIcon(row);
  const planned=plannedArea(row),actual=executedArea(row),remaining=remainingArea(row);
  const ratio=planned>0?actual/planned*100:0;
  const status=statusLabel(row);
  const statusColor=row.finalizado_plantio||row.finalizado_colheita?"success.main":isInProgress(row)?"warning.main":"text.secondary";
  const crop=[row.cultura||"Sem cultura",row.variedade||"Sem variedade"].join(" · ");
  const localGeometry=row.farmbox_update_geometry===false;
  const hasPolygon=toPath(row.map_geo_points).length>=3;
  return <ButtonBase onClick={onClick} disabled={disabled} aria-pressed={selected}
    aria-label={row.id_talhao+", "+crop+", "+status+", planejada "+formatArea(planned)+(executed?", executada "+formatArea(actual)+", falta "+formatArea(remaining):"")}
    sx={{...cardSx(selected),display:"block",alignSelf:"stretch",position:"relative",
      "&:hover":{borderColor:"primary.main"},"&.Mui-focusVisible":{outline:"2px solid",outlineColor:"primary.main",outlineOffset:1}}}>
    <Stack spacing={.5} sx={{width:"100%",minWidth:0}}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={.5}>
        <Stack direction="row" alignItems="center" spacing={.5} sx={{minWidth:0}}>
          {cropIcon&&<Box component="img" src={cropIcon} alt={row.cultura} title={row.cultura} sx={{width:20,height:20,objectFit:"contain",flexShrink:0}}/>}
          <Typography variant="body2" fontWeight={700} noWrap title={row.id_talhao}>{row.id_talhao}</Typography>
        </Stack>
        <Stack direction="row" alignItems="center" spacing={.3} sx={{flexShrink:0}}>
          {localGeometry&&<Box component="span" title="Geometria local, protegida da sincronização" sx={{display:"inline-flex",color:"text.secondary"}}><EditOutlinedIcon sx={{fontSize:12}}/></Box>}
          <Typography component="span" sx={{fontSize:10,fontWeight:600,color:statusColor,whiteSpace:"nowrap"}}>{status}</Typography>
        </Stack>
      </Stack>
      <Typography component="div" noWrap title={crop} sx={{fontSize:10,lineHeight:1.4,color:"text.secondary"}}>{crop}</Typography>
      {!hasPolygon&&<Typography component="div" sx={{fontSize:10,color:"warning.main"}}>Sem polígono</Typography>}
      <MetricCells items={executed?[
        {label:"Planejada",short:"Plan. ha",value:planned,color:"primary.main"},
        {label:"Executada",short:"Exec. ha",value:actual,color:"success.main"},
        {label:"Falta plantar",short:"Falta ha",value:remaining},
      ]:[{label:"Planejada",short:"Planejada (ha)",value:planned,color:"primary.main"}]}/>
      {executed&&<Stack direction="row" alignItems="center" spacing={.5}>
        <Box role="progressbar" aria-label="Percentual da área planejada registrada como executada" aria-valuemin={0} aria-valuemax={100}
          aria-valuenow={Math.min(100,Math.max(0,ratio))} aria-valuetext={ratio.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%"}
          sx={{flex:1,height:4,bgcolor:"action.disabledBackground",overflow:"hidden"}}>
          <Box sx={{height:"100%",width:Math.min(100,Math.max(0,ratio))+"%",bgcolor:"success.main"}}/>
        </Box>
        <Typography component="span" sx={{fontSize:9,fontWeight:600,color:"text.secondary",whiteSpace:"nowrap"}}>{ratio.toLocaleString("pt-BR",{maximumFractionDigits:1})}%</Typography>
      </Stack>}
    </Stack>
  </ButtonBase>;
});
