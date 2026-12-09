import { Avatar, Box, Button, CircularProgress, IconButton, InputAdornment, MenuItem, Stack, TextField, Tooltip, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import BlockRoundedIcon from "@mui/icons-material/BlockRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { memo, useDeferredValue, useMemo, useState } from "react";
import { sortProjects } from "./projectsCatalog";

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
	day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit",
});

const formatDate = (value) => {
	if (!value) return "—";

	const d = new Date(value);

	if (Number.isNaN(d.getTime())) return "—";

	return dateFormatter.format(d);
};

const normalizeText = (value) =>
	String(value || "")
		.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
		.trim()
		.toLowerCase();

const getProviderValue = (providerData, key) => {
	if (!Array.isArray(providerData)) return "";

	const provider = providerData.find((item) => item?.[key]);

	return provider?.[key] || "";
};

const getInitials = (name, email) => {
	const base = name || email || "?";
	const parts = base.trim().split(" ").filter(Boolean);

	if (parts.length >= 2) {
		return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
	}

	return base.slice(0, 2).toUpperCase();
};

const UsersTable = ({
	users,
	actionLoadingUid = "",
	onOpenUser,
	onToggleStatus,
	onRevokeSessions,
	onCopyUid,
}) => {


	const [search, setSearch] = useState("");
	// Keep typing urgent; React can interrupt the expensive results render.
	const deferredSearch = useDeferredValue(search);
	const [statusFilter, setStatusFilter] = useState("all");
	const [roleFilter, setRoleFilter] = useState("all");
	const [appFilter, setAppFilter] = useState("all");
	const [unitFilter, setUnitFilter] = useState("all");

	const normalizedUsers = useMemo(() => {
		if (Array.isArray(users)) return users;
		if (users && typeof users === "object") return Object.values(users);
		return [];
	}, [users]);

	const mappedUsers = useMemo(() => {
		return normalizedUsers
			.map((u) => {
				const providerPhone = getProviderValue(u?.providerData, "phoneNumber");
				const providerEmail = getProviderValue(u?.providerData, "email");
				const providerDisplayName = getProviderValue(
					u?.providerData,
					"displayName"
				);

				const customClaims = u?.customClaims || {};
				const displayName = u.displayName || providerDisplayName || "";

				const isActive =
					customClaims.isActive !== undefined
						? !!customClaims.isActive
						: !u.disabled;

				const projetosLiberados = Array.isArray(customClaims.projetosLiberados)
					? sortProjects(customClaims.projetosLiberados)
					: [];

				return {
					original: u,
					uid: u.uid,
					displayName,
					email: u.email || providerEmail || "",
					phoneNumber: u.phoneNumber || providerPhone || "",
					disabled: !!u.disabled,
					emailVerified: !!u.emailVerified,
					admin: !!customClaims.admin,
					isActive,
					isBalanca: !!customClaims.isBalanca,
					isDefensivos: !!customClaims.isDefensivos,
					isVendas: !!customClaims.isVendas,
					unidadeOp: customClaims.unidadeOp || "",
					category: customClaims.category || "",
					lastSignInTime: u?.metadata?.lastSignInTime || "",
					creationTime: u?.metadata?.creationTime || "",
					lastRefreshTime: u?.metadata?.lastRefreshTime || "",
					tokensValidAfterTime: u?.tokensValidAfterTime || "",
					projetosLiberados,
					searchText: normalizeText([displayName, u.email || providerEmail || "", u.phoneNumber || providerPhone || "", u.uid, customClaims.unidadeOp || "", customClaims.category || "", ...projetosLiberados].join(" ")),
				};
			})
			.sort((a, b) =>
				(a.displayName || a.email || "").localeCompare(
					b.displayName || b.email || ""
				)
			);
	}, [normalizedUsers]);

	const unidades = useMemo(() => {
		const values = mappedUsers
			.map((user) => user.unidadeOp)
			.filter(Boolean)
			.sort((a, b) => a.localeCompare(b));

		return [...new Set(values)];
	}, [mappedUsers]);

	const moduleCounts = useMemo(() => {
		return mappedUsers.reduce((counts, user) => {
			if (user.isBalanca) counts.isBalanca++;
			if (user.isDefensivos) counts.isDefensivos++;
			if (user.isVendas) counts.isVendas++;
			return counts;
		}, { isBalanca: 0, isDefensivos: 0, isVendas: 0 });
	}, [mappedUsers]);

	const filteredUsers = useMemo(() => {
		const term = normalizeText(deferredSearch);
		return mappedUsers.filter((u) => {
			if (term && !u.searchText.includes(term)) return false;

			if (statusFilter === "active" && !u.isActive) return false;
			if (statusFilter === "inactive" && u.isActive) return false;

			if (roleFilter === "admin" && !u.admin) return false;
			if (roleFilter === "regular" && u.admin) return false;

			if (appFilter === "balanca" && !u.isBalanca) return false;
			if (appFilter === "defensivos" && !u.isDefensivos) return false;
			if (appFilter === "vendas" && !u.isVendas) return false;

			if (unitFilter !== "all" && u.unidadeOp !== unitFilter) return false;

			return true;
		});
	}, [mappedUsers, deferredSearch, statusFilter, roleFilter, appFilter, unitFilter]);


 const inputSx={"& .MuiOutlinedInput-root":{borderRadius:"8px"}};
 const resetFilters=()=>{setSearch("");setStatusFilter("all");setRoleFilter("all");setAppFilter("all");setUnitFilter("all")};
 const hasFilters=Boolean(search||statusFilter!=="all"||roleFilter!=="all"||appFilter!=="all"||unitFilter!=="all");
 return <Box sx={{width:"100%",minWidth:0}}>
  <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr 1fr",md:"minmax(220px,2fr) repeat(4,minmax(105px,1fr))"},gap:1.75,mb:2.5}}>
   <TextField size="small" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar usuário, UID ou projeto" inputProps={{"aria-label":"Buscar usuário, UID ou projeto"}} sx={{...inputSx,gridColumn:{xs:"1 / -1",md:"auto"}}} InputProps={{startAdornment:<InputAdornment position="start"><SearchRoundedIcon fontSize="small"/></InputAdornment>}}/>
   <TextField select size="small" label="Status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} sx={inputSx}><MenuItem value="all">Todos</MenuItem><MenuItem value="active">Ativos</MenuItem><MenuItem value="inactive">Inativos</MenuItem></TextField>
   <TextField select size="small" label="Perfil" value={roleFilter} onChange={e=>setRoleFilter(e.target.value)} sx={inputSx}><MenuItem value="all">Todos</MenuItem><MenuItem value="admin">Admins</MenuItem><MenuItem value="regular">Regulares</MenuItem></TextField>
   <TextField select size="small" label="App" value={appFilter} onChange={e=>setAppFilter(e.target.value)} sx={inputSx}><MenuItem value="all">Todos</MenuItem><MenuItem value="balanca">Balança</MenuItem><MenuItem value="defensivos">Defensivos</MenuItem><MenuItem value="vendas">Vendas</MenuItem></TextField>
   <TextField select size="small" label="Unidade" value={unitFilter} onChange={e=>setUnitFilter(e.target.value)} sx={inputSx}><MenuItem value="all">Todas</MenuItem>{unidades.map(unidade=><MenuItem key={unidade} value={unidade}>{unidade}</MenuItem>)}</TextField>
  </Box>
  <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap" useFlexGap sx={{mb:2.5}}>
   <Typography variant="body2" color="text.secondary">{filteredUsers.length} de {mappedUsers.length} usuários</Typography>
   {hasFilters&&<Button size="small" onClick={resetFilters} sx={{textTransform:"none",color:"text.primary"}}>Limpar filtros</Button>}
   <Box sx={{flex:1}}/>
   {[[ "Balança","isBalanca"],["Defensivos","isDefensivos"],["Vendas","isVendas"]].map(([label,key])=><Typography key={key} variant="caption" color="text.secondary">{label}: <Box component="span" sx={{fontWeight:650,color:"text.primary"}}>{moduleCounts[key]}</Box></Typography>)}
  </Stack>
  <UserResults filteredUsers={filteredUsers} actionLoadingUid={actionLoadingUid} onOpenUser={onOpenUser} onToggleStatus={onToggleStatus} onRevokeSessions={onRevokeSessions} onCopyUid={onCopyUid}/>
 </Box>;
};
// Isolate MUI table rendering from the urgent search input update.
const UserResults = memo(function UserResults({filteredUsers, actionLoadingUid, onOpenUser, onToggleStatus, onRevokeSessions, onCopyUid}) {
 return (
  <TableContainer sx={{border:"1px solid",borderColor:"divider",borderRadius:"10px",maxHeight:{xs:"none",md:"max(320px, calc(100dvh - 390px))"},bgcolor:"background.paper"}}>
   <Table stickyHeader size="small" sx={{minWidth:{xs:0,md:1050},display:{xs:"block",md:"table"},"&& .MuiTableCell-root":{padding:{xs:"10px 12px !important",md:"14px 18px !important"},border:"0 !important",borderBottom:"1px solid #e1e6ea !important",color:"#26343c !important",verticalAlign:"middle !important",backgroundImage:"none !important"},"&& .MuiTableCell-head":{padding:"13px 18px !important",backgroundColor:"#dde6eb !important",color:"#33434d !important",fontWeight:700,fontSize:13,whiteSpace:"nowrap",borderBottom:"1px solid #c7d3da !important",textAlign:"left"},"&& .MuiTableCell-head.MuiTableCell-alignRight":{textAlign:"right"},"&& .MuiTableBody-root .MuiTableRow-root":{color:"#26343c !important",backgroundColor:"#fff !important"},"&& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even)":{backgroundColor:"#fafbfc !important"},"&& .MuiTableBody-root .MuiTableRow-root .MuiTableCell-root":{backgroundColor:"transparent !important"},"&& .MuiTableBody-root .MuiTableRow-root:hover":{backgroundColor:"#edf3f6 !important",color:"#26343c !important"},"&& .MuiTableBody-root .MuiTableRow-root:last-of-type .MuiTableCell-root":{borderBottom:"0 !important"},"&& .MuiTableHead-root .MuiTableRow-root":{height:"auto !important"}}}>
    <TableHead sx={{display:{xs:"none",md:"table-header-group"}}}><TableRow>{["Usuário","Status / perfil","Unidade / módulos","Projetos","Atividade","Ações"].map(label=><TableCell key={label} align={label==="Ações"?"right":"left"}>{label}</TableCell>)}</TableRow></TableHead>
    <TableBody sx={{display:{xs:"block",md:"table-row-group"}}}>
     {filteredUsers.map(user=><UserRow key={user.uid} user={user} busy={actionLoadingUid===user.uid} onOpenUser={onOpenUser} onToggleStatus={onToggleStatus} onRevokeSessions={onRevokeSessions} onCopyUid={onCopyUid}/>)} 
     {!filteredUsers.length&&<TableRow><TableCell colSpan={6}><Typography variant="body2" color="text.secondary" textAlign="center" sx={{py:4}}>Nenhum usuário encontrado. Ajuste os filtros ou limpe a busca.</Typography></TableCell></TableRow>}
    </TableBody>
   </Table>
  </TableContainer>
 );
});

