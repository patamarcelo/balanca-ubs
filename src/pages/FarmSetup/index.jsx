import { useCallback, useEffect, useMemo, useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, IconButton, MenuItem, Paper, Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography, ThemeProvider, InputAdornment } from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import ExpandMore from "@mui/icons-material/ExpandMore";
import EditOutlined from "@mui/icons-material/EditOutlined";
import AgricultureOutlined from "@mui/icons-material/AgricultureOutlined";
import LayersOutlined from "@mui/icons-material/LayersOutlined";
import MapOutlined from "@mui/icons-material/MapOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { farmSetupTheme, setupPanelSx, setupIconSx } from "./theme";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import { farmSetupApi } from "./api";
import Wizard from "./Wizard";
import PolygonKmlImport from "./PolygonKmlImport";
import PreviewMap from "./PreviewMap";
import { formatArea } from "../../components/planner/geometry";
import { farmErrorMessage } from "../../services/farmRequestPolicy";

const configFields={
  farm:[["capacidade_plantio_ha_dia","Capacidade de plantio (ha/dia)","int"],["responsavel_farmbox_id","Responsável FarmBox","manager"],["encarregado_farmbox_id","Encarregado FarmBox","manager"],["observacao","Observações","text"]],
  project:[["capacidade_plantio_ha_dia","Capacidade de plantio (ha/dia)","int"],["quantidade_area_produtiva","Área produtiva (ha)","decimal"],["quantidade_area_total","Área total (ha)","decimal"],["quantidade_area_carr","Área de carreadores (ha)","decimal"],["farmbox_enabled","Aplicações gerenciadas pelo FarmBox","bool"],["farm_applicacoes_enabled","Aplicações gerenciadas pelo FarmAplicações","bool"],["id_farmbox","ID FarmBox","int"],["storage_id_farmbox","ID do estoque FarmBox","int"],["protheus_enabled","Habilitar abertura de Pré-ST","bool"],["protheus_filial","Filial Protheus","text"],["protheus_armazem","Armazém Protheus","text"],["observacao","Observações","text"]],
  plot:[["area_total","Área oficial do talhão (ha)","decimal"],["modulo","Módulo","text"],["observacao","Observações","text"]],
};
const statsLabels={farms_created:"Fazendas",projects_created:"Projetos",plots_created:"Talhões novos",geometry_added:"Geometrias",preserved:"Preservados",plantings_synced:"Plantios sincronizados",without_geometry:"Sem mapa"};

