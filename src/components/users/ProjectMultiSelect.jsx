import { Box, Button, Checkbox, FormControlLabel, IconButton, InputAdornment, Stack, TextField, Typography, Alert, CircularProgress } from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import { useEffect, useState } from "react";
import { farmRequest } from "../../services/farmApplicacoesApi";
import { getProjectsByFarm, sortProjects } from "./projectsCatalog";

const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();

const ProjectMultiSelect = ({
 label = "Projetos liberados", value = [], onChange,
 helperText = "Selecione os projetos liberados para este usuário.",
}) => {
	const selectedProjects = sortProjects(Array.isArray(value) ? value : []);
	const [liveProjects, setLiveProjects] = useState([]);
	const [catalogStatus, setCatalogStatus] = useState("loading");
	useEffect(() => {
		let active = true;
		farmRequest("project-catalog/").then(data => {
			if (!active) return;
			setLiveProjects(Array.isArray(data.projects) ? data.projects : []);
			setCatalogStatus("ready");
		}).catch(() => { if (active) setCatalogStatus("error"); });
		return () => { active = false; };
	}, []);
	// Keep the legacy catalog and every already assigned name. Append only new
	// Django projects, grouped under their actual farms, without granting access.
	const groups = getProjectsByFarm();
	const known = new Set(groups.flatMap(group => group.projetos));
	for (const project of liveProjects) {
		if (typeof project.name !== "string" || known.has(project.name)) continue;
		const farm = project.farm || "Outros";
		let group = groups.find(item => item.fazenda === farm);
		if (!group) { group = { fazenda: farm, projetos: [] }; groups.push(group); }
		group.projetos.push(project.name);
		known.add(project.name);
	}
	const remaining = selectedProjects.filter(name => !known.has(name));
	if (remaining.length) groups.push({ fazenda: "Projetos já liberados (fora do catálogo)", projetos: remaining });

	const emitChange = (nextProjects) => {
		onChange?.(sortProjects(nextProjects));
	};

	const toggleProject = (project) => {
		const alreadySelected = selectedProjects.includes(project);

		const nextProjects = alreadySelected
			? selectedProjects.filter((item) => item !== project)
			: [...selectedProjects, project];

		emitChange(nextProjects);
	};

	const selectFarmProjects = (projects = []) => {
		emitChange([...selectedProjects, ...projects]);
	};

	const clearFarmProjects = (projects = []) => {
		const projectsSet = new Set(projects);
		emitChange(selectedProjects.filter((project) => !projectsSet.has(project)));
	};

	const selectAllProjects = () => {
		emitChange([...selectedProjects, ...groups.flatMap(group => group.projetos)]);
	};

	const clearAllProjects = () => {
		emitChange([]);
	};


 const [query,setQuery] = useState("");
 const [onlySelected,setOnlySelected] = useState(false);
 const [expanded,setExpanded] = useState({});
 const term=normalize(query);
 const selectedSet=new Set(selectedProjects);
 const visibleGroups=groups.map(group=>({
  ...group, visible:sortProjects(group.projetos).filter(project=>
   (!onlySelected||selectedSet.has(project)) && (!term||normalize(group.fazenda).includes(term)||normalize(project).includes(term)))
 })).filter(group=>group.visible.length)
  .sort((a,b)=>a.fazenda.localeCompare(b.fazenda,"pt-BR"));
 const total=groups.reduce((n,group)=>n+group.projetos.length,0);
 const checkboxSx={p:.65,color:"text.secondary","&.Mui-checked, &.MuiCheckbox-indeterminate":{color:"primary.main"}};
 return <Box>
  <Stack direction="row" alignItems="baseline" justifyContent="space-between" spacing={1}>
   <Typography variant="body2" fontWeight={600}>{label}</Typography>
   <Typography variant="caption" color="text.secondary">{selectedProjects.length} de {total} liberados</Typography>
  </Stack>
  <Typography variant="caption" color="text.secondary" display="block" sx={{mb:1.25}}>{helperText}</Typography>
  <Box sx={{border:"1px solid",borderColor:"divider",borderRadius:"10px",overflow:"hidden",bgcolor:"background.paper"}}>
   <Box sx={{p:1.75,borderBottom:"1px solid",borderColor:"divider"}}>
    <TextField fullWidth size="small" placeholder="Buscar fazenda ou projeto" value={query} onChange={e=>{setQuery(e.target.value);setExpanded({})}}
     inputProps={{"aria-label":"Buscar fazenda ou projeto"}} InputProps={{startAdornment:<InputAdornment position="start"><SearchRoundedIcon fontSize="small"/></InputAdornment>}}/>
    <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap spacing={1} sx={{mt:1}}>
     <FormControlLabel sx={{m:0,mr:"auto"}} control={<Checkbox size="small" checked={onlySelected} onChange={e=>{setOnlySelected(e.target.checked);setExpanded({})}} sx={checkboxSx}/>} label={<Typography variant="caption">Somente liberados</Typography>}/>
     <Button size="small" onClick={selectAllProjects} disabled={selectedProjects.length===total} sx={{textTransform:"none",color:"#364b57","&:hover":{bgcolor:"#e5edf1",color:"#26343c"}}}>Selecionar todos</Button>
     <Button size="small" color="error" onClick={clearAllProjects} disabled={!selectedProjects.length} sx={{textTransform:"none"}}>Limpar seleção</Button>
    </Stack>
    {(term||onlySelected)&&<Typography variant="caption" color="text.secondary">As ações gerais e as caixas das fazendas afetam todos os projetos do catálogo ou da fazenda, inclusive os ocultos pelo filtro.</Typography>}
   </Box>
   {catalogStatus==="loading"&&<Stack direction="row" alignItems="center" spacing={1} sx={{p:1.25}}><CircularProgress size={14}/><Typography variant="caption">Consultando catálogo Django…</Typography></Stack>}
   {catalogStatus==="error"&&<Alert severity="warning" sx={{borderRadius:0}}>Catálogo Django indisponível. Projetos existentes preservados; reabra o painel para tentar novamente.</Alert>}
   <Box sx={{maxHeight:420,overflowY:"auto"}}>
    {visibleGroups.map(group=>{
     const all=sortProjects(group.projetos);
     const count=all.filter(name=>selectedSet.has(name)).length;
     const isOpen=expanded[group.fazenda]??Boolean(term||onlySelected||count);
     return <Box key={group.fazenda} sx={{borderBottom:"1px solid",borderColor:"divider","&:last-child":{borderBottom:0}}}>
      <Stack direction="row" alignItems="center" sx={{px:1.25,py:.85,bgcolor:"#f1f4f6","&:hover":{bgcolor:"#e6edf1"}}}>
       <Checkbox size="small" checked={count===all.length&&all.length>0} indeterminate={count>0&&count<all.length}
        inputProps={{"aria-label":"Selecionar fazenda inteira: "+group.fazenda,title:"Selecionar todos os projetos da fazenda"}}
        onChange={()=>count===all.length?clearFarmProjects(all):selectFarmProjects(all)} sx={checkboxSx}/>
       <Button size="small" onClick={()=>setExpanded(v=>({...v,[group.fazenda]:!isOpen}))}
        aria-expanded={isOpen} sx={{flex:1,justifyContent:"flex-start",textAlign:"left",color:"text.primary",textTransform:"none",minWidth:0,"&:hover":{bgcolor:"#dce8ee",color:"#26343c"}}}>
        <Typography variant="body2" fontWeight={600}>{group.fazenda}</Typography>
       </Button>
       <Typography variant="caption" color="text.secondary" sx={{whiteSpace:"nowrap"}}>{count}/{all.length}</Typography>
       <IconButton size="small" aria-label={(isOpen?"Recolher ":"Expandir ")+group.fazenda} aria-expanded={isOpen} onClick={()=>setExpanded(v=>({...v,[group.fazenda]:!isOpen}))}>{isOpen?<ExpandMoreRoundedIcon fontSize="small"/>:<ChevronRightRoundedIcon fontSize="small"/>}</IconButton>
      </Stack>
      {isOpen&&<Box sx={{px:1.25,py:.75,display:"flex",flexDirection:"column",gap:1}}>{group.visible.map(project=>
       <FormControlLabel key={project} sx={{m:0,pl:2,pr:1,display:"flex",minHeight:36,borderRadius:"6px",bgcolor:selectedSet.has(project)?"#edf5f0":"transparent","&:hover":{bgcolor:selectedSet.has(project)?"#dcece2":"#edf2f5"}}}
        control={<Checkbox size="small" checked={selectedSet.has(project)} onChange={()=>toggleProject(project)} sx={checkboxSx}/>}
        label={<Typography variant="body2">{project}</Typography>}/>
      )}</Box>}
     </Box>
    })}
    {!visibleGroups.length&&<Typography variant="body2" color="text.secondary" sx={{p:2,textAlign:"center"}}>Nenhum projeto encontrado.</Typography>}
   </Box>
  </Box>
 </Box>;
};
export default ProjectMultiSelect;
