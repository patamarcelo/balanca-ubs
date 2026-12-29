import { useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Paper, Radio, RadioGroup, Stack, Typography } from "@mui/material";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import MapOutlined from "@mui/icons-material/MapOutlined";
import { formatArea } from "../../components/planner/geometry";

export default function RowKmlPicker({data,row,onClose,onApply,replacement=false}){
  const [selected,setSelected]=useState(data.valid.length===1?"0":"");
  return <Dialog open maxWidth="sm" fullWidth onClose={onClose}>
    <DialogTitle>Selecionar polígono do KML</DialogTitle>
    <DialogContent dividers><Stack spacing={1.5}>
      <Typography variant="body2" color="text.secondary">{data.filename} · {row?.plot?.trim()||"Novo talhão"}</Typography>
      <Alert severity="info">{replacement?"Selecione o novo contorno do talhão. O desenho e a área serão atualizados apenas na edição atual, até você salvar.":"Escolha apenas o polígono desta linha. Os demais polígonos não serão incluídos no lote. Se quiser importar todos, use a etapa Arquivos."}</Alert>
      {!!data.warnings.length&&<Alert severity="warning">
        <Typography variant="body2" fontWeight={700}>O arquivo contém ocorrências que precisam de revisão.</Typography>
        <Box sx={{maxHeight:112,overflow:"auto"}}>{data.warnings.map((warning,index)=><Typography key={index} variant="caption" display="block">{warning}</Typography>)}</Box>
      </Alert>}
      <RadioGroup value={selected} onChange={e=>setSelected(e.target.value)} aria-label="Polígonos disponíveis" sx={{gap:.75,maxHeight:300,overflowY:"auto",p:.25}}>
        {data.valid.map((polygon,index)=><Paper key={index} variant="outlined" sx={{px:1.25,py:.75,borderColor:selected===String(index)?"primary.main":"divider",bgcolor:selected===String(index)?"action.selected":"background.paper"}}>
          <FormControlLabel sx={{m:0,width:"100%","& .MuiFormControlLabel-label":{flex:1,minWidth:0}}} value={String(index)} control={<Radio size="small"/>} label={
            <Stack direction="row" gap={1} alignItems="center"><MapOutlined color="success" fontSize="small"/><Box flex={1} minWidth={0}><Typography fontWeight={650} variant="body2" sx={{overflowWrap:"anywhere"}}>{polygon.name||`Polígono ${polygon.index??index+1}`}</Typography><Typography variant="caption" color="text.secondary">Polígono {polygon.index??index+1} · {polygon.points.length} vértices</Typography></Box><Typography color="success.main" variant="body2" fontWeight={650}>{formatArea(polygon.area)}</Typography></Stack>
          }/>
        </Paper>)}
      </RadioGroup>
    </Stack></DialogContent>
    <DialogActions>
      <Button variant="outlined" color="error" startIcon={<CloseOutlined/>} onClick={onClose}>Cancelar</Button>
      <Button variant="outlined" color="success" startIcon={<CheckCircleOutline/>} disabled={selected===""} onClick={()=>onApply(data.valid[Number(selected)])}>Usar polígono</Button>
    </DialogActions>
  </Dialog>;
}