function ConfigDialog({kind,item,managers,onClose,onSaved}){
  const [values,setValues]=useState(Object.fromEntries(configFields[kind].filter(([key])=>!(item.derived&&key==="area_total")).map(([key,,type])=>[key,item[key]??(type==="bool"?false:"")])));
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const [imported,setImported]=useState(null);
  const applyImported=polygon=>{
    setImported(polygon);
    setValues(old=>({...old,area_total:Number(polygon.area).toFixed(2)}));
  };
  const discardImported=()=>{
    setImported(null);
    setValues(old=>({...old,area_total:item.area_total??""}));
  };
  async function save(){
    setBusy(true);setError("");
    try{
      const changed={};
      for(const [key,label,type] of configFields[kind].filter(([key])=>!(item.derived&&key==="area_total"))){
        const value=values[key];
        let parsed=value;
        if(type==="int"||type==="manager"){
          if(value==="")parsed=null;
          else if(!/^\d+$/.test(String(value)))throw new Error(`${label}: informe um inteiro válido.`);
          else parsed=Number(value);
        }else if(type==="decimal"){
          parsed=value===""?null:String(value).replace(",",".");
          if(parsed!==null&&(!/^\d+(\.\d{1,2})?$/.test(parsed)))throw new Error(`${label}: informe uma área válida.`);
        }
        if(String(parsed??"")!==String(item[key]??""))changed[key]=parsed;
      }
      if(imported)changed.map_geo_points=imported.points;
      if(!Object.keys(changed).length){onClose();return;}
      await farmSetupApi.edit(kind,item.id,{version:item.version,values:changed});onSaved();
    }catch(e){setError(farmErrorMessage(e,e.message));}finally{setBusy(false);}
  }
  return <Dialog open fullWidth maxWidth="sm" onClose={busy?undefined:onClose}><DialogTitle>Configurações · {item.name}</DialogTitle><DialogContent dividers>
    {error&&<Alert severity="error" sx={{mb:2}}>{error}</Alert>}
    <Alert severity="info" sx={{mb:2}}>Nome e código interno são protegidos. Corrigir a área oficial de um talhão aqui não altera áreas de plantio existentes.</Alert>
    {kind==="plot"&&<Stack spacing={1.25} mb={2}>
      <Stack direction="row" flexWrap="wrap" gap={.75}>
        <Chip size="small" color={item.base&&!item.derived?"success":"default"} label={item.base?"Parte do mapa base":"Fora do mapa base"}/>
        {item.derived&&<Chip size="small" label="Derivado"/>}
        <Chip size="small" color={item.has_geometry?"success":"warning"} label={item.has_geometry?"Geometria cadastrada":"Sem geometria"}/>
      </Stack>
      {!item.derived?<PolygonKmlImport upload={file=>farmSetupApi.kml([file])} plotName={item.name} onApply={applyImported}
        errorMessage={e=>farmErrorMessage(e,e.message)} disabled={busy}/>:<Alert severity="info">O contorno dos talhões derivados é gerenciado pelo Planner.</Alert>}
      {imported&&<>
        <Alert severity="info">Novo contorno: {imported.name||"Polígono "+imported.index} · {imported.points.length} vértices. Área anterior: {formatArea(item.area_total)} · sugerida: {formatArea(imported.area)}. Revise a área oficial antes de salvar.</Alert>
        <PreviewMap rows={[{key:1,plot:item.name,points:imported.points,geometricCenter:imported.center}]} selected={1} onSelect={()=>{}}/>
        <Button size="small" color="warning" onClick={discardImported} disabled={busy}>Descartar novo contorno</Button>
      </>}
    </Stack>}
    <Stack spacing={2}>{configFields[kind].filter(([key])=>!(item.derived&&key==="area_total")).map(([key,label,type])=>type==="bool"?<FormControlLabel key={key} control={<Switch checked={values[key]===true} onChange={e=>setValues(old=>({...old,[key]:e.target.checked}))}/>} label={label}/>:type==="manager"?<TextField key={key} select label={label} value={values[key]} onChange={e=>setValues(old=>({...old,[key]:e.target.value}))}><MenuItem value="">Não atribuído</MenuItem>{values[key]!==""&&!managers.some(m=>m.id===Number(values[key]))&&<MenuItem value={values[key]}>Responsável atual (inativo)</MenuItem>}{managers.map(m=><MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}</TextField>:<TextField key={key} label={label} value={values[key]} onChange={e=>setValues(old=>({...old,[key]:e.target.value}))} multiline={key==="observacao"} minRows={key==="observacao"?2:undefined} fullWidth/>)}</Stack>
    </DialogContent><DialogActions><Button variant="outlined" color="error" onClick={onClose} disabled={busy}>Cancelar</Button><Button variant="outlined" color="success" onClick={save} disabled={busy}>{busy?"Salvando...":"Salvar"}</Button></DialogActions></Dialog>;
}

function ProjectItem({farm,project,onNew,onEdit,revision}){
  const [open,setOpen]=useState(false),[plots,setPlots]=useState(null),[error,setError]=useState("");
  useEffect(()=>{
    if(!open)return;
    let active=true;setPlots(null);setError("");
    farmSetupApi.plots(project.id).then(r=>{if(active)setPlots(r.plots);}).catch(e=>{if(active)setError(farmErrorMessage(e,e.message));});
    return()=>{active=false;};
  },[open,project.id,revision]);
  return <Accordion expanded={open} onChange={(_,value)=>setOpen(value)} disableGutters variant="outlined" elevation={0} sx={{...setupPanelSx,boxShadow:"none",mb:1}}>
    <AccordionSummary expandIcon={<ExpandMore/>}><Stack direction={{xs:"column",sm:"row"}} gap={1} alignItems={{xs:"start",sm:"center"}} width="100%" pr={1}>
      <Stack flex={1} direction="row" alignItems="center" gap={1}><LayersOutlined color="primary" fontSize="small"/><Box><Typography fontSize={14} fontWeight={700}>{project.name}</Typography><Typography variant="caption" color="text.secondary">Código {project.code}</Typography></Box></Stack>
      <Chip size="small" label={project.plots?`${project.plots} talhões base`:"Sem talhões"}/><Chip size="small" label={formatArea(project.area)}/>{project.missing>0&&<Chip size="small" color="warning" label={`${project.missing} sem mapa`}/>}
    </Stack></AccordionSummary>
    <AccordionDetails>
      <Stack direction="row" flexWrap="wrap" gap={1} mb={2}><Button size="small" variant="outlined" startIcon={<AddRounded/>} onClick={()=>onNew({farm:farm.name,farm_code:String(farm.code),project:project.name,project_code:String(project.code)})}>Importar talhões</Button><Button size="small" startIcon={<EditOutlined/>} onClick={()=>onEdit("project",project)}>Configurações</Button>{project.farmbox_enabled&&<Chip size="small" color="primary" label="FarmBox"/>}{project.farm_applicacoes_enabled&&<Chip size="small" color="success" label="FarmAplicações"/>}</Stack>
      {error?<Alert severity="error">{error}</Alert>:plots===null?<Box textAlign="center" p={2}><CircularProgress size={24}/></Box>:!plots.length?<Alert severity="info">Projeto cadastrado, ainda sem talhões. Use Importar talhões quando receber os arquivos ou as áreas oficiais.</Alert>:<TableContainer sx={{maxHeight:420}}><Table stickyHeader size="small"><TableHead><TableRow><TableCell>Talhão</TableCell><TableCell>Área oficial</TableCell><TableCell>Mapa</TableCell><TableCell>Tipo</TableCell><TableCell align="right">Configurar</TableCell></TableRow></TableHead><TableBody>{plots.map(t=><TableRow key={t.id}><TableCell>{t.name}</TableCell><TableCell>{formatArea(t.area)}</TableCell><TableCell><Chip size="small" color={t.has_geometry?"success":"warning"} label={t.has_geometry?"Cadastrado":"Pendente"}/></TableCell><TableCell>{t.derived?"Derivado":t.base?"Base":"Fora do mapa base"}</TableCell><TableCell align="right"><IconButton size="small" aria-label={`Configurar ${t.name}`} onClick={()=>onEdit("plot",t)}><EditOutlined fontSize="small"/></IconButton></TableCell></TableRow>)}</TableBody></Table></TableContainer>}
    </AccordionDetails>
  </Accordion>;
}

function History({onClose,revision}){
  const [events,setEvents]=useState(null),[error,setError]=useState("");
  useEffect(()=>{let active=true;farmSetupApi.history().then(r=>{if(active)setEvents(r.events);}).catch(e=>{if(active)setError(farmErrorMessage(e,e.message));});return()=>{active=false;};},[revision]);
  return <Dialog open fullWidth maxWidth="md" onClose={onClose}><DialogTitle>Histórico de operações</DialogTitle><DialogContent dividers>
    {error?<Alert severity="error">{error}</Alert>:events===null?<CircularProgress size={24}/>:!events.length?<Typography color="text.secondary">Nenhuma operação registrada.</Typography>:<Stack divider={<Divider/>} spacing={2}>{events.map(e=><Box key={e.id}>
      <Stack direction="row" alignItems="center" justifyContent="space-between"><Typography fontWeight={700}>{e.operation==="import"?"Importação / cadastro":"Edição de configurações"}</Typography><Typography variant="caption" color="text.secondary">{new Date(e.created_at).toLocaleString("pt-BR")}</Typography></Stack>
      <Typography variant="body2" color="text.secondary">{e.actor}</Typography>
      {e.summary.stats&&<Stack direction="row" flexWrap="wrap" gap={.5} mt={1}>{Object.entries(e.summary.stats).map(([key,n])=><Chip key={key} size="small" label={`${statsLabels[key]||key}: ${n}`}/>)}</Stack>}
      {e.summary.projects&&<Typography variant="body2" mt={1}>{e.summary.projects.join(" · ")}</Typography>}
      {e.summary.kind&&<Typography variant="body2" mt={1}>Registro {e.summary.id} · {e.summary.kind==="farm"?"Fazenda":e.summary.kind==="project"?"Projeto":"Talhão"}</Typography>}
    </Box>)}</Stack>}
  </DialogContent><DialogActions><Button onClick={onClose}>Fechar</Button></DialogActions></Dialog>;
}

function FarmSetupPage(){
  const [farms,setFarms]=useState(null),[managers,setManagers]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[search,setSearch]=useState("");
  const [wizard,setWizard]=useState(null),[config,setConfig]=useState(null),[history,setHistory]=useState(false),[revision,setRevision]=useState(0),[success,setSuccess]=useState(""),[accessPending,setAccessPending]=useState(false);
  const refresh=useCallback(async()=>{
    setBusy(true);setError("");
    try{const res=await farmSetupApi.catalog();setFarms(res.farms);setManagers(res.managers||[]);setRevision(n=>n+1);}catch(e){setError(farmErrorMessage(e,e.message));}
    finally{setBusy(false);}
  },[]);
  useEffect(()=>{refresh();},[refresh]);
  const filtered=useMemo(()=>{
    const q=search.trim().toLocaleLowerCase("pt-BR");
    return (farms||[]).filter(f=>!q||f.name.toLocaleLowerCase("pt-BR").includes(q)||f.projects.some(p=>p.name.toLocaleLowerCase("pt-BR").includes(q)));
  },[farms,search]);
  const projects=(farms||[]).flatMap(f=>f.projects);
  function saved(res){setWizard(null);setAccessPending(!!res.accessPending);setSuccess(`Cadastro confirmado: ${res.stats.farms_created} fazenda(s), ${res.stats.projects_created} projeto(s), ${res.stats.plots_created} talhão(ões) e ${res.stats.geometry_added} geometria(s) complementada(s). ${res.stats.plantings_synced} plantio(s) sincronizado(s).`);refresh();}
  return <Box sx={{width:"100%",minHeight:"100%",bgcolor:"background.default",color:"text.primary",alignSelf:"flex-start"}}><Box sx={{maxWidth:1500,mx:"auto",px:{xs:1.5,md:3},py:2}}>
    <Stack direction={{xs:"column",md:"row"}} alignItems={{xs:"stretch",md:"center"}} justifyContent="space-between" gap={2} mb={2}>
      <Stack direction="row" gap={1.5} alignItems="center"><Box sx={setupIconSx}><AgricultureOutlined fontSize="medium"/></Box><Box><Typography sx={{fontSize:{xs:22,md:25},fontWeight:750,color:"#182c42"}}>Gestão de Fazendas</Typography><Typography variant="body2" color="text.secondary">Cadastro, mapas e estrutura agrícola</Typography></Box></Stack>
      <Stack direction="row" gap={1} flexWrap="wrap"><Button startIcon={<HistoryOutlined/>} onClick={()=>setHistory(true)}>Histórico</Button><Button startIcon={<RefreshRounded/>} onClick={refresh} disabled={busy}>Atualizar</Button><Button variant="outlined" startIcon={<AddRounded/>} onClick={()=>setWizard({})} disabled={farms===null||busy}>Novo cadastro</Button></Stack>
    </Stack>
    {error&&<Alert severity="error" sx={{mb:2}}>{error}</Alert>}{success&&<Alert severity={accessPending?"warning":"success"} onClose={()=>setSuccess("")} sx={{mb:2}}>{success}{accessPending?" Alguns acessos ficaram pendentes; revise os usuários selecionados.":""}</Alert>}
    {farms!==null&&<><Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr 1fr",lg:"repeat(4,1fr)"},gap:1.5,mb:2}}>
      {[["Fazendas",farms.length,AgricultureOutlined],["Projetos",projects.length,LayersOutlined],["Talhões base",projects.reduce((n,p)=>n+p.plots,0),MapOutlined],["Sem geometria",projects.reduce((n,p)=>n+p.missing,0),MapOutlined]].map(([label,value,Icon])=><Paper key={label} variant="outlined" sx={{...setupPanelSx,p:1.5}}><Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}><Typography variant="caption" color="text.secondary">{label}</Typography><Icon sx={{fontSize:18,color:label==="Sem geometria"&&value?"warning.main":"primary.main"}}/></Stack><Typography sx={{fontSize:24,fontWeight:750,color:"#182c42",fontVariantNumeric:"tabular-nums"}}>{value}</Typography></Paper>)}
    </Box><TextField size="small" placeholder="Buscar fazenda ou projeto" InputProps={{startAdornment:<InputAdornment position="start"><SearchOutlined fontSize="small" color="action"/></InputAdornment>}} value={search} onChange={e=>setSearch(e.target.value)} fullWidth sx={{mb:2,maxWidth:420}}/></>}
    {busy&&farms===null?<Box textAlign="center" p={5}><CircularProgress/></Box>:farms!==null&&!filtered.length?<Alert severity="info">Nenhuma fazenda encontrada.</Alert>:filtered.map(f=><Accordion key={f.id} disableGutters elevation={0} variant="outlined" sx={{...setupPanelSx,mb:1}}>
      <AccordionSummary expandIcon={<ExpandMore/>}><Stack direction={{xs:"column",sm:"row"}} alignItems={{xs:"start",sm:"center"}} gap={1} width="100%" pr={1}>
        <Stack flex={1} direction="row" alignItems="center" gap={1}><AgricultureOutlined color="primary" fontSize="small"/><Box><Typography fontSize={15} fontWeight={700}>{f.name}</Typography><Typography variant="caption" color="text.secondary">Código {f.code}</Typography></Box></Stack><Chip size="small" label={`${f.projects.length} projetos`}/><Chip size="small" label={formatArea(f.projects.reduce((n,p)=>n+Number(p.area),0))}/></Stack></AccordionSummary>
      <AccordionDetails><Stack direction="row" gap={1} flexWrap="wrap" mb={2}><Button startIcon={<AddRounded/>} size="small" variant="outlined" onClick={()=>setWizard({farm:f.name,farm_code:String(f.code)})}>Adicionar projetos</Button><Button size="small" startIcon={<EditOutlined/>} onClick={()=>setConfig({kind:"farm",item:f})}>Configurações</Button></Stack>
        {f.projects.map(p=><ProjectItem key={p.id} farm={f} project={p} onNew={setWizard} onEdit={(kind,item)=>setConfig({kind,item})} revision={revision}/>)}
      </AccordionDetails>
    </Accordion>)}
    {wizard!==null&&<Wizard farms={farms||[]} initial={wizard} onClose={()=>setWizard(null)} onSaved={saved}/>}
    {config&&<ConfigDialog {...config} managers={managers} onClose={()=>setConfig(null)} onSaved={()=>{setConfig(null);setSuccess("Configurações atualizadas.");refresh();}}/>}
    {history&&<History onClose={()=>setHistory(false)} revision={revision}/>}
  </Box></Box>;
}

export default function FarmSetup(){return <ThemeProvider theme={farmSetupTheme}><FarmSetupPage/></ThemeProvider>;}
