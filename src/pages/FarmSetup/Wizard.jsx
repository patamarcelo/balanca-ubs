import { useState, useMemo } from "react";
import { Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, MenuItem, Paper, Stack, Step, StepLabel, Stepper, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography, useMediaQuery, useTheme, IconButton } from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import MapOutlined from "@mui/icons-material/MapOutlined";
import * as XLSX from "xlsx";
import { farmSetupApi } from "./api";
import { fields, excelRows, guessColumns, combineRows, payload } from "./imports";
import { farmErrorMessage } from "../../services/farmRequestPolicy";
import { formatArea } from "../../components/planner/geometry";
import PreviewMap from "./PreviewMap";

const steps = ["Estrutura", "Arquivos", "Revisão", "Confirmação"];
const actionNames = {create:"Criar",geometry:"Complementar mapa",preserve:"Preservar"};
const empty = {farm:"",farm_code:"",project:"",project_code:""};
const fieldProps = {size:"small", fullWidth:true};

function downloadTemplate() {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Fazenda","Código fazenda","Projeto","Código projeto","Talhão","Área oficial (ha)"]]), "Cadastro");
  XLSX.writeFile(workbook, "modelo-cadastro-fazendas.xlsx");
}

function Stat({label,value}) {
  return <Paper variant="outlined" sx={{p:2,borderRadius:2,flex:1,minWidth:126}}><Typography color="text.secondary" variant="body2">{label}</Typography><Typography variant="h5" fontWeight={700}>{value}</Typography></Paper>;
}

