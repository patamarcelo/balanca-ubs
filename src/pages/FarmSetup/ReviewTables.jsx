import { useEffect, useMemo, useState } from "react";
import { Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Tooltip, Typography } from "@mui/material";
import AgricultureOutlined from "@mui/icons-material/AgricultureOutlined";
import LayersOutlined from "@mui/icons-material/LayersOutlined";
import AddRounded from "@mui/icons-material/AddRounded";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import DriveFileMoveOutlined from "@mui/icons-material/DriveFileMoveOutlined";
import MapOutlined from "@mui/icons-material/MapOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import StraightenOutlined from "@mui/icons-material/StraightenOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import FormatListNumberedOutlined from "@mui/icons-material/FormatListNumberedOutlined";
import { formatArea } from "../../components/planner/geometry";
import { matchName } from "./imports";
import { reviewKey, sequencePlotNames } from "./reviewGroups";
import { setupPanelSx, setupIconSx } from "./theme";

const fieldSx={
  "& .MuiOutlinedInput-root":{height:40,minHeight:40,fontSize:14},
  "& .MuiOutlinedInput-input":{py:"9px",px:"12px"},
};
const actionSx={border:"1px solid",borderColor:"divider",borderRadius:1,bgcolor:"#fff"};
const countPlots=rows=>rows.filter(row=>row.plot?.trim()).length;
const plotArea=rows=>rows.reduce((sum,row)=>sum+(Number(String(row.area??"").replace(",","."))||0),0);
const hasMap=row=>!!row.points?.length;

function CodeInfo({label,code,codes,canEdit,onEdit}){
  return <Stack direction="row" alignItems="center" flexWrap="wrap" gap={.5}>
    <Chip label={codes.length>1?"Códigos divergentes":code?label+" "+code:"Código automático"} color={codes.length>1?"warning":"default"}/>
    {canEdit&&<Tooltip title={"Editar "+label.toLowerCase()}><IconButton aria-label={"Editar "+label.toLowerCase()} size="small" color="primary" onClick={onEdit}><EditOutlined fontSize="small"/></IconButton></Tooltip>}
    {codes.length>1&&<Typography variant="caption" color="warning.main">{codes.join(" / ")}</Typography>}
  </Stack>;
}

function CodeDialog({info,onClose,onSave}){
  const [value,setValue]=useState(info.code);
  return <Dialog open fullWidth maxWidth="xs" onClose={onClose}>
    <DialogTitle>Editar {info.label.toLowerCase()}</DialogTitle>
    <DialogContent dividers><Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">{info.name}</Typography>
      {info.codes.length>1&&<Alert severity="warning">Códigos informados: {info.codes.join(" / ")}. Defina o código que deve ser utilizado em toda a seção.</Alert>}
      <TextField autoFocus label={info.label} value={value} disabled={info.locked} onChange={e=>setValue(e.target.value)} helperText={info.locked?"Código já definido na estrutura ou no cadastro.":"Deixe vazio para o backend sugerir."}/>
    </Stack></DialogContent>
    <DialogActions><Button variant="outlined" color="error" onClick={onClose}>Cancelar</Button><Button variant="outlined" color="success" onClick={()=>onSave(value.trim())}>Aplicar código</Button></DialogActions>
  </Dialog>;
}

