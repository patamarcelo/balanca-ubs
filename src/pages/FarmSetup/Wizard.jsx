import { useState, useMemo, useRef, useEffect } from "react";
import { Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, MenuItem, Paper, Stack, Step, StepLabel, Stepper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography, useMediaQuery, useTheme, IconButton } from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import MapOutlined from "@mui/icons-material/MapOutlined";
import AgricultureOutlined from "@mui/icons-material/AgricultureOutlined";
import LayersOutlined from "@mui/icons-material/LayersOutlined";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import ArrowForwardOutlined from "@mui/icons-material/ArrowForwardOutlined";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import { setupPanelSx, setupIconSx } from "./theme";
import * as XLSX from "xlsx";
import { farmSetupApi } from "./api";
import { addUserProjects } from "../../services/usersApi";
import NewProjectSetup from "./NewProjectSetup";
import { newProjectGroups, buildGrantTasks, applyGrantTasks } from "./creationOptions";
import { fields, excelRows, guessColumns, combineRows, matchName } from "./imports";
import { farmErrorMessage } from "../../services/farmRequestPolicy";
import { formatArea } from "../../components/planner/geometry";
import PreviewMap from "./PreviewMap";
import ReviewTables from "./ReviewTables";
import RowKmlPicker from "./RowKmlPicker";
import { rowKmlCandidates, applyRowKml } from "./rowKml";
import { groupReview, assignReviewRows, reviewKey, renameReviewRows } from "./reviewGroups";
import { projectDestinations, destinationFor, validateStructure, applyStructureCodes, setupPayload } from "./structure";

const steps = ["Estrutura", "Arquivos", "Revisão", "Confirmação"];
const actionNames = {create:"Criar",geometry:"Complementar mapa",preserve:"Preservar"};

function downloadTemplate() {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Fazenda","Código fazenda","Projeto","Código projeto","Talhão","Área oficial (ha)"]]), "Cadastro");
  XLSX.writeFile(workbook, "modelo-cadastro-fazendas.xlsx");
}

function Stat({label,value}) {
  return <Paper variant="outlined" sx={{...setupPanelSx,p:1.5,flex:1,minWidth:112}}><Typography color="text.secondary" variant="caption">{label}</Typography><Typography sx={{fontSize:22,fontWeight:750,fontVariantNumeric:"tabular-nums"}}>{value}</Typography></Paper>;
}