export default function Wizard({ farms, initial, onClose, onSaved }) {
  const theme=useTheme(), mobile=useMediaQuery(theme.breakpoints.down("md"));
  const [step,setStep]=useState(0), [defaults,setDefaults]=useState({...empty,...initial});
  const [book,setBook]=useState(null), [filename,setFilename]=useState(""), [sheet,setSheet]=useState(""), [matrix,setMatrix]=useState([]), [mapping,setMapping]=useState({});
  const [polygons,setPolygons]=useState([]), [fileErrors,setFileErrors]=useState([]), [ackFiles,setAckFiles]=useState(false);
  const [rows,setRows]=useState([]), [selected,setSelected]=useState(null), [checked,setChecked]=useState([]), [page,setPage]=useState(0), [size,setSize]=useState(25);
  const [preview,setPreview]=useState(null), [submitted,setSubmitted]=useState(null), [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false), [error,setError]=useState("");
  const f=farms.find(x=>x.name===defaults.farm);
  const p=f?.projects.find(x=>x.name===defaults.project);
  const headers=matrix[0]||[];
  const invalidPolygons=polygons.filter(x=>x.error);
  const issues=[...fileErrors,...invalidPolygons.map(x=>`${x.source} • polígono ${x.index}: ${x.error}`)];
  const total=useMemo(()=>rows.reduce((sum,row)=>sum+(Number(String(row.area??"").replace(",","."))||0),0),[rows]);

  function setDefault(key,value){setDefaults(old=>({...old,[key]:value}));}
  function chooseFarm(value) {
    const found=farms.find(x=>x.name===value);
    setDefaults(old=>({...old,farm:value||"",farm_code:found?String(found.code):"",project:"",project_code:""}));
  }
  function chooseProject(value) {
    const found=f?.projects.find(x=>x.name===value);
    setDefaults(old=>({...old,project:value||"",project_code:found?String(found.code):""}));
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
      setPolygons(old=>[...old,...res.polygons]);setFileErrors(old=>[...old,...res.errors]);
    }catch(e){setError(farmErrorMessage(e,e.message));}
    finally{setBusy(false);}
  }
  function buildReview(){
    try{
      if(issues.length&&!ackFiles)throw new Error("Revise os arquivos inválidos ou confirme que deseja ignorá-los.");
      const excel=book?excelRows(matrix,mapping,defaults):[];
      setRows(combineRows(excel,polygons,defaults));setPage(0);setSelected(null);setChecked([]);setStep(2);setError("");
    }catch(e){setError(e.message);}
  }
  function changeRow(key,field,value){
    setRows(old=>old.map(row=>{
      if(row.key!==key)return row;
      const next={...row,[field]:value,...(field==="area"?{areaSuggested:false}:{})};
      if(field==="farm")next.farm_code=String(farms.find(f=>f.name===value)?.code??"");
      if(field==="project")next.project_code=String(farms.find(f=>f.name===next.farm)?.projects.find(p=>p.name===value)?.code??"");
      return next;
    }));
  }
  function applyDestination(){
    setRows(old=>old.map(row=>checked.includes(row.key)?{...row,...defaults}:row));
    setChecked([]);
  }
  function attachPolygon(from,to){
    const origin=rows.find(r=>r.key===from);
    if(!origin?.points?.length||!to)return;
    setRows(old=>old.filter(r=>r.key!==from).map(r=>r.key===Number(to)?{...r,points:origin.points,geometricArea:origin.geometricArea,geometricCenter:origin.geometricCenter,source:r.source+" + "+origin.source,area:r.area||String(origin.geometricArea),areaSuggested:!r.area,matchWarning:""}:r));
    setChecked(old=>old.filter(k=>k!==from));setPage(0);setSelected(Number(to));
  }
  function addRow(){setRows(old=>[...old,{...defaults,plot:"",area:"",key:Math.max(0,...old.map(r=>r.key))+1,source:"Manual"}]);setPage(Math.floor(rows.length/size));}
  function removeRow(key){setRows(old=>old.filter(r=>r.key!==key));if(selected===key)setSelected(null);setChecked(old=>old.filter(k=>k!==key));setPage(Math.min(page,Math.max(0,Math.ceil((rows.length-1)/size)-1)));}
  function focus(key){setSelected(key);const index=rows.findIndex(r=>r.key===key);if(index>=0)setPage(Math.floor(index/size));}
  async function validate(){
    setBusy(true);setError("");setConfirmed(false);
    try{
      const data=payload(rows);
      const result=await farmSetupApi.preview(data);
      setPreview(result);setSubmitted(data);setStep(3);
    }catch(e){setError(farmErrorMessage(e,e.message));}
    finally{setBusy(false);}
  }
  async function save(){
    setBusy(true);setError("");
    try{const res=await farmSetupApi.confirm(submitted,preview.token);onSaved(res);}
    catch(e){setError(farmErrorMessage(e,e.message));setConfirmed(false);}
    finally{setBusy(false);}
  }
  const next=step===0?()=>{setError("");setStep(1);}:step===1?buildReview:step===2?validate:save;
  const nextLabel=["Continuar","Revisar dados","Validar cadastro","Confirmar cadastro"][step];
  return <Dialog open fullWidth maxWidth="xl" fullScreen={mobile} onClose={busy?undefined:onClose}>
    <DialogTitle sx={{fontWeight:700}}>Assistente de cadastro<Typography component="span" display="block" variant="body2" color="text.secondary">Fazendas, projetos e talhões</Typography></DialogTitle>
    <DialogContent dividers>
      <Stepper activeStep={step} alternativeLabel={mobile} sx={{mt:1,mb:3}}>{steps.map(x=><Step key={x}><StepLabel>{x}</StepLabel></Step>)}</Stepper>
      {error&&<Alert severity="error" onClose={()=>setError("")} sx={{mb:2}}>{error}</Alert>}
      {step===0&&<Stack spacing={2} sx={{maxWidth:780,mx:"auto",py:2}}>
        <Typography variant="h6">Defina a estrutura</Typography>
        <Typography color="text.secondary">Escolha uma fazenda e um projeto existentes ou digite novos nomes. Se importar várias propriedades por Excel, pode deixar o destino em branco.</Typography>
        <Stack direction={{xs:"column",sm:"row"}} spacing={2}>
          <Autocomplete freeSolo options={farms.map(x=>x.name)} value={defaults.farm} onChange={(_,v)=>chooseFarm(v)} onInputChange={(_,v,reason)=>{if(reason==="input")chooseFarm(v);}} renderInput={params=><TextField {...params} label="Fazenda (nova ou existente)" />} sx={{flex:3}}/>
          <TextField label="Código fazenda" value={defaults.farm_code} onChange={e=>setDefault("farm_code",e.target.value)} disabled={!!f} helperText={f?"Código existente":"Vazio = sugestão automática"} sx={{flex:1}}/>
        </Stack>
        <Stack direction={{xs:"column",sm:"row"}} spacing={2}>
          <Autocomplete freeSolo options={f?.projects.map(x=>x.name)||[]} value={defaults.project} onChange={(_,v)=>chooseProject(v)} onInputChange={(_,v,reason)=>{if(reason==="input")chooseProject(v);}} renderInput={params=><TextField {...params} label="Projeto (novo ou existente)" />} sx={{flex:3}}/>
          <TextField label="Código projeto" value={defaults.project_code} onChange={e=>setDefault("project_code",e.target.value)} disabled={!!p} helperText={p?"Código existente":"Vazio = sugestão automática"} sx={{flex:1}}/>
        </Stack>
        <Alert severity="info">O nome de cada projeto deve ser único no sistema. É possível salvar somente a fazenda, somente um projeto ou a estrutura completa.</Alert>
      </Stack>}
      {step===1&&<Stack spacing={2}>
        <Stack direction={{xs:"column",md:"row"}} spacing={2}>
          <Paper variant="outlined" sx={{p:3,borderRadius:2,flex:1}}>
            <Typography variant="h6" fontWeight={700}>Planilha Excel</Typography>
            <Typography color="text.secondary" mb={2}>Importe áreas oficiais e associe as colunas da planilha.</Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              <Button component="label" variant="contained" startIcon={<UploadFileOutlined/>} disabled={busy}>Selecionar Excel<input hidden type="file" accept=".xlsx,.xls" onChange={e=>{readExcel(e.target.files[0]);e.target.value="";}}/></Button>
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
          <Paper variant="outlined" sx={{p:3,borderRadius:2,flex:1}}>
            <Typography variant="h6" fontWeight={700}>Geometrias KML</Typography>
            <Typography color="text.secondary" mb={2}>Envie um KML consolidado ou vários KMLs. Cada polígono será identificado separadamente.</Typography>
            <Box component="label" sx={{display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:1,p:3,border:"2px dashed",borderColor:"divider",borderRadius:2,cursor:busy?"wait":"pointer",bgcolor:"action.hover"}}
              onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)readKml(Array.from(e.dataTransfer.files));}}>
              <MapOutlined color="primary" fontSize="large"/><Typography fontWeight={600}>Arraste ou selecione arquivos .kml</Typography><Typography variant="caption">Até 50 arquivos / 30 MB por envio</Typography>
              <input hidden type="file" accept=".kml" multiple disabled={busy} onChange={e=>{readKml(Array.from(e.target.files));e.target.value="";}}/>
            </Box>
            {!!polygons.length&&<Stack direction="row" alignItems="center" spacing={1} mt={2}><Chip color="success" label={`${polygons.length-invalidPolygons.length} polígonos válidos`}/><Button size="small" onClick={()=>{setPolygons([]);setFileErrors([]);setAckFiles(false);}}>Limpar</Button></Stack>}
            {!!issues.length&&<Alert severity="warning" sx={{mt:2}}><Box sx={{maxHeight:160,overflow:"auto"}}>{issues.map((issue,i)=><Typography key={i} variant="body2">{issue}</Typography>)}</Box><FormControlLabel control={<Checkbox checked={ackFiles} onChange={e=>setAckFiles(e.target.checked)}/>} label="Ignorar apenas os arquivos ou polígonos inválidos"/></Alert>}
          </Paper>
        </Stack>
        <Alert severity="info">Também é possível continuar sem arquivos para cadastro manual. Quando houver Excel e KML, a área da planilha é prioritária; nomes ambíguos exigem revisão.</Alert>
      </Stack>}
      {step===2&&<Stack spacing={2}>
        <Stack direction="row" gap={1} flexWrap="wrap"><Stat label="Linhas" value={rows.length}/><Stat label="Área informada" value={formatArea(total)}/><Stat label="Com geometria" value={rows.filter(r=>r.points?.length).length}/></Stack>
        <Alert severity="info">Os códigos vazios serão sugeridos pelo backend. Para novos talhões, confirme a área oficial. Em cadastros existentes, a área e o contorno já gravados são preservados.</Alert>
        <PreviewMap rows={rows} selected={selected} onSelect={focus}/>
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap"><Typography fontWeight={700}>Dados para importação</Typography><Stack direction="row" gap={1} flexWrap="wrap"><Button variant="outlined" disabled={!checked.length||!defaults.farm} onClick={applyDestination}>Aplicar destino às {checked.length} selecionadas</Button><Button startIcon={<AddRounded/>} onClick={addRow} disabled={rows.length>=1000}>Adicionar linha</Button></Stack></Stack>
        <TableContainer component={Paper} variant="outlined" sx={{overflowX:"auto"}}>
          <Table size="small" sx={{minWidth:1100}}>
            <TableHead><TableRow><TableCell padding="checkbox"><Checkbox size="small" inputProps={{"aria-label":"Selecionar linhas da página"}} checked={rows.slice(page*size,page*size+size).length>0&&rows.slice(page*size,page*size+size).every(r=>checked.includes(r.key))} onChange={e=>{const keys=rows.slice(page*size,page*size+size).map(r=>r.key);setChecked(old=>e.target.checked?[...new Set([...old,...keys])]:old.filter(k=>!keys.includes(k)));}}/></TableCell>{["Fazenda","Código","Projeto","Código","Talhão","Área oficial (ha)","KML / origem",""].map((v,i)=><TableCell key={i} sx={{fontWeight:700,whiteSpace:"nowrap"}}>{v}</TableCell>)}</TableRow></TableHead>
            <TableBody>{rows.slice(page*size,page*size+size).map(row=><TableRow key={row.key} selected={selected===row.key} onClick={()=>{setSelected(row.key);}}>
              <TableCell padding="checkbox"><Checkbox size="small" inputProps={{"aria-label":"Selecionar linha"}} checked={checked.includes(row.key)} onClick={e=>e.stopPropagation()} onChange={e=>setChecked(old=>e.target.checked?[...old,row.key]:old.filter(k=>k!==row.key))}/></TableCell>{fields.filter(([key])=>key!=="area").map(([key,label])=><TableCell key={key} sx={{minWidth:key.includes("code")?86:key==="plot"?120:190}}><TextField {...fieldProps} inputProps={{"aria-label":label}} value={row[key]??""} onChange={e=>changeRow(row.key,key,e.target.value)}/></TableCell>)}
              <TableCell sx={{minWidth:138}}><TextField {...fieldProps} inputProps={{"aria-label":"Área oficial"}} value={row.area??""} onChange={e=>changeRow(row.key,"area",e.target.value)} helperText={row.areaSuggested?"Sugestão KML":undefined}/></TableCell>
              <TableCell sx={{minWidth:190}}>{row.points?.length?<Chip size="small" color="success" label={formatArea(row.geometricArea)}/>:<Chip size="small" label="Sem mapa"/>}<Typography variant="caption" display="block">{row.source}</Typography>{row.matchWarning&&<Typography variant="caption" color="warning.main">{row.matchWarning}</Typography>}{row.points?.length&&row.source?.includes(" • ")&&!row.source.startsWith("Excel")&&rows.some(r=>r.key!==row.key&&r.plot&&!r.points?.length)&&<TextField select size="small" label="Vincular a outra linha" value="" onChange={e=>attachPolygon(row.key,e.target.value)} fullWidth sx={{mt:1}}>{rows.filter(r=>r.key!==row.key&&r.plot&&!r.points?.length).map(r=><MenuItem key={r.key} value={r.key}>{r.project} / {r.plot}</MenuItem>)}</TextField>}</TableCell>
              <TableCell><IconButton aria-label="Remover linha" onClick={e=>{e.stopPropagation();removeRow(row.key);}}><DeleteOutline/></IconButton></TableCell>
            </TableRow>)}</TableBody>
          </Table>
          <TablePagination component="div" count={rows.length} page={page} rowsPerPage={size} rowsPerPageOptions={[10,25,50]} onPageChange={(_,p)=>setPage(p)} onRowsPerPageChange={e=>{setSize(Number(e.target.value));setPage(0);}} labelRowsPerPage="Linhas por página" labelDisplayedRows={({from,to,count})=>`${from}–${to} de ${count}`}/>
        </TableContainer>
      </Stack>}
      {step===3&&preview&&<Stack spacing={2}>
        <Alert severity="success">Prévia validada. Nenhum registro foi gravado até agora.</Alert>
        <Stack direction="row" flexWrap="wrap" gap={1}>{[["Fazendas novas","farms_created"],["Projetos novos","projects_created"],["Talhões novos","plots_created"],["Mapas a complementar","geometry_added"],["Preservados","preserved"],["Sem mapa","without_geometry"],["Plantios a sincronizar","plantings_synced"]].map(([label,key])=><Stat key={key} label={label} value={preview.stats[key]}/>)}</Stack>
        <Paper variant="outlined" sx={{p:2,borderRadius:2}}><Typography fontWeight={700}>Estrutura e códigos</Typography>
          {Object.entries(preview.farms).map(([key,farm])=><Box key={key} mt={1}><Typography component="div">{farm.name} · {farm.code} <Chip size="small" label={farm.id?"Existente":"Nova"} color={farm.id?"default":"success"}/></Typography>
            {Object.entries(preview.projects).filter(([,p])=>p.farm_key===key).map(([id,p])=><Typography key={id} sx={{pl:3,mt:.5}} color="text.secondary">{p.name} · {p.code} {p.id?"(existente)":"(novo)"}</Typography>)}</Box>)}
        </Paper>
        {preview.warnings.map((w,i)=><Alert key={i} severity="warning">{w}</Alert>)}
        {!!preview.rows.length&&<TableContainer component={Paper} variant="outlined" sx={{maxHeight:400}}><Table stickyHeader size="small"><TableHead><TableRow>{["Projeto","Talhão","Área oficial","Área KML","Ação / revisão"].map(x=><TableCell key={x}>{x}</TableCell>)}</TableRow></TableHead><TableBody>{preview.rows.map(r=><TableRow key={r.row}><TableCell>{r.project}</TableCell><TableCell>{r.plot}</TableCell><TableCell>{formatArea(r.area)}</TableCell><TableCell>{r.geometric_area==null?"—":formatArea(r.geometric_area)}</TableCell><TableCell><Chip size="small" color={r.action==="preserve"?"default":"success"} label={actionNames[r.action]}/>{r.warnings.map((w,i)=><Typography color="warning.main" variant="caption" display="block" key={i}>{w}</Typography>)}</TableCell></TableRow>)}</TableBody></Table></TableContainer>}
        <Alert severity="info">Novos projetos começam sem integrações externas ativadas. Configure FarmBox, FarmAplicações e Protheus depois do cadastro, se necessário.</Alert>
        <Divider/><FormControlLabel control={<Checkbox checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>} label="Revisei os nomes, códigos, áreas oficiais e avisos. Confirmo a gravação deste lote."/>
      </Stack>}
    </DialogContent>
    <DialogActions sx={{px:3,py:2,gap:1}}>
      <Button onClick={onClose} disabled={busy}>Cancelar</Button><Box flex={1}/>{step>0&&<Button onClick={()=>{setStep(step-1);setError("");setConfirmed(false);}} disabled={busy}>Voltar</Button>}
      <Button variant="contained" onClick={next} disabled={busy||(step===2&&!rows.length)||(step===3&&!confirmed)} startIcon={busy?<CircularProgress size={16} color="inherit"/>:undefined}>{nextLabel}</Button>
    </DialogActions>
  </Dialog>;
}