function DestinationDialog({dialog,groups,catalog,onClose,onApply}){
  const initialFarm=dialog.farm||"";
  const [farm,setFarm]=useState(initialFarm);
  const [project,setProject]=useState("");
  const draftFarm=groups.find(f=>matchName(f.name)===matchName(farm));
  const knownFarm=catalog.find(f=>matchName(f.name)===matchName(farm));
  const draftProject=draftFarm?.projects.find(p=>matchName(p.name)===matchName(project));
  const knownProject=knownFarm?.projects.find(p=>matchName(p.name)===matchName(project));
  const farmNames=[...new Set([...groups.map(f=>f.name),...catalog.map(f=>f.name)])];
  const projectNames=[...new Set([...(draftFarm?.projects.map(p=>p.name)||[]),...(knownFarm?.projects.map(p=>p.name)||[])])];
  const changeFarm=value=>{if(matchName(value)!==matchName(farm))setProject("");setFarm(value||"");};
  const duplicate=dialog.mode==="create"&&!!draftProject;
  const valid=farm.trim()&&project.trim()&&!duplicate;
  return <Dialog open maxWidth="sm" fullWidth onClose={onClose}>
    <DialogTitle>{dialog.mode==="create"?"Adicionar projeto à revisão":`Mover ${dialog.keys.length} talhão(ões)`}</DialogTitle>
    <DialogContent dividers><Stack spacing={2}>
      <Typography color="text.secondary" variant="body2">{dialog.mode==="create"?"Defina a fazenda e o projeto para abrir uma nova seção, mesmo que ainda não tenha talhões.":"Selecione o novo destino. Os nomes dos talhões, as áreas oficiais e os mapas serão mantidos."}</Typography>
      <Autocomplete freeSolo options={farmNames} value={farm} onChange={(_,v)=>changeFarm(v)} onInputChange={(_,v,reason)=>{if(reason==="input")changeFarm(v);}} renderInput={params=><TextField {...params} label="Fazenda de destino"/>}/>
      <Autocomplete freeSolo options={projectNames} value={project} onChange={(_,v)=>setProject(v||"")} onInputChange={(_,v,reason)=>{if(reason==="input")setProject(v);}} renderInput={params=><TextField {...params} label="Projeto de destino" error={duplicate} helperText={duplicate?"Este projeto já possui uma seção.":undefined}/>}/>
      {draftProject?.codes.length>1||draftFarm?.codes.length>1?<Alert severity="warning">O destino possui códigos divergentes. Corrija-os na respectiva seção antes da validação final.</Alert>:null}
    </Stack></DialogContent>
    <DialogActions><Button variant="outlined" color="error" onClick={onClose}>Cancelar</Button><Button variant="outlined" color="success" disabled={!valid} startIcon={dialog.mode==="create"?<AddRounded/>:<DriveFileMoveOutlined/>} onClick={()=>onApply({
      farm: draftFarm?.name||knownFarm?.name||farm.trim(),farm_code: draftFarm?.code||String(knownFarm?.code??""),
      project: draftProject?.name||knownProject?.name||project.trim(),project_code: draftProject?.code||String(knownProject?.code??""),
    })}>{dialog.mode==="create"?"Adicionar projeto":"Mover talhões"}</Button></DialogActions>
  </Dialog>;
}