export default function Wizard({ farms, initial, onClose, onSaved }) {
  const theme=useTheme(), mobile=useMediaQuery(theme.breakpoints.down("md"));
  const [step,setStep]=useState(0), [farm,setFarm]=useState({farm:initial?.farm||"",farm_code:initial?.farm_code||""});
  const [projects,setProjects]=useState([{key:1,name:initial?.project||"",code:initial?.project_code||""}]);
  const projectCounter=useRef(2), batchCounter=useRef(1), lastReviewInputs=useRef(null), rowCounter=useRef(1), rowUploadLock=useRef(false);
  const [excelTarget,setExcelTarget]=useState(null), [kmlTarget,setKmlTarget]=useState(null);
  const destinations=useMemo(()=>projectDestinations(farm,projects),[farm,projects]);
  const excelDestination=destinationFor(farm,destinations,excelTarget);
  const [book,setBook]=useState(null), [filename,setFilename]=useState(""), [sheet,setSheet]=useState(""), [matrix,setMatrix]=useState([]), [mapping,setMapping]=useState({});
  const [polygons,setPolygons]=useState([]), [fileErrors,setFileErrors]=useState([]), [ackFiles,setAckFiles]=useState(false);
  const [rows,setRows]=useState([]), [selected,setSelected]=useState(null);
  const [uploadingRow,setUploadingRow]=useState(null), [rowKmlErrors,setRowKmlErrors]=useState({}), [rowPicker,setRowPicker]=useState(null);
  const [preview,setPreview]=useState(null), [submitted,setSubmitted]=useState(null), [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false), [error,setError]=useState("");
  const [projectSettings,setProjectSettings]=useState({}), [farmUsers,setFarmUsers]=useState({});
  const [savedResult,setSavedResult]=useState(null), [pendingGrants,setPendingGrants]=useState([]);
  const [grantPlanError,setGrantPlanError]=useState("");
  const newGroups=useMemo(()=>newProjectGroups(preview),[preview]);
  const dialogContentRef=useRef(null);
  // Review tables can leave the modal scrolled to the bottom. Start the
  // confirmation step at the top so optional integrations/access are visible.
  useEffect(()=>{
    if(step===3&&dialogContentRef.current)dialogContentRef.current.scrollTop=0;
  },[step]);
  const f=farms.find(x=>matchName(x.name)===matchName(farm.farm));
  const effectiveKey=key=>String(destinationFor(farm,destinations,key).key??"");
  const batches=useMemo(()=>Array.from(new Set(polygons.map(p=>p.batch))).map(id=>{
    const entries=polygons.filter(p=>p.batch===id);
    return {id,entries,targetKey:entries[0]?.targetKey??"",files:[...new Set(entries.map(p=>p.source))]};
  }),[polygons]);
  const headers=matrix[0]||[];
  const invalidPolygons=polygons.filter(x=>x.error);
  const issues=[...fileErrors,...invalidPolygons.map(x=>`${x.source} • polígono ${x.index}: ${x.error}`)];
  const review=useMemo(()=>groupReview(rows,farm,destinations,farms),[rows,farm,destinations,farms]);
  const total=useMemo(()=>rows.reduce((sum,row)=>sum+(Number(String(row.area??"").replace(",","."))||0),0),[rows]);

  function chooseFarm(value) {
    const found=farms.find(x=>matchName(x.name)===matchName(value));
    setFarm({farm:value||"",farm_code:found?String(found.code):""});
    if(matchName(value)!==matchName(farm.farm)){
      setProjects(old=>old.map(p=>{
        const existing=found?.projects.find(x=>matchName(x.name)===matchName(p.name));
        return {...p,code:existing?String(existing.code):""};
      }));
    }
  }
  function chooseProject(key,value) {
    const found=f?.projects.find(x=>matchName(x.name)===matchName(value));
    setProjects(old=>old.map(p=>p.key===key?{...p,name:value||"",code:found?String(found.code):""}:p));
  }
  function addProject(){const key=projectCounter.current++;setProjects(old=>[...old,{key,name:"",code:""}]);}
  function removeProject(key){
    setProjects(old=>old.filter(p=>p.key!==key));
    // Imported geometries remain available, but cannot silently follow a removed destination.
    setPolygons(old=>old.map(p=>String(p.targetKey)===String(key)?{...p,targetKey:""}:p));
    if(String(excelTarget)===String(key))setExcelTarget("");
    if(String(kmlTarget)===String(key))setKmlTarget("");
  }
  function destinationSelect(label,value,onChange,extra={}){
    if(!destinations.length)return null;
    return <TextField select label={label} value={effectiveKey(value)} onChange={e=>onChange(e.target.value)} size="small" fullWidth {...extra}>
      <MenuItem value="">Definir na planilha / revisão</MenuItem>
      {destinations.map(d=><MenuItem key={d.key} value={String(d.key)}>{d.project}</MenuItem>)}
    </TextField>;
  }
  function continueStructure(){
    try{validateStructure(farm,projects);setError("");setStep(1);}
    catch(e){setError(e.message);}
  }
  function selectSheet(w,name) {
    const data=XLSX.utils.sheet_to_json(w.Sheets[name],{header:1,raw:true,defval:"",blankrows:true});
    if(data.length>1001) throw new Error("Limite de 1.000 linhas por planilha. Divida o arquivo.");
    setSheet(name);setMatrix(data);setMapping(guessColumns(data[0]||[]));
  }
  async function readExcel(file){
    if(!file)return;
    setError("");setBusy(true);
    try{
      if(file.size>10*1024*1024)throw new Error("Planilha acima de 10 MB.");
      const w=XLSX.read(await file.arrayBuffer(),{type:"array",sheetRows:1002});
      if(!w.SheetNames.length)throw new Error("Planilha sem abas.");
      selectSheet(w,w.SheetNames[0]);setBook(w);setFilename(file.name);
    }catch(e){setBook(null);setMatrix([]);setFilename("");setError(e.message);}
    finally{setBusy(false);}
  }
  async function readKml(files){
    if(!files.length)return;
    setError("");setBusy(true);setAckFiles(false);
    try {
      const res=await farmSetupApi.kml(files);
      const batch=batchCounter.current++; const targetKey=effectiveKey(kmlTarget);
      setPolygons(old=>[...old,...res.polygons.map(p=>({...p,batch,targetKey}))]);setFileErrors(old=>[...old,...res.errors]);
    }catch(e){setError(farmErrorMessage(e,e.message));}
    finally{setBusy(false);}
  }
  function buildReview(){
    try{
      if(issues.length&&!ackFiles)throw new Error("Revise os arquivos inválidos ou confirme que deseja ignorá-los.");
      const inputs=[farm,projects,book,matrix,mapping,polygons,excelTarget];
      if(lastReviewInputs.current?.every((value,index)=>value===inputs[index])){
        setStep(2);setError("");return;
      }
      if(lastReviewInputs.current && !window.confirm("A estrutura ou os arquivos mudaram. Recriar a revisão? As alterações manuais da revisão anterior serão descartadas."))return;
      const excel=book?excelRows(matrix,mapping,excelDestination):[];
      const tagged=polygons.map(p=>({...p,destination:destinationFor(farm,destinations,p.targetKey)}));
      const combined=combineRows(excel,tagged,destinationFor(farm,destinations,""),{fallbackManual:false});
      lastReviewInputs.current=inputs;rowCounter.current=Math.max(0,...combined.map(r=>r.key))+1;setRowKmlErrors({});setRows(applyStructureCodes(combined,farm,destinations));setSelected(null);setStep(2);setError("");
    }catch(e){setError(e.message);}
  }
  function applyImportedPolygon(key,polygon,replace=false){
    setRows(old=>applyRowKml(old,key,polygon,{replace}));
    setSelected(key);
  }
  async function importRowKml(key,file){
    const row=rows.find(r=>r.key===key);
    if(!file||busy||rowPicker||rowUploadLock.current||!row)return;
    const replace=!!row.points?.length;
    setRowKmlErrors(old=>({...old,[key]:""}));
    if(!/\.kml$/i.test(file.name)||file.size>10*1024*1024){
      setRowKmlErrors(old=>({...old,[key]:"Selecione um arquivo KML de até 10 MB."}));return;
    }
    rowUploadLock.current=true;setUploadingRow(key);setBusy(true);setError("");
    try{
      const {valid,warnings}=rowKmlCandidates(await farmSetupApi.kml([file]),file.name);
      if(!valid.length){
        const details=warnings.slice(0,3).join(" • ");
        throw new Error(details||"O arquivo não contém um polígono válido.");
      }
      if(valid.length===1&&!warnings.length)applyImportedPolygon(key,valid[0],replace);
      else setRowPicker({key,filename:file.name,valid,warnings,replace});
    }catch(e){
      setRowKmlErrors(old=>({...old,[key]:farmErrorMessage(e,e.message||"Não foi possível importar o KML.")}));
    }finally{
      rowUploadLock.current=false;setUploadingRow(null);setBusy(false);
    }
  }
  function changeRow(key,field,value){
    setRows(old=>old.map(row=>row.key===key?{...row,[field]:value,...(field==="area"?{areaSuggested:false}:{})}:row));
  }
  function addRow(destination){
    const key=rowCounter.current++;
    setRows(old=>[...old,{...destination,plot:"",area:"",key,source:"Manual"}]);
    setSelected(key);
  }
  function addReviewProject(destination){
    const key=rowCounter.current++;
    setRows(old=>[...old,{...destination,plot:"",area:"",key,source:"Estrutura"}]);
  }
  function updateCode(info,value){
    setRows(old=>old.map(row=>{
      if(matchName(row.farm)!==matchName(info.group.name))return row;
      if(info.kind==="farm")return {...row,farm_code:value};
      return reviewKey(row.farm,row.project)===info.project.key?{...row,project_code:value}:row;
    }));
  }
  function attachPolygon(from,to){
    const origin=rows.find(r=>r.key===from), target=rows.find(r=>r.key===Number(to));
    if(!origin?.points?.length||!target||target.points?.length)return;
    setRows(old=>old.filter(r=>r.key!==from).map(r=>r.key===target.key?{...r,points:origin.points,geometricArea:origin.geometricArea,geometricCenter:origin.geometricCenter,source:r.source+" + "+origin.source,area:r.area||String(origin.geometricArea),areaSuggested:!r.area,matchWarning:""}:r));
    setSelected(target.key);
  }
  function removeRow(key){setRows(old=>old.filter(r=>r.key!==key));setRowKmlErrors(old=>{const next={...old};delete next[key];return next;});if(selected===key)setSelected(null);}
  function focus(key){setSelected(key);}
  async function validate(){
    setBusy(true);setError("");setConfirmed(false);
    try{
      if(review.pending.length)throw new Error("Atribua as linhas sem destino a uma fazenda e um projeto antes de validar.");
      const data=setupPayload(rows,farm,destinations);
      const result=await farmSetupApi.preview(data);
      setPreview(result);setSubmitted(data);setProjectSettings({});setFarmUsers({});setStep(3);
    }catch(e){setError(farmErrorMessage(e,e.message));}
    finally{setBusy(false);}
  }
  async function retryGrants(tasks,result){
    const failed=await applyGrantTasks(tasks,addUserProjects);
    setPendingGrants(failed);
    if(!failed.length)onSaved(result);
  }
  async function save(){
    setBusy(true);setError("");
    try{
      const hasSettings=Object.keys(projectSettings).length>0;
      const res=hasSettings
        ?await farmSetupApi.confirm(submitted,preview.token,projectSettings)
        :await farmSetupApi.confirm(submitted,preview.token);
      // The batch is committed at this point. Never run confirm again on a grant failure.
      setSavedResult(res);
      let tasks;
      try{tasks=buildGrantTasks(newGroups,farmUsers,res.created_projects);}
      catch(e){setGrantPlanError(e.message);return;}
      if(!tasks.length){onSaved(res);return;}
      setPendingGrants(tasks);
      await retryGrants(tasks,res);
    }
    catch(e){setError(farmErrorMessage(e,e.message));setConfirmed(false);}
    finally{setBusy(false);}
  }
  async function retryPending(){
    setBusy(true);setError("");
    try{await retryGrants(pendingGrants,savedResult);}
    catch(e){setError(farmErrorMessage(e,e.message));}
    finally{setBusy(false);}
  }
  const next=step===0?continueStructure:step===1?buildReview:step===2?validate:save;
  const nextLabel=["Continuar","Revisar dados","Validar cadastro","Confirmar cadastro"][step];
  return <Dialog open fullWidth maxWidth="xl" fullScreen={mobile} PaperProps={{sx:{borderRadius:{xs:0,md:"8px"}}}} onClose={busy||rowPicker||savedResult?undefined:onClose}>
    <DialogTitle sx={{fontWeight:700}}>Assistente de cadastro<Typography component="span" display="block" variant="body2" color="text.secondary">Fazendas, projetos e talhões</Typography></DialogTitle>
    <DialogContent dividers ref={dialogContentRef}>
      <Stepper activeStep={step} alternativeLabel={mobile} sx={{mt:1,mb:3}}>{steps.map(x=><Step key={x}><StepLabel>{x}</StepLabel></Step>)}</Stepper>
      {error&&<Alert severity="error" onClose={()=>setError("")} sx={{mb:2}}>{error}</Alert>}
      {step===0&&<Stack spacing={2}>
        <Paper variant="outlined" sx={{...setupPanelSx,p:{xs:1.5,md:2}}}>
          <Stack direction="row" spacing={1.25} alignItems="center" mb={2}>
            <Box sx={setupIconSx}><AgricultureOutlined fontSize="small"/></Box>
            <Box><Typography fontWeight={750}>Fazenda</Typography><Typography variant="caption" color="text.secondary">Selecione uma existente ou digite o nome de uma nova.</Typography></Box>
          </Stack>
          <Stack direction={{xs:"column",sm:"row"}} spacing={2}>
            <Autocomplete freeSolo options={farms.map(x=>x.name)} value={farm.farm} onChange={(_,v)=>chooseFarm(v)} onInputChange={(_,v,reason)=>{if(reason==="input")chooseFarm(v);}} renderInput={params=><TextField {...params} label="Nome da fazenda" />} sx={{flex:3}}/>
            <TextField label="Código fazenda" value={farm.farm_code} onChange={e=>setFarm(old=>({...old,farm_code:e.target.value}))} disabled={!!f} helperText={f?"Código existente":"Deixe vazio para sugerir"} sx={{flex:1}}/>
          </Stack>
        </Paper>
        <Paper variant="outlined" sx={{...setupPanelSx,p:{xs:1.5,md:2}}}>
          <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1} mb={2}>
            <Stack direction="row" gap={1.25} alignItems="center"><Box sx={setupIconSx}><LayersOutlined fontSize="small"/></Box><Box><Typography fontWeight={750}>Projetos da fazenda</Typography><Typography variant="caption" color="text.secondary">{destinations.length} projeto(s) neste cadastro</Typography></Box></Stack>
            <Button startIcon={<AddRounded/>} onClick={addProject}>Adicionar projeto</Button>
          </Stack>
          <Stack spacing={1.5}>{projects.map(project=>{
            const existing=f?.projects.find(x=>matchName(x.name)===matchName(project.name));
            return <Stack key={project.key} direction={{xs:"column",sm:"row"}} alignItems={{xs:"stretch",sm:"flex-start"}} spacing={1.5} sx={{p:1.5,border:"1px solid",borderColor:"divider",borderRadius:1,bgcolor:"#f8fafc"}}>
              <Autocomplete freeSolo options={f?.projects.map(x=>x.name)||[]} value={project.name} onChange={(_,v)=>chooseProject(project.key,v)} onInputChange={(_,v,reason)=>{if(reason==="input")chooseProject(project.key,v);}} renderInput={params=><TextField {...params} label="Nome do projeto" />} sx={{flex:3}}/>
              <TextField label="Código projeto" value={project.code} onChange={e=>setProjects(old=>old.map(p=>p.key===project.key?{...p,code:e.target.value}:p))} disabled={!!existing} helperText={existing?"Código existente":"Deixe vazio para sugerir"} sx={{flex:1,minWidth:120}}/>
              <Button color="error" startIcon={<DeleteOutline/>} onClick={()=>removeProject(project.key)}>Remover</Button>
            </Stack>;
          })}</Stack>
          <Typography variant="body2" color="text.secondary" mt={1.5}>Todos os projetos informados serão incluídos no lote, mesmo que ainda não tenham talhões. Você pode receber os mapas e áreas depois.</Typography>
        </Paper>
        <Alert severity="info">Para importar várias fazendas e projetos de uma planilha, deixe a estrutura em branco e associe as colunas no próximo passo.</Alert>
        <Alert severity="info">Na confirmação, você poderá ativar FarmAplicações e FarmBox e liberar o acesso de múltiplos usuários aos projetos novos, antes de gravar.</Alert>
      </Stack>}
      {step===1&&<Stack spacing={2}>
        <Stack direction={{xs:"column",md:"row"}} spacing={2}>
          <Paper variant="outlined" sx={{...setupPanelSx,p:2,flex:1}}>
            <Typography variant="h6" fontWeight={700}>Planilha Excel</Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>Importe áreas oficiais e associe as colunas da planilha.</Typography>
            {destinationSelect("Destino padrão da planilha",excelTarget,setExcelTarget,{sx:{mb:2}})}
            <Stack direction="row" flexWrap="wrap" gap={1}>
              <Button component="label" variant="outlined" startIcon={<UploadFileOutlined/>} disabled={busy}>Selecionar Excel<input hidden type="file" accept=".xlsx,.xls" onChange={e=>{readExcel(e.target.files[0]);e.target.value="";}}/></Button>
              <Button startIcon={<DownloadOutlined/>} onClick={downloadTemplate}>Modelo</Button>
            </Stack>
            {book&&<Stack spacing={2} mt={2}>
              <Stack direction="row" alignItems="center" gap={1}><Chip label={filename} onDelete={()=>{setBook(null);setMatrix([]);setFilename("");}}/><Typography variant="caption">{Math.max(0,matrix.length-1)} linhas</Typography></Stack>
              <TextField select label="Aba" value={sheet} onChange={e=>{try{selectSheet(book,e.target.value);}catch(err){setError(err.message);}}} fullWidth>{book.SheetNames.map(x=><MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
              <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",sm:"1fr 1fr"},gap:1.5}}>
                {fields.map(([key,label])=><TextField key={key} select size="small" label={label} value={mapping[key]??"-1"} onChange={e=>setMapping(old=>({...old,[key]:e.target.value}))}><MenuItem value="-1">Não importar / usar destino</MenuItem>{headers.map((h,i)=><MenuItem key={i} value={String(i)}>{String(h||`Coluna ${i+1}`)}</MenuItem>)}</TextField>)}
              </Box>
            </Stack>}
          </Paper>
          <Paper variant="outlined" sx={{...setupPanelSx,p:2,flex:1}}>
            <Typography variant="h6" fontWeight={700}>Geometrias KML</Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>Envie um KML consolidado ou vários KMLs. Escolha o projeto antes de cada envio ou atribua os polígonos na revisão.</Typography>
            {destinationSelect("Destino deste envio KML",kmlTarget,setKmlTarget,{sx:{mb:2}})}
            <Box component="label" sx={{display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:1,p:3,border:"2px dashed",borderColor:"divider",borderRadius:"6px",cursor:busy?"wait":"pointer",bgcolor:"#f4f7fa"}}
              onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)readKml(Array.from(e.dataTransfer.files));}}>
              <MapOutlined color="primary" fontSize="large"/><Typography fontWeight={600}>Arraste ou selecione arquivos .kml</Typography><Typography variant="caption">Até 50 arquivos / 30 MB por envio</Typography>
              <input hidden type="file" aria-label="Selecionar arquivos KML" accept=".kml" multiple disabled={busy} onChange={e=>{readKml(Array.from(e.target.files));e.target.value="";}}/>
            </Box>
            {(!!polygons.length||!!fileErrors.length)&&<Stack spacing={1.5} mt={2}>
              <Stack direction="row" alignItems="center" spacing={1}><Chip color="success" label={`${polygons.length-invalidPolygons.length} polígonos válidos`}/><Button onClick={()=>{setPolygons([]);setFileErrors([]);setAckFiles(false);}}>Limpar</Button></Stack>
              {batches.map(batch=><Paper variant="outlined" key={batch.id} sx={{p:1.25}}><Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}><Box minWidth={0}><Typography variant="body2" fontWeight={650}>{batch.files.join(" · ")}</Typography><Typography variant="caption" color="text.secondary">{batch.entries.filter(p=>!p.error).length} polígonos</Typography></Box><IconButton color="error" size="small" aria-label="Remover envio KML" onClick={()=>setPolygons(old=>old.filter(p=>p.batch!==batch.id))}><DeleteOutline fontSize="small"/></IconButton></Stack>
                {destinationSelect("Destino do lote",batch.targetKey,value=>setPolygons(old=>old.map(p=>p.batch===batch.id?{...p,targetKey:value}:p)),{sx:{mt:1}})}
              </Paper>)}
            </Stack>}
            {!!issues.length&&<Alert severity="warning" sx={{mt:2}}><Box sx={{maxHeight:160,overflow:"auto"}}>{issues.map((issue,i)=><Typography key={i} variant="body2">{issue}</Typography>)}</Box><FormControlLabel control={<Checkbox checked={ackFiles} onChange={e=>setAckFiles(e.target.checked)}/>} label="Ignorar apenas os arquivos ou polígonos inválidos"/></Alert>}
          </Paper>
        </Stack>
        <Alert severity="info">Pode avançar sem arquivos. A estrutura definida será cadastrada; os talhões podem ser adicionados manualmente no próximo passo ou posteriormente. Com Excel e KML, a área oficial da planilha prevalece.</Alert>
      </Stack>}
      {step===2&&<Stack spacing={2}>
        <Stack direction="row" gap={1} flexWrap="wrap"><Stat label="Fazendas no lote" value={review.groups.length}/><Stat label="Projetos no lote" value={review.groups.reduce((n,g)=>n+g.projects.length,0)}/><Stat label="Talhões no lote" value={rows.filter(r=>r.plot?.trim()).length}/><Stat label="Área informada" value={formatArea(total)}/><Stat label="Com geometria" value={rows.filter(r=>r.points?.length).length}/></Stack>
        <Alert severity="info">Confira a área oficial de cada talhão. Em cadastros existentes, a área e o contorno já gravados são preservados. Códigos não informados serão sugeridos pelo backend.</Alert>
        {rows.some(row=>row.points?.length)&&<PreviewMap rows={rows} selected={selected} onSelect={focus}/>}
        <ReviewTables groups={review.groups} pending={review.pending} rows={rows} selected={selected} catalog={farms}
          onSelect={focus} onChange={changeRow} onAdd={addRow} onRemove={removeRow}
          onAssign={(keys,destination)=>setRows(old=>assignReviewRows(old,keys,destination))}
          onCreate={addReviewProject} onCodeChange={updateCode} onAttach={attachPolygon} onRename={changes=>setRows(old=>renameReviewRows(old,changes))}
          busy={busy} uploadingRow={uploadingRow} rowKmlErrors={rowKmlErrors} onImportKml={importRowKml}/>
        {rowPicker&&<RowKmlPicker replacement={rowPicker.replace} draftReplacement={rowPicker.replace} data={rowPicker} row={rows.find(r=>r.key===rowPicker.key)} onClose={()=>setRowPicker(null)} onApply={polygon=>{applyImportedPolygon(rowPicker.key,polygon,rowPicker.replace);setRowPicker(null);}}/>}
      </Stack>}
      {step===3&&preview&&!savedResult&&<Stack spacing={2}>
        <Alert severity="success">Prévia validada. Nenhum registro foi gravado até agora.</Alert>
        <Stack direction="row" flexWrap="wrap" gap={1}>{[["Fazendas novas","farms_created"],["Projetos novos","projects_created"],["Talhões novos","plots_created"],["Mapas a complementar","geometry_added"],["Preservados","preserved"],["Sem mapa","without_geometry"],["Plantios a sincronizar","plantings_synced"]].map(([label,key])=><Stat key={key} label={label} value={preview.stats[key]}/>)}</Stack>
        {newGroups.length>0
          ?(preview.supports_creation_options
            ?<NewProjectSetup groups={newGroups} settings={projectSettings} farmUsers={farmUsers} busy={busy}
              onSettings={(key,field,value)=>{setConfirmed(false);setProjectSettings(old=>({...old,[key]:{...old[key],[field]:value}}));}}
              onFarmUsers={(key,users)=>{setConfirmed(false);setFarmUsers(old=>({...old,[key]:users}));}}/>
            :<Alert severity="warning">Este servidor ainda não oferece configuração de integrações e acessos no cadastro. Se confirmar, os novos projetos começarão com integrações desativadas e sem novos acessos. É possível voltar e tentar validar novamente.</Alert>)
          :<Alert severity="info">Nenhum projeto novo será criado neste lote. As integrações e permissões existentes serão preservadas. Para alterá-las, use Configurações do projeto e a gestão de usuários.</Alert>}
        <Paper variant="outlined" sx={{p:2,borderRadius:2}}><Typography fontWeight={700}>Estrutura e códigos</Typography>
          {Object.entries(preview.farms).map(([key,farm])=><Box key={key} mt={1}><Typography component="div">{farm.name} · {farm.code} <Chip size="small" label={farm.id?"Existente":"Nova"} color={farm.id?"default":"success"}/></Typography>
            {Object.entries(preview.projects).filter(([,p])=>p.farm_key===key).map(([id,p])=><Stack key={id} direction="row" pl={2} mt={.75} gap={1} alignItems="center" flexWrap="wrap"><Typography color="text.secondary" variant="body2">{p.name} · {p.code} {p.id?"(existente)":"(novo)"}</Typography><Chip label={`${preview.rows.filter(r=>r.project_key===id).length} talhões neste lote`}/></Stack>)}</Box>)}
        </Paper>
        {preview.warnings.map((w,i)=><Alert key={i} severity="warning">{w}</Alert>)}
        {!!preview.rows.length&&<TableContainer component={Paper} variant="outlined" sx={{maxHeight:400}}><Table stickyHeader size="small"><TableHead><TableRow>{["Projeto","Talhão","Área oficial","Área KML","Ação / revisão"].map(x=><TableCell key={x}>{x}</TableCell>)}</TableRow></TableHead><TableBody>{preview.rows.map(r=><TableRow key={r.row}><TableCell>{r.project}</TableCell><TableCell>{r.plot}</TableCell><TableCell>{formatArea(r.area)}</TableCell><TableCell>{r.geometric_area==null?"—":formatArea(r.geometric_area)}</TableCell><TableCell><Chip size="small" color={r.action==="preserve"?"default":"success"} label={actionNames[r.action]}/>{r.warnings.map((w,i)=><Typography color="warning.main" variant="caption" display="block" key={i}>{w}</Typography>)}</TableCell></TableRow>)}</TableBody></Table></TableContainer>}

        <Typography variant="caption" color="text.secondary">Protheus e demais configurações continuam disponíveis após o cadastro.</Typography>
        <Divider/><FormControlLabel control={<Checkbox checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>} label="Revisei os nomes, códigos, integrações, acessos, áreas oficiais e avisos. Confirmo a gravação deste lote."/>
      </Stack>}
      {savedResult&&<Stack spacing={2}>
        <Alert severity="success">Fazendas, projetos e talhões gravados. Não é necessário repetir o cadastro.</Alert>
        {busy&&<Stack direction="row" gap={1} alignItems="center"><CircularProgress size={20}/><Typography>Concedendo acessos aos usuários...</Typography></Stack>}
        {!!pendingGrants.length&&!busy&&<Alert severity="warning">{pendingGrants.length} usuário(s) ainda não receberam todos os novos acessos. Tente novamente; os acessos anteriores são preservados.</Alert>}
        {!!pendingGrants.length&&!busy&&<Typography variant="caption" sx={{overflowWrap:"anywhere"}}>UIDs pendentes: {pendingGrants.map(task=>task.uid).join(", ")}</Typography>}
        {grantPlanError&&<Alert severity="error">{grantPlanError}</Alert>}
      </Stack>}
    </DialogContent>
    <DialogActions sx={{px:{xs:1.25,sm:3},py:1.5,gap:1,flexWrap:"wrap","& .MuiButton-root":{marginLeft:0,minHeight:36}}}>
      {savedResult?<><Button color="warning" disabled={busy} onClick={()=>onSaved({...savedResult,accessPending:pendingGrants.length||!!grantPlanError})}>Concluir com pendências</Button><Button color="success" variant="outlined" disabled={busy||!pendingGrants.length} onClick={retryPending}>Tentar liberar novamente</Button></>:<>
      <Button variant="outlined" color="error" startIcon={<CloseOutlined/>} onClick={onClose} disabled={busy||!!rowPicker}>Cancelar</Button><Box flex={1}/>{step>0&&<Button variant="outlined" color="warning" startIcon={<ArrowBackOutlined/>} onClick={()=>{setStep(step-1);setError("");setConfirmed(false);}} disabled={busy||!!rowPicker}>Voltar</Button>}
      <Button variant="outlined" color="success" onClick={next} disabled={busy||!!rowPicker||(step===2&&!rows.length&&!farm.farm.trim())||(step===3&&!confirmed)} startIcon={busy&&uploadingRow===null?<CircularProgress size={16} color="inherit"/>:step===3?<CheckCircleOutline/>:undefined} endIcon={!busy&&step<3?<ArrowForwardOutlined/>:undefined}>{nextLabel}</Button></>}
    </DialogActions>
  </Dialog>;
}