const UserRow = memo(function UserRow({user, busy, onOpenUser, onToggleStatus, onRevokeSessions, onCopyUid}) {
 return <TableRow hover sx={{display:{xs:"grid",md:"table-row"},gridTemplateColumns:{xs:"minmax(0,1fr) minmax(0,1fr)"},"&.MuiTableRow-hover:hover":{bgcolor:"#f0f4f6"},"&:nth-of-type(even):not(:hover)":{bgcolor:"#fafbfc"},borderBottom:{xs:"1px solid",md:0},borderColor:"divider","&:last-child":{borderBottom:0},"& .MuiTableCell-root":{display:{xs:"block",md:"table-cell"},minWidth:0,borderBottom:{xs:0,md:"1px solid"},borderColor:"divider"},"& .MuiTableCell-root:first-of-type, & .MuiTableCell-root:last-of-type":{gridColumn:{xs:"1 / -1",md:"auto"}}}}>
       <TableCell sx={{width:{md:"27%"}}}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
         <Avatar sx={{width:40,height:40,flexShrink:0,fontSize:13,fontWeight:650,bgcolor:"#e4edf1",color:"#364b57"}}>{getInitials(user.displayName,user.email)}</Avatar>
         <Box sx={{minWidth:0}}>
          <Button size="small" onClick={()=>onOpenUser?.(user.original)} sx={{p:"2px 4px",ml:"-4px",minHeight:0,minWidth:0,color:"#26343c",textTransform:"none",fontWeight:650,textAlign:"left",justifyContent:"flex-start",lineHeight:1.4,"&:hover":{color:"#26343c",bgcolor:"#dce8ee",textDecoration:"underline"}}}>{user.displayName||"Sem nome"}</Button>
          <Typography variant="caption" color="text.secondary" display="block" sx={{overflowWrap:"anywhere"}}>{user.email||"—"}</Typography>
          {user.phoneNumber&&<Typography variant="caption" color="text.secondary" display="block">{user.phoneNumber}</Typography>}
          <Tooltip title={user.uid}><Typography variant="caption" color="text.secondary" display="block" noWrap sx={{maxWidth:210,fontSize:10.5}}>{user.uid}</Typography></Tooltip>
         </Box>
        </Stack>
       </TableCell>
       <TableCell>
        <Stack spacing={.5}>
         <Typography variant="body2" sx={{display:"flex",alignItems:"center",gap:.7,whiteSpace:"nowrap"}}><Box component="span" sx={{width:7,height:7,borderRadius:"50%",bgcolor:user.isActive?"success.main":"error.main"}}/>{user.isActive?"Ativo":"Inativo"}</Typography>
         <Typography variant="caption" color="text.secondary">{user.admin?"Administrador":"Regular"}</Typography>
        </Stack>
       </TableCell>
       <TableCell sx={{width:{md:"21%"}}}>
        <Typography variant="body2" fontWeight={550}>{user.unidadeOp||"Sem unidade"}</Typography>
        <Typography variant="caption" color="text.secondary" display="block">{user.category||"Sem categoria"}</Typography>
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={.6} sx={{mt:.65}}>
         {[["Balança",user.isBalanca],["Defensivos",user.isDefensivos],["Vendas",user.isVendas]].map(([label,active])=><Tooltip key={label} title={active?"Liberado":"Não liberado"}><Typography variant="caption" sx={{px:.8,py:.25,border:"1px solid",borderColor:active?"#d2e4da":"#e0e5e8",borderRadius:"6px",color:active?"#286747":"#65737c",textDecoration:active?"none":"line-through",bgcolor:active?"#edf5f0":"#f6f7f8"}}>{label}</Typography></Tooltip>)}
        </Stack>
       </TableCell>
       <TableCell sx={{width:{md:"18%"}}}>
        {user.projetosLiberados.length?<UserProjects projects={user.projetosLiberados}/>:<Typography variant="caption" color="text.secondary">Nenhum projeto</Typography>}
       </TableCell>
       <TableCell sx={{whiteSpace:{xs:"normal",md:"nowrap"}}}>
        <Typography variant="caption" color="text.secondary" display="block">Último acesso</Typography><Typography variant="body2">{formatDate(user.lastSignInTime)}</Typography>
        <Typography variant="caption" color="text.secondary" display="block" sx={{mt:.5}}>Criado: {formatDate(user.creationTime)}</Typography>
       </TableCell>
       <TableCell align="right">
        <Stack direction="row" spacing={.25} justifyContent="flex-end" alignItems="center" flexWrap="wrap" useFlexGap>
         <Tooltip title="Copiar UID"><IconButton size="small" aria-label="Copiar UID" onClick={()=>onCopyUid?.(user)}><ContentCopyRoundedIcon fontSize="small"/></IconButton></Tooltip>
         <Tooltip title={user.isActive?"Desativar usuário":"Ativar usuário"}><span><IconButton size="small" aria-label={user.isActive?"Desativar usuário":"Ativar usuário"} disabled={busy} onClick={()=>onToggleStatus?.(user.original)} color={user.isActive?"error":"success"}>{busy?<CircularProgress size={16}/>:user.isActive?<BlockRoundedIcon fontSize="small"/>:<CheckCircleRoundedIcon fontSize="small"/>}</IconButton></span></Tooltip>
         <Tooltip title="Revogar sessões"><span><IconButton size="small" aria-label="Revogar sessões" disabled={busy} onClick={()=>onRevokeSessions?.(user.original)}><LogoutRoundedIcon fontSize="small"/></IconButton></span></Tooltip>
         <Button size="small" variant="outlined" startIcon={<EditOutlinedIcon fontSize="small"/>} onClick={()=>onOpenUser?.(user.original)} sx={{textTransform:"none",borderRadius:"8px",color:"#364b57",borderColor:"#bdcbd2",bgcolor:"#fff",whiteSpace:"nowrap","&:hover":{bgcolor:"#e5edf1",color:"#26343c",borderColor:"#8099a7"}}}>Gerenciar</Button>
        </Stack>
       </TableCell>
      </TableRow>;
});

function UserProjects({projects}) {
 const [expanded, setExpanded] = useState(false);
 return <Box component="details" onToggle={event=>setExpanded(event.currentTarget.open)} sx={{"& summary":{cursor:"pointer",fontWeight:600,fontSize:13,color:"text.primary"},"& summary:hover":{textDecoration:"underline"}}}>
         <summary>{projects.length} {projects.length===1?"projeto":"projetos"}</summary>
         {expanded&&<Box sx={{mt:.75,maxHeight:150,overflowY:"auto"}}>{projects.map(project=><Typography key={project} variant="caption" color="text.secondary" display="block">{project}</Typography>)}</Box>}
        </Box>;
}

export default UsersTable;