function PlotTable({rows,pending=false,allRows,selected,checked,onCheck,onSelect,onChange,onRemove,onMove,onAttach,sequenceNames,busy,uploadingRow,rowKmlErrors,onImportKml}){
  const [page,setPage]=useState(0), [size,setSize]=useState(10);
  const selectedIndex=rows.findIndex(r=>r.key===selected);
  useEffect(()=>{if(selectedIndex>=0)setPage(Math.floor(selectedIndex/size));},[selectedIndex,size]);
  const currentPage=Math.min(page,Math.max(0,Math.ceil(rows.length/size)-1));
  const visible=rows.slice(currentPage*size,currentPage*size+size);
  const allChecked=visible.length>0&&visible.every(row=>checked.includes(row.key));
  const someChecked=visible.some(row=>checked.includes(row.key));
  return <>
    <TableContainer sx={{overflowX:"auto"}}>
      <Table size="small" sx={{minWidth:pending?830:690,tableLayout:"fixed"}}>
        <colgroup><col style={{width:44}}/><col style={{width:pending?"25%":"36%"}}/><col style={{width:166}}/><col/><col style={{width:136}}/></colgroup>
        <TableHead><TableRow>
          <TableCell padding="checkbox"><Checkbox disabled={busy} size="small" inputProps={{"aria-label":"Selecionar linhas da página"}} checked={allChecked} indeterminate={!allChecked&&someChecked} onChange={e=>onCheck(visible.map(r=>r.key),e.target.checked)}/></TableCell>
          <TableCell>Talhão</TableCell><TableCell align="right">Área oficial (ha)</TableCell><TableCell>Geometria / origem</TableCell><TableCell align="center">Ações</TableCell>
        </TableRow></TableHead>
        <TableBody>{visible.map(row=>{
          const candidates=hasMap(row)&&!row.directGeometry&&!row.source?.startsWith("Excel")?allRows.filter(r=>r.key!==row.key&&r.plot?.trim()&&!hasMap(r)&&r.farm?.trim()&&r.project?.trim()&&(pending||reviewKey(r.farm,r.project)===reviewKey(row.farm,row.project))):[];
          return <TableRow key={row.key} hover selected={selected===row.key}>
            <TableCell padding="checkbox"><Checkbox disabled={busy} size="small" inputProps={{"aria-label":"Selecionar linha"}} checked={checked.includes(row.key)} onChange={e=>onCheck([row.key],e.target.checked)}/></TableCell>
            <TableCell>
              <TextField disabled={busy} fullWidth size="small" autoFocus={selected===row.key&&row.source==="Manual"&&!row.plot} placeholder="Nome do talhão" inputProps={{"aria-label":"Talhão"}} value={row.plot??""} onChange={e=>onChange(row.key,"plot",e.target.value)}
                InputProps={sequenceNames?.has(row.key)?{endAdornment:<InputAdornment position="end"><Chip size="small" color="primary" variant="outlined" label={`Novo: ${sequenceNames.get(row.key)}`}/></InputAdornment>}:undefined} sx={fieldSx}/>
            </TableCell>
            <TableCell>
              <TextField disabled={busy} fullWidth size="small" placeholder="0,00" value={row.area??""} onChange={e=>onChange(row.key,"area",e.target.value)} inputProps={{"aria-label":"Área oficial",inputMode:"decimal",style:{textAlign:"right",fontVariantNumeric:"tabular-nums"}}}
                InputProps={{endAdornment:<InputAdornment position="end"><Typography variant="caption" color="text.secondary">ha</Typography></InputAdornment>}} sx={fieldSx}/>
            </TableCell>
            <TableCell>
              <Stack spacing={.5} alignItems="flex-start">
                <Stack direction="row" gap={.75} alignItems="center" flexWrap="wrap">
                  <Chip variant="outlined" size="small" color={hasMap(row)?"success":"default"} icon={hasMap(row)?<CheckCircleOutline/>:<MapOutlined/>} label={hasMap(row)?formatArea(row.geometricArea):"Sem mapa"}/>
                  {row.areaSuggested&&<Typography variant="caption" color="primary.main" fontWeight={600}>Área sugerida pelo KML</Typography>}
                  <Button component="label" variant="outlined" color={hasMap(row)?"warning":"primary"} size="small" disabled={busy} startIcon={uploadingRow===row.key?<CircularProgress size={15} color="inherit"/>:<UploadFileOutlined fontSize="small"/>}
                    sx={{minHeight:28,px:1,py:.25,fontSize:12}}>
                    {uploadingRow===row.key?"Importando...":hasMap(row)?"Substituir KML":"Importar KML"}
                    <input hidden type="file" accept=".kml" aria-label={hasMap(row)?"Substituir KML do talhão":"Importar KML do talhão"} disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)onImportKml(row.key,file);}}/>
                  </Button>
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{overflowWrap:"anywhere",lineHeight:1.45}}>{row.source}</Typography>
                {pending&&<Typography variant="caption" color="text.secondary">{[row.farm,row.project].filter(Boolean).join(" / ")||"Sem fazenda e projeto"}</Typography>}
                {!!rowKmlErrors?.[row.key]&&<Typography role="alert" variant="caption" color="error.main" sx={{overflowWrap:"anywhere"}}>{rowKmlErrors[row.key]}</Typography>}
                {row.matchWarning&&<Typography variant="caption" color="warning.main" sx={{overflowWrap:"anywhere"}}>{row.matchWarning}</Typography>}
                {!!candidates.length&&<TextField disabled={busy} select label="Associar geometria" value="" size="small" fullWidth onChange={e=>onAttach(row.key,e.target.value)} sx={{maxWidth:340,mt:.5}}>
                  {candidates.map(r=><MenuItem key={r.key} value={r.key}>{pending?`${r.farm} / ${r.project} / `:""}{r.plot}</MenuItem>)}
                </TextField>}
              </Stack>
            </TableCell>
            <TableCell align="center">
              <Stack direction="row" justifyContent="center" spacing={.5}>
                <Tooltip title="Localizar no mapa"><span><IconButton size="small" aria-label="Localizar no mapa" color="success" onClick={()=>onSelect(row.key)} disabled={busy||!hasMap(row)} sx={actionSx}><MapOutlined fontSize="small"/></IconButton></span></Tooltip>
                <Tooltip title="Mover para outro projeto"><IconButton size="small" aria-label="Mover talhão" disabled={busy} color="primary" onClick={()=>onMove([row.key],row.farm)} sx={actionSx}><DriveFileMoveOutlined fontSize="small"/></IconButton></Tooltip>
                <Tooltip title="Remover talhão da revisão"><IconButton size="small" aria-label="Remover linha" disabled={busy} color="error" onClick={()=>onRemove(row.key)} sx={actionSx}><DeleteOutline fontSize="small"/></IconButton></Tooltip>
              </Stack>
            </TableCell>
          </TableRow>;
        })}</TableBody>
      </Table>
    </TableContainer>
    {rows.length>10&&<TablePagination component="div" count={rows.length} page={currentPage} rowsPerPage={size} rowsPerPageOptions={[10,25,50]} onPageChange={(_,p)=>setPage(p)} onRowsPerPageChange={e=>{setSize(Number(e.target.value));setPage(0);}} labelRowsPerPage="Linhas por página" labelDisplayedRows={({from,to,count})=>`${from}–${to} de ${count}`}/>}
  </>;
}

