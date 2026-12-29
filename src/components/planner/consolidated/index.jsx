import { useEffect, useMemo, useRef, useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, IconButton, LinearProgress, MenuItem, Paper, Radio, RadioGroup, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import { plannerApi, errorMessage } from "../api";
import { formatArea } from "../geometry";
import { WorkspaceLayout, CatalogSkeleton } from "../loading";
import ConsolidatedMap from "./map";
import useConsolidatedData, { dataKey } from "./useConsolidatedData";
import { consolidateRows, filterRows, projectCodes, projectName, sortedProjects, totals, validPolygon } from "./rows";
import { downloadConsolidatedKml, downloadConsolidatedPdf } from "./exports";

const EMPTY={projetos:[],safras:[],ciclos:[],permissions:{}};
function Choice({label,items,field,value,onChange,disabled}){
  return <TextField select fullWidth size="small" label={label} value={value} onChange={e=>onChange(e.target.value)} disabled={disabled}>
    <MenuItem value="">Selecionar</MenuItem>{items.map(i=><MenuItem key={i.id} value={i.id}>{i[field]}</MenuItem>)}
  </TextField>;
}
function MultiFilter({label,items,value,onChange,disabled}){
  return <TextField select fullWidth size="small" label={label} value={value} disabled={disabled}
    SelectProps={{multiple:true,renderValue:ids=>ids.length?ids.map(id=>items.find(x=>x.id===id)?.name||id).join(", "):"Todas",MenuProps:{PaperProps:{sx:{maxHeight:320}}}}}
    onChange={e=>onChange(e.target.value)}>
    {items.map(i=><MenuItem key={i.id} value={i.id}><Checkbox size="small" checked={value.includes(i.id)}/>{i.name}</MenuItem>)}
  </TextField>;
}
function filterOptions(rows,idField,nameField){
  return [...new Map(rows.filter(r=>r.source[idField]!=null&&r.source[nameField]).map(r=>[String(r.source[idField]),{id:String(r.source[idField]),name:r.source[nameField]}])).values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
}
const pdfOptions=[
  {id:"overview",title:"Mapa geral",description:"Todos os projetos georreferenciados na mesma folha."},
  {id:"sheet",title:"Prancha de projetos",description:"Até seis mapas independentes por página."},
  {id:"report",title:"Relatório completo",description:"Resumo consolidado, mapas individuais e tabelas de todos os talhões."},
];
export default function ConsolidatedWorkspace({active,initial,onIndividual,onEdit,refreshRequest}){
  const [catalog,setCatalog]=useState(EMPTY),[catalogLoading,setCatalogLoading]=useState(true),[catalogError,setCatalogError]=useState(""),[catalogRevision,setCatalogRevision]=useState(0);
  const [ids,setIds]=useState([]),[safra,setSafra]=useState(""),[ciclo,setCiclo]=useState(""),[mode,setMode]=useState("base");
  const [cultures,setCultures]=useState([]),[varieties,setVarieties]=useState([]),[excluded,setExcluded]=useState(new Set()),[expanded,setExpanded]=useState(null),[focus,setFocus]=useState(null),[plotSearch,setPlotSearch]=useState("");
  const [dialog,setDialog]=useState(""),[format,setFormat]=useState("sheet"),[colorMode,setColorMode]=useState("color"),[paper,setPaper]=useState("a4"),[operation,setOperation]=useState(""),[exporting,setExporting]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const initialized=useRef(false),initialRef=useRef(initial);
  useEffect(()=>{
    let live=true;setCatalogLoading(true);setCatalogError("");
    plannerApi.options().then(data=>{
      if(!live)return;
      setCatalog(data);
      const find=(items,id)=>items.find(i=>String(i.id)===String(id))?.id??"";
      if(!initialized.current){
        const f=initialRef.current||{};
        const selected=find(data.projetos,f.projeto_id);
        setIds(selected!==""?[selected]:[]);
        setSafra(find(data.safras,f.safra_id));setCiclo(find(data.ciclos,f.ciclo_id));
        initialized.current=true;
      }else{
        setIds(old=>old.filter(id=>data.projetos.some(p=>p.id===id)));
        setSafra(old=>find(data.safras,old));setCiclo(old=>find(data.ciclos,old));
      }
    }).catch(e=>{if(live)setCatalogError(errorMessage(e));}).finally(()=>{if(live)setCatalogLoading(false);});
    return()=>{live=false;};
  },[catalogRevision]);
  const projects=useMemo(()=>sortedProjects(catalog.projetos),[catalog.projetos]);
  const ordered=useMemo(()=>projects.filter(p=>ids.includes(p.id)),[projects,ids]);
  const {results,ready,refresh}=useConsolidatedData(ids,safra,ciclo,mode,active);
  const handledRefresh=useRef(null);
  useEffect(()=>{
    if(refreshRequest&&handledRefresh.current!==refreshRequest){handledRefresh.current=refreshRequest;refresh(refreshRequest.projectId);}
  },[refreshRequest,refresh]);
  const codes=useMemo(()=>projectCodes(projects),[projects]);
  const groups=useMemo(()=>ordered.map(project=>{
    const data=results[dataKey(project.id,safra,ciclo,mode)];
    return {project,data,rows:data?.base?consolidateRows(project,data,mode,codes[project.id]):[]};
  }),[ordered,results,safra,ciclo,mode,codes]);
  const loaded=groups.filter(g=>g.data?.base).length;
  const failures=groups.filter(g=>g.data?.error);
  const loading=ready&&groups.length>loaded+failures.length;
  const allRows=useMemo(()=>groups.flatMap(g=>g.rows),[groups]);
  const cultureOptions=useMemo(()=>filterOptions(allRows,"cultura_id","cultura"),[allRows]);
  const varietyOptions=useMemo(()=>filterOptions(filterRows(allRows,cultures,[]),"variedade_id","variedade"),[allRows,cultures]);
  const rows=useMemo(()=>filterRows(allRows,cultures,varieties),[allRows,cultures,varieties]);
  const selectedRows=useMemo(()=>rows.filter(row=>!excluded.has(row.key)),[rows,excluded]);
  const total=useMemo(()=>totals(selectedRows),[selectedRows]);
  const selectionProjects=new Set(selectedRows.map(row=>row.projectId)).size;
  const allSelected=rows.length>0&&rows.every(row=>!excluded.has(row.key));
  const complete=ready&&!catalogLoading&&!catalogError&&groups.length>0&&loaded===groups.length&&!failures.length;
  const canExport=complete&&selectedRows.some(validPolygon)&&!exporting;
  const clearScope=()=>{setExcluded(new Set());setCultures([]);setVarieties([]);setFocus(null);setError("");setNotice("");};
  const changeIds=next=>{setIds(next);setError("");setNotice("");setFocus(null);};
  const changeMode=next=>{if(next&&next!==mode){setMode(next);clearScope();}};
  const toggle=key=>setExcluded(old=>{const next=new Set(old);if(next.has(key))next.delete(key);else next.add(key);return next;});
  const toggleGroup=(groupRows,checked)=>setExcluded(old=>{const next=new Set(old);groupRows.forEach(r=>checked?next.delete(r.key):next.add(r.key));return next;});
  const openExport=kind=>{setError("");setNotice("");setDialog(kind);};
  const exportFile=async()=>{
    if(!canExport)return;
    setExporting(true);setError("");setNotice("");
    try{
      await new Promise(resolve=>window.requestAnimationFrame(()=>window.setTimeout(resolve,0)));
      const safraName=catalog.safras.find(x=>x.id===safra)?.safra||"",cicloName=catalog.ciclos.find(x=>x.id===ciclo)?.ciclo||"";
      const subtitle=mode==="base"?"Mapa base":`Safra ${safraName} | Ciclo ${cicloName} | ${mode==="planejamento"?"Planejamento":"Executado"}`;
      const meta={title:operation.trim()||"Mapa consolidado de projetos",subtitle,mode,colorMode,paper,
        filename:["mapa_consolidado",mode,mode==="base"?"":safraName,mode==="base"?"":"ciclo_"+cicloName,colorMode==="blank"?"sem_cores":"colorido"].filter(Boolean).join("_").replace(/[^\w.-]+/g,"_")};
      if(dialog==="kml")downloadConsolidatedKml(selectedRows,meta);
      else downloadConsolidatedPdf(selectedRows,meta,format);
      setDialog("");setNotice("Arquivo gerado. "+selectionProjects+" projeto(s), "+total.count+" talhão(ões)."+(total.missing?" "+total.missing+" sem contorno válido não aparecem no mapa.":""));
    }catch(e){setError(errorMessage(e));}finally{setExporting(false);}
  };
  const editRow=row=>{
    onEdit({projeto_id:row.projectId,safra_id:safra,ciclo_id:ciclo,kind:row.kind,id:row.id,mode:row.kind==="base"?"base":mode});
  };
  const allowedEdit=row=>row.kind==="base"?catalog.permissions?.edit_base&&!row.source.talhao_origem_id:validPolygon(row)&&catalog.permissions?.edit&&!row.source.finalizado_colheita;
  return <Box sx={{display:active?"block":"none",p:1,minWidth:0,bgcolor:"background.default",border:"1px solid",borderColor:"divider",borderRadius:1}}>
    <Stack direction={{xs:"column",sm:"row"}} justifyContent="space-between" alignItems={{sm:"center"}} spacing={1} mb={1}>
      <Typography variant="h4" fontWeight="bold">Planejamento de Safra</Typography>
      <Stack direction="row" spacing={1} flexWrap="wrap">
        <Button size="small" variant="outlined" onClick={onIndividual} disabled={exporting}>Projeto individual</Button>
        <Button size="small" variant="contained" disabled aria-pressed="true">Consolidado</Button>
        <Button size="small" variant="outlined" onClick={()=>catalogError?setCatalogRevision(v=>v+1):refresh()} disabled={catalogLoading||exporting}>Atualizar</Button>
      </Stack>
    </Stack>
    <WorkspaceLayout>
      <Paper variant="outlined" sx={{gridArea:"controls",p:1.25,minWidth:0,maxHeight:{lg:"calc(var(--planner-map-height) * .62)"},overflowY:"auto"}}>
        {catalogLoading?<CatalogSkeleton/>:catalogError?<Alert severity="error">{catalogError}</Alert>:<Stack spacing={1}>
          <Autocomplete multiple disableCloseOnSelect size="small" options={projects} value={ordered} isOptionEqualToValue={(a,b)=>a.id===b.id} getOptionLabel={projectName}
            onChange={(_,next)=>changeIds(next.map(p=>p.id))} disabled={exporting} limitTags={1}
            renderTags={value=><Typography variant="body2" sx={{pl:.5}}>{value.length} selecionados</Typography>}
            renderOption={(props,p,{selected})=><li {...props} key={p.id}><Checkbox size="small" checked={selected} sx={{mr:.5}}/>{projectName(p)}</li>}
            renderInput={params=><TextField {...params} label="Projetos" placeholder={ids.length?"":"Buscar projetos"}/>}
          />
          <Stack direction="row" spacing={1}>
            <Button size="small" fullWidth variant="outlined" disabled={exporting||!projects.length} onClick={()=>changeIds(projects.map(p=>p.id))}>Todos ({projects.length})</Button>
            <Button size="small" fullWidth disabled={!ids.length||exporting} onClick={()=>{changeIds([]);clearScope();}}>Limpar</Button>
          </Stack>
          <Stack direction="row" spacing={1}>
            <Choice label="Safra" items={catalog.safras} field="safra" value={safra} disabled={exporting} onChange={v=>{setSafra(v);clearScope();}}/>
            <Choice label="Ciclo" items={catalog.ciclos} field="ciclo" value={ciclo} disabled={exporting} onChange={v=>{setCiclo(v);clearScope();}}/>
          </Stack>
          <ToggleButtonGroup exclusive value={mode} onChange={(_,v)=>changeMode(v)} size="small" fullWidth disabled={exporting}>
            <ToggleButton value="base">Mapa base</ToggleButton><ToggleButton value="planejamento">Planejamento</ToggleButton><ToggleButton value="executado">Executado</ToggleButton>
          </ToggleButtonGroup>
          {mode!=="base"&&<Stack direction="row" spacing={1}>
            <MultiFilter label="Cultura" items={cultureOptions} value={cultures} onChange={v=>{setCultures(v);setVarieties([]);}} disabled={!complete||exporting}/>
            <MultiFilter label="Variedade" items={varietyOptions} value={varieties} onChange={setVarieties} disabled={!complete||exporting}/>
          </Stack>}
          {loading&&<Box><LinearProgress variant="determinate" value={(loaded+failures.length)/groups.length*100}/><Typography variant="caption">{loaded+failures.length} de {groups.length} projetos consultados</Typography></Box>}
          {!!failures.length&&<Alert severity="error" action={<Button color="inherit" size="small" onClick={()=>refresh()}>Repetir</Button>}>{failures.length} projeto(s) com falha. Exportação bloqueada até concluir a consulta.</Alert>}
          {!ready&&<Alert severity="info">Selecione a safra e o ciclo para visualizar plantios.</Alert>}
          <Box sx={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:.5}}>
            {[["Projetos",selectionProjects],["Talhões",total.count],[mode==="base"?"Área":"Planejado",formatArea(total.planned)],...(mode==="base"?[]:[["Executado",formatArea(total.executed)],["Falta plantar",formatArea(total.remaining)]])].map(([label,value])=><Box key={label} sx={{p:.75,border:"1px solid",borderColor:"divider",borderRadius:1,minWidth:0}}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography fontSize={13} fontWeight={700} sx={{overflowWrap:"anywhere"}}>{value}</Typography></Box>)}
          </Box>
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" fullWidth size="small" disabled={!canExport} onClick={()=>openExport("kml")}>KML</Button>
            <Button variant="contained" fullWidth size="small" disabled={!canExport} onClick={()=>openExport("pdf")}>Exportar PDF</Button>
          </Stack>
          {total.missing>0&&<Typography variant="caption" color="warning.main">{total.missing} talhão(ões) selecionado(s) sem contorno. Constam nas tabelas, mas não no mapa/KML.</Typography>}
          {error&& !dialog&&<Alert severity="error">{error}</Alert>}{notice&&<Alert severity="success" onClose={()=>setNotice("")}>{notice}</Alert>}
        </Stack>}
      </Paper>
      <Paper variant="outlined" sx={{gridArea:"map",minWidth:0,height:{xs:400,lg:"100%"},overflow:"hidden"}}>
        {active&&rows.some(validPolygon)?<ConsolidatedMap rows={rows} excluded={excluded} focus={focus} onToggle={exporting?()=>{}:toggle}/>:<Box sx={{height:"100%",display:"grid",placeItems:"center",p:2}}><Typography color="text.secondary" textAlign="center">{loading?"Carregando mapas dos projetos...":!ids.length?"Selecione os projetos para visualizar o mapa.":!ready?"Selecione safra e ciclo.":"Nenhum contorno disponível para os filtros."}</Typography></Box>}
      </Paper>
      <Paper variant="outlined" sx={{gridArea:"list",p:1.25,minWidth:0,minHeight:0,overflowY:"auto",maxHeight:{xs:600,lg:"none"}}}>
        <Stack spacing={1}>
          <Stack direction="row" alignItems="center" justifyContent="space-between"><Typography fontWeight={700}>Projetos e talhões</Typography><Button size="small" disabled={!rows.length||exporting} onClick={()=>toggleGroup(rows,!allSelected)}>{allSelected?"Desmarcar todos":"Selecionar todos"}</Button></Stack>
          <TextField size="small" fullWidth placeholder="Buscar projeto ou talhão" value={plotSearch} onChange={e=>setPlotSearch(e.target.value)}/>
          {groups.map(({project,data,rows:groupAll})=>{
            const groupRows=filterRows(groupAll,cultures,varieties);
            const q=plotSearch.trim().toLocaleLowerCase("pt-BR");
            const visible=groupRows.filter(r=>!q||projectName(project).toLocaleLowerCase("pt-BR").includes(q)||String(r.name).toLocaleLowerCase("pt-BR").includes(q));
            if(q&&!visible.length&&!projectName(project).toLocaleLowerCase("pt-BR").includes(q))return null;
            const selected=groupRows.filter(r=>!excluded.has(r.key));
            return <Accordion key={project.id} disableGutters elevation={0} expanded={expanded===project.id||Boolean(q)} onChange={(_,v)=>setExpanded(v?project.id:null)} sx={{border:"1px solid",borderColor:"divider",borderRadius:"4px!important","&:before":{display:"none"}}}>
              <AccordionSummary expandIcon={<ExpandMoreIcon/>} sx={{px:.75,"& .MuiAccordionSummary-content":{my:.5,minWidth:0,alignItems:"center",gap:.25}}}>
                <Checkbox size="small" checked={!!groupRows.length&&selected.length===groupRows.length} indeterminate={selected.length>0&&selected.length<groupRows.length} disabled={!groupRows.length||exporting} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()} onChange={e=>toggleGroup(groupRows,e.target.checked)} inputProps={{"aria-label":"Selecionar talhões de "+projectName(project)}}/>
                <Box flex={1} minWidth={0}><Typography fontSize={13} fontWeight={700} sx={{overflowWrap:"anywhere"}}>{projectName(project)}</Typography><Typography variant="caption" color="text.secondary">{data?.error?"Falha na consulta":!data?.base?(ready?"Carregando...":"Aguardando filtros"):selected.length+"/"+groupRows.length+" talhões · "+formatArea(totals(selected).planned)}</Typography></Box>
                <Tooltip title="Localizar projeto"><span><IconButton size="small" component="span" role="button" tabIndex={0} disabled={!groupRows.some(validPolygon)} onClick={e=>{e.stopPropagation();setFocus({id:project.id});}} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();setFocus({id:project.id});}}}><MyLocationIcon fontSize="small"/></IconButton></span></Tooltip>
              </AccordionSummary>
              <AccordionDetails sx={{p:.75,pt:0}}>
                {data?.error?<Alert severity="error">{data.error}</Alert>:!data?.base?(ready?<CircularProgress size={20}/>:<Typography variant="caption">Selecione safra e ciclo.</Typography>):!visible.length?<Typography variant="caption" color="text.secondary">Nenhum talhão neste filtro.</Typography>:visible.map(row=><Stack key={row.key} direction="row" alignItems="center" spacing={.5} sx={{borderTop:"1px solid",borderColor:"divider",py:.15}}>
                  <Checkbox size="small" checked={!excluded.has(row.key)} disabled={exporting} onChange={()=>toggle(row.key)} inputProps={{"aria-label":"Selecionar "+row.name+" — "+row.projectName}} sx={{p:.5}}/>
                  <Box sx={{width:10,height:10,bgcolor:row.color,border:"1px solid #8a9299",flexShrink:0}}/>
                  <Box flex={1} minWidth={0}><Typography variant="body2" fontWeight={600}>{row.name}{!validPolygon(row)?" *":""}</Typography>{row.kind==="plantio"&&<Typography variant="caption" color="text.secondary" noWrap display="block">{row.culture||"Sem cultura"} · {row.status}</Typography>}</Box>
                  <Typography variant="caption" sx={{whiteSpace:"nowrap"}}>{formatArea(row.planned)}</Typography>
                  {allowedEdit(row)&&<Tooltip title="Editar no Planner individual"><IconButton size="small" disabled={!complete||exporting} onClick={()=>editRow(row)} aria-label={"Editar "+row.name+" — "+row.projectName}><EditOutlinedIcon fontSize="small"/></IconButton></Tooltip>}
                </Stack>)}
              </AccordionDetails>
            </Accordion>;
          })}
          {!groups.length&&<Typography variant="body2" color="text.secondary">Selecione os projetos acima.</Typography>}
        </Stack>
      </Paper>
    </WorkspaceLayout>
    <Dialog open={!!dialog} onClose={()=>!exporting&&setDialog("")} fullWidth maxWidth="sm">
      <DialogTitle>{dialog==="kml"?"Exportar KML consolidado":"Exportar PDF consolidado"}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          <Typography variant="body2" color="text.secondary">{selectionProjects} projetos · {total.count} talhões · {formatArea(total.planned)}</Typography>
          {dialog==="pdf"&&<>
            <Typography fontWeight={700}>Formato</Typography>
            <RadioGroup value={format} onChange={e=>setFormat(e.target.value)}>
              {pdfOptions.map(option=><FormControlLabel key={option.id} value={option.id} disabled={exporting} control={<Radio size="small"/>} label={<Box><Typography variant="body2" fontWeight={700}>{option.title}</Typography><Typography variant="caption" color="text.secondary">{option.description}</Typography></Box>}/>)}
            </RadioGroup>
            <TextField select size="small" label="Tamanho do papel" value={paper} onChange={e=>setPaper(e.target.value)} disabled={exporting}><MenuItem value="a4">A4 (paisagem)</MenuItem><MenuItem value="a3">A3 (paisagem)</MenuItem><MenuItem value="a2">A2 (paisagem)</MenuItem></TextField>
            <Divider/>
          </>}
          <Typography fontWeight={700}>Cores dos talhões</Typography>
          <RadioGroup value={colorMode} onChange={e=>setColorMode(e.target.value)}>
            <FormControlLabel value="color" disabled={exporting} control={<Radio size="small"/>} label="Colorido — conforme cultura / status"/>
            <FormControlLabel value="blank" disabled={exporting} control={<Radio size="small"/>} label={dialog==="pdf"?"Em branco — para pintar no campo":"Sem preenchimento — apenas contornos"}/>
          </RadioGroup>
          {mode==="base"&&colorMode==="color"&&<Typography variant="caption" color="text.secondary">O mapa base não possui cores de cultura. Selecione Planejamento ou Executado para usar a paleta dos plantios.</Typography>}
          <TextField size="small" label="Título da operação (opcional)" value={operation} onChange={e=>setOperation(e.target.value)} inputProps={{maxLength:100}} disabled={exporting}/>
          {!!total.missing&&<Alert severity="warning">{total.missing} talhão(ões) sem geometria válida não serão desenhados.</Alert>}
          {error&&<Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions><Button disabled={exporting} onClick={()=>setDialog("")}>Cancelar</Button><Button variant="contained" disabled={!canExport} onClick={exportFile}>{exporting?<CircularProgress size={20}/>:"Gerar arquivo"}</Button></DialogActions>
    </Dialog>
  </Box>;
}
