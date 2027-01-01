import { useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputAdornment, Paper, Radio, RadioGroup, Stack, TextField, Typography } from "@mui/material";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import MapOutlined from "@mui/icons-material/MapOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { formatArea } from "../../components/planner/geometry";

export default function RowKmlPicker({data,row,onClose,onApply,replacement=false,draftReplacement=false}){
  const [selected,setSelected]=useState(data.valid.length===1?"0":"");
  const [query,setQuery]=useState("");
  // Keep the original index as the radio value: sorting is only visual.
  const entries=data.valid.map((polygon,index)=>({polygon,index,label:polygon.name||`Polígono ${polygon.index??index+1}`}))
    .sort((a,b)=>a.label.localeCompare(b.label,"pt-BR",{numeric:true,sensitivity:"base"})||a.index-b.index);
  const searchText=value=>String(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLocaleLowerCase("pt-BR");
  const term=searchText(query);
  const visibleEntries=entries.filter(({label})=>searchText(label).includes(term));
  const canApply=visibleEntries.some(({index})=>String(index)===selected);
  return <Dialog open maxWidth="sm" fullWidth onClose={onClose}
    PaperProps={{sx:{m:2,height:"92vh",maxHeight:"calc(100% - 32px)","@supports (height: 100dvh)":{height:"92dvh"}}}}>
    <DialogTitle>Selecionar polígono do KML</DialogTitle>
    <Box sx={{px:3,py:1.25,flexShrink:0}}>
      <TextField autoFocus fullWidth size="small" label="Buscar polígono" placeholder="Ex.: D07"
        value={query} onChange={e=>setQuery(e.target.value)}
        InputProps={{
          startAdornment:<InputAdornment position="start"><SearchOutlined fontSize="small" color="action"/></InputAdornment>,
          endAdornment:query?<InputAdornment position="end"><IconButton size="small" aria-label="Limpar busca" onClick={()=>setQuery("")}><CloseOutlined fontSize="small"/></IconButton></InputAdornment>:null,
        }}/>
      {term&&<Typography variant="caption" color="text.secondary" role="status" sx={{display:"block",mt:.5}}>{visibleEntries.length} de {entries.length} polígonos</Typography>}
    </Box>
    <DialogContent dividers sx={{minHeight:0,overflowY:"auto",overflowX:"hidden"}}><Stack spacing={1.5} sx={{minWidth:0}}>
      <Typography variant="body2" color="text.secondary">{data.filename} · {row?.plot?.trim()||"Novo talhão"}</Typography>
      <Alert severity="info">{draftReplacement?"Selecione apenas o novo contorno deste talhão. O nome e a área oficial informada manualmente serão preservados; a área sugerida pelo KML será atualizada.":replacement?"Selecione o novo contorno do talhão. O desenho e a área serão atualizados apenas na edição atual, até você salvar.":"Escolha apenas o polígono desta linha. Os demais polígonos não serão incluídos no lote. Se quiser importar todos, use a etapa Arquivos."}</Alert>
      {!!data.warnings.length&&<Alert severity="warning">
        <Typography variant="body2" fontWeight={700}>O arquivo contém ocorrências que precisam de revisão.</Typography>
        <Box sx={{maxHeight:112,overflow:"auto"}}>{data.warnings.map((warning,index)=><Typography key={index} variant="caption" display="block">{warning}</Typography>)}</Box>
      </Alert>}
      {!visibleEntries.length&&<Alert severity="info">Nenhum polígono encontrado.</Alert>}
      <RadioGroup value={selected} onChange={e=>setSelected(e.target.value)} aria-label="Polígonos disponíveis" sx={{display:"flex",flexFlow:"column nowrap",alignItems:"stretch",gap:.75,p:.25,minWidth:0}}>
        {visibleEntries.map(({polygon,index,label})=><Paper key={index} variant="outlined" sx={{px:1.25,py:.5,minWidth:0,borderColor:selected===String(index)?"primary.main":"divider",bgcolor:selected===String(index)?"action.selected":"background.paper"}}>
          <FormControlLabel sx={{m:0,width:"100%","& .MuiFormControlLabel-label":{flex:1,minWidth:0}}} value={String(index)} control={<Radio size="small"/>} label={
            <Stack direction="row" gap={1} alignItems="center"><MapOutlined color="success" fontSize="small"/><Box flex={1} minWidth={0}><Typography fontWeight={650} variant="body2" sx={{overflowWrap:"anywhere"}}>{label}</Typography><Typography variant="caption" color="text.secondary">Polígono {polygon.index??index+1} · {polygon.points.length} vértices</Typography></Box><Typography color="success.main" variant="body2" fontWeight={650} sx={{whiteSpace:"nowrap",flexShrink:0}}>{formatArea(polygon.area)}</Typography></Stack>
          }/>
        </Paper>)}
      </RadioGroup>
    </Stack></DialogContent>
    <DialogActions>
      <Button variant="outlined" color="error" startIcon={<CloseOutlined/>} onClick={onClose}>Cancelar</Button>
      <Button variant="outlined" color="success" startIcon={<CheckCircleOutline/>} disabled={!canApply} onClick={()=>onApply(data.valid[Number(selected)])}>Usar polígono</Button>
    </DialogActions>
  </Dialog>;
}