function ProjectSection({project,group,tableProps,onAdd,onMove,onCheck,onEditCode,onRename,limitReached}){
  const [prefix,setPrefix]=useState(""),[start,setStart]=useState("1"),[digits,setDigits]=useState("2");
  const checkedKeys=project.rows.filter(row=>tableProps.checked.includes(row.key)).map(r=>r.key);
  const sequence=sequencePlotNames(project.rows,checkedKeys,{prefix,start,digits,projectCode:project.code});
  const sequenceNames=new Map(sequence.changes.map(c=>[c.key,c.plot]));
  const plots=countPlots(project.rows), mapped=project.rows.filter(hasMap).length;
  return <Paper component="section" aria-label={project.name} variant="outlined" sx={{borderColor:"#dce4ed",borderRadius:1.5,overflow:"hidden"}}>
    <Stack direction={{xs:"column",lg:"row"}} gap={1.5} justifyContent="space-between" alignItems={{xs:"stretch",lg:"center"}} sx={{p:1.5,bgcolor:"#fff",borderBottom:"1px solid #e4ebf3"}}>
      <Stack direction="row" gap={1} alignItems="flex-start" minWidth={0}>
        <Box sx={{...setupIconSx,bgcolor:"#edf5ee",borderColor:"#d5e6d7",color:"#278449"}}><LayersOutlined fontSize="small"/></Box>
        <Box minWidth={0}><Typography fontWeight={750} fontSize={15} sx={{overflowWrap:"anywhere"}}>{project.name}</Typography>
          <Stack direction="row" gap={.75} alignItems="center" flexWrap="wrap" mt={.5}>
            <Chip size="small" label={plots?`${plots} talhão(ões)`:"Sem talhões neste lote"} color={plots?"primary":"default"}/>
            {!!project.rows.length&&<><Chip icon={<StraightenOutlined/>} label={formatArea(plotArea(project.rows))}/><Chip color={mapped?"success":"default"} icon={<MapOutlined/>} label={`${mapped} com mapa`}/></>}
            <CodeInfo label="Código projeto" code={project.code} codes={project.codes} canEdit={!tableProps.busy&&((!project.defined&&!project.existing)||project.codes.length>1)} onEdit={onEditCode}/>
          </Stack>
        </Box>
      </Stack>
      <Stack direction="row" gap={.75} flexWrap="wrap" alignItems="center">
        {!!checkedKeys.length&&<Button variant="outlined" startIcon={<DriveFileMoveOutlined/>} disabled={tableProps.busy} onClick={()=>onMove(checkedKeys,group.name)}>Mover {checkedKeys.length} selecionados</Button>}
        <Button variant="outlined" startIcon={<AddRounded/>} onClick={()=>onAdd(project.destination)} disabled={limitReached||tableProps.busy}>Adicionar talhão</Button>
      </Stack>
    </Stack>
    {!!checkedKeys.length&&<Box sx={{p:1.5,bgcolor:"#f1f6fc",borderBottom:"1px solid #dce4ed"}}>
      <Stack direction={{xs:"column",sm:"row"}} gap={1} justifyContent="space-between" alignItems={{xs:"stretch",sm:"center"}} mb={1.25}>
        <Stack direction="row" alignItems="center" gap={1}><FormatListNumberedOutlined color="primary" fontSize="small"/><Box><Typography fontSize={14} fontWeight={750}>Padronizar nomes em lote</Typography><Typography variant="caption" color="text.secondary">{checkedKeys.length} selecionado(s) na ordem da tabela</Typography></Box></Stack>
        <Stack direction="row" gap={.5} flexWrap="wrap">
          {checkedKeys.length<project.rows.length&&<Button variant="outlined" size="small" disabled={tableProps.busy} onClick={()=>onCheck(project.rows.map(r=>r.key),true)}>Selecionar todos ({project.rows.length})</Button>}
          <Button variant="outlined" size="small" color="secondary" disabled={tableProps.busy} onClick={()=>onCheck(checkedKeys,false)}>Limpar seleção</Button>
        </Stack>
      </Stack>
      <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr 1fr",md:"minmax(100px, 1fr) 120px 110px minmax(140px, 1fr) auto"},gap:1.25,alignItems:"center"}}>
        <TextField disabled={tableProps.busy} label="Prefixo" placeholder="Ex.: TL" value={prefix} onChange={e=>setPrefix(e.target.value.toLocaleUpperCase("pt-BR"))} fullWidth size="small" sx={{...fieldSx,"& .MuiInputLabel-root":{bgcolor:"#f1f6fc",px:.25}}} InputLabelProps={{shrink:true}}/>
        <TextField disabled={tableProps.busy} label="Número inicial" value={start} onChange={e=>setStart(e.target.value)} fullWidth size="small" inputProps={{inputMode:"numeric"}} sx={fieldSx}/>
        <TextField disabled={tableProps.busy} select label="Dígitos" value={digits} onChange={e=>setDigits(e.target.value)} fullWidth size="small" sx={fieldSx}>{[1,2,3,4,5,6].map(n=><MenuItem key={n} value={String(n)}>{n}</MenuItem>)}</TextField>
        <Box sx={{minWidth:0,px:.5}}><Typography variant="caption" color="text.secondary" display="block">Prévia da sequência</Typography><Typography color={sequence.error?"warning.main":"primary.main"} fontSize={14} fontWeight={750} sx={{overflowWrap:"anywhere"}}>{sequence.changes.length?(sequence.changes.length===1?sequence.changes[0].plot:`${sequence.changes[0].plot} – ${sequence.changes[sequence.changes.length-1].plot}`):"—"}</Typography></Box>
        <Button variant="outlined" startIcon={<CheckCircleOutline/>} disabled={tableProps.busy||!!sequence.error} onClick={()=>{onRename(sequence.changes);onCheck(checkedKeys,false);}} sx={{height:40,gridColumn:{xs:"1 / -1",md:"auto"}}}>Aplicar sequência</Button>
      </Box>
      {!!sequence.error&&<Alert severity="warning" sx={{mt:1}}>{sequence.error}</Alert>}
    </Box>}
    {!!project.rows.length?<PlotTable {...tableProps} rows={project.rows} sequenceNames={sequence.error?undefined:sequenceNames}/>:<Stack direction="row" gap={1} alignItems="center" sx={{px:2,py:1.75,bgcolor:"#f8fafc"}}><MapOutlined color="disabled" fontSize="small"/><Typography variant="body2" color="text.secondary">Ainda sem talhões. Você pode cadastrá-los agora ou em outro momento.</Typography></Stack>}
  </Paper>;
}

export default function ReviewTables({groups,pending,rows,selected,catalog,onSelect,onChange,onAdd,onRemove,onAssign,onCreate,onCodeChange,onAttach,onRename,busy=false,uploadingRow=null,rowKmlErrors={},onImportKml}){
  const [checked,setChecked]=useState([]), [dialog,setDialog]=useState(null), [codeDialog,setCodeDialog]=useState(null);
  const keys=useMemo(()=>new Set(rows.map(r=>r.key)),[rows]);
  useEffect(()=>setChecked(old=>{const live=old.filter(k=>keys.has(k));return live.length===old.length?old:live;}),[keys]);
  const onCheck=(ids,value)=>setChecked(old=>value?[...new Set([...old,...ids])]:old.filter(k=>!ids.includes(k)));
  const selectedFor=rows=>rows.filter(row=>checked.includes(row.key)).map(r=>r.key);
  const onMove=(keys,farm)=>setDialog({mode:"move",keys,farm});
  const tableProps={allRows:rows,selected,checked,onCheck,onSelect,onChange,onRemove,onMove,onAttach,busy,uploadingRow,rowKmlErrors,onImportKml};
  return <Stack spacing={2}>
    <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
      <Typography fontWeight={750}>Talhões por projeto</Typography>
      {!groups.length&&<Button variant="outlined" startIcon={<AddRounded/>} onClick={()=>setDialog({mode:"create"})} disabled={busy||rows.length>=1000}>Adicionar projeto</Button>}
    </Stack>
    {!!pending.length&&<Paper component="section" aria-label="Talhões sem destino" variant="outlined" sx={{...setupPanelSx,borderColor:"#e1bb7b",overflow:"hidden"}}>
      <Stack direction={{xs:"column",sm:"row"}} gap={1.5} alignItems={{xs:"stretch",sm:"center"}} justifyContent="space-between" sx={{p:1.75,bgcolor:"#fff7e9"}}>
        <Stack direction="row" alignItems="center" gap={1}><WarningAmberOutlined color="warning"/><Box><Typography fontWeight={750}>Talhões sem destino</Typography><Typography variant="caption" color="text.secondary">{pending.length} linha(s) precisam de fazenda e projeto.</Typography></Box></Stack>
        <Button variant="outlined" color="warning" startIcon={<DriveFileMoveOutlined/>} disabled={busy} onClick={()=>onMove(selectedFor(pending).length?selectedFor(pending):pending.map(r=>r.key),pending.every(r=>matchName(r.farm)===matchName(pending[0].farm))?pending[0].farm:"")}>{selectedFor(pending).length?`Atribuir ${selectedFor(pending).length} selecionados`:"Atribuir todos"}</Button>
      </Stack>
      <PlotTable {...tableProps} rows={pending} pending/>
    </Paper>}
    {groups.map(group=><Paper component="section" aria-label={group.name} variant="outlined" key={group.key} sx={{...setupPanelSx,overflow:"hidden"}}>
      <Stack direction={{xs:"column",sm:"row"}} gap={1.5} alignItems={{xs:"stretch",sm:"center"}} justifyContent="space-between" sx={{p:2,bgcolor:"#edf3f9",borderBottom:"1px solid #dce4ed"}}>
        <Stack direction="row" gap={1.25} alignItems="center"><Box sx={{...setupIconSx,bgcolor:"#fff"}}><AgricultureOutlined color="primary"/></Box><Box><Typography fontSize={16} fontWeight={750}>{group.name}</Typography><Typography variant="caption" color="text.secondary">{group.projects.length} projeto(s) · {group.projects.reduce((n,p)=>n+countPlots(p.rows),0)} talhão(ões)</Typography></Box></Stack>
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <CodeInfo label="Código fazenda" code={group.code} codes={group.codes} canEdit={!busy&&((!group.defined&&!group.existing)||group.codes.length>1)} onEdit={()=>setCodeDialog({kind:"farm",name:group.name,label:"Código fazenda",code:group.defined?group.declaredCode:group.code,codes:group.codes,locked:group.defined||!!group.existing,group})}/>
          <Button variant="outlined" startIcon={<AddRounded/>} onClick={()=>setDialog({mode:"create",farm:group.name})} disabled={busy||rows.length>=1000}>Adicionar projeto</Button>
        </Stack>
      </Stack>
      <Stack spacing={1.5} sx={{p:{xs:1,sm:1.75}}}>
        {!group.projects.length&&<Alert severity="info">Fazenda sem projetos. Adicione um projeto quando estiver pronto.</Alert>}
        {group.projects.map(project=><ProjectSection key={project.key} group={group} project={project} tableProps={tableProps}
          onAdd={onAdd} onMove={onMove} onCheck={onCheck} onRename={onRename} limitReached={rows.length>=1000}
          onEditCode={()=>setCodeDialog({kind:"project",name:project.name,label:"Código projeto",code:project.defined?project.declaredCode:project.code,codes:project.codes,locked:project.defined||!!project.existing,group,project})}/>)}
      </Stack>
    </Paper>)}
    {!groups.length&&!pending.length&&<Alert severity="info">Adicione uma fazenda e um projeto para começar a incluir talhões.</Alert>}
    {dialog&&<DestinationDialog dialog={dialog} groups={groups} catalog={catalog} onClose={()=>setDialog(null)} onApply={destination=>{
      if(dialog.mode==="create")onCreate(destination);else{onAssign(dialog.keys,destination);onCheck(dialog.keys,false);}setDialog(null);
    }}/>}
    {codeDialog&&<CodeDialog info={codeDialog} onClose={()=>setCodeDialog(null)} onSave={value=>{onCodeChange(codeDialog,value);setCodeDialog(null);}}/>}
  </Stack>;
}
