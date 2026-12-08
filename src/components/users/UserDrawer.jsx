import {
	Box,
	Button,
	CircularProgress,
	Divider,
	Drawer,
	IconButton,
	MenuItem,
	Stack,
	Switch,
	TextField,
	Tooltip,
	Typography,
	Tabs, Tab,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";
import LockResetRoundedIcon from "@mui/icons-material/LockResetRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import BlockRoundedIcon from "@mui/icons-material/BlockRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import { useEffect, useMemo, useState } from "react";


import ProjectMultiSelect from "./ProjectMultiSelect";
import FarmPermissions from "./FarmPermissions";
import { sortProjects } from "./projectsCatalog";


const UNIDADES = [
	"ubs",
	"diamante",
	"ouroVerde",
	"bencaoDeDeus",
	"lagoVerde",
	"eldorado",
	"campoGuapo",
];

const CATEGORIES = ["admin", "regular", "operador", "gestor"];

const defaultForm = {
	displayName: "",
	email: "",
	phoneNumber: "",
	emailVerified: false,
	admin: false,
	isActive: true,
	isBalanca: false,
	isDefensivos: false,
	isVendas: false,
	unidadeOp: "",
	category: "admin",
	projetosLiberados: [],
	newPassword: "",
	canClassify: false,
};

const normalizePhone = (value) => {
	if (!value) return "";
	return String(value).replace(/\s/g, "").replace(/-/g, "");
};


const getIsActive = (user) => {
	const claims = user?.customClaims || {};
	return claims.isActive !== undefined ? !!claims.isActive : !user?.disabled;
};

const UserDrawer = ({
	open,
	user,
	actionLoadingUid = "",
	onClose,
	onSave,
	onChangePassword,
	onToggleStatus,
	onRevokeSessions,
	onDeleteUser,
	onCopyUid,
}) => {


	const [form, setForm] = useState(defaultForm);
	const [tab,setTab]=useState(0);
	useEffect(()=>{if(open)setTab(0)},[open,user?.uid]);
	const [isSaving, setIsSaving] = useState(false);
	const [passwordLoading, setPasswordLoading] = useState(false);

	const isActionLoading = user?.uid && actionLoadingUid === user.uid;

	useEffect(() => {
		if (!user) {
			setForm(defaultForm);
			return;
		}

		const claims = user.customClaims || {};

		setForm({
			displayName: user.displayName || "",
			email: user.email || "",
			phoneNumber: user.phoneNumber || "",
			emailVerified: !!user.emailVerified,
			admin: !!claims.admin,
			isActive: getIsActive(user),
			isBalanca: !!claims.isBalanca,
			isDefensivos: !!claims.isDefensivos,
			isVendas: !!claims.isVendas,
			unidadeOp: claims.unidadeOp || "",
			category: claims.category || "admin",
			projetosLiberados: sortProjects(
				Array.isArray(claims.projetosLiberados)
					? claims.projetosLiberados
					: []
			),
			newPassword: "",
			canClassify: !!claims.canClassify,
		});
	}, [user, open]);

	const selectedProjects = useMemo(() => {
		return sortProjects(
			Array.isArray(form.projetosLiberados)
				? form.projetosLiberados
				: []
		);
	}, [form.projetosLiberados]);


	const handleChange = (field, value) => {
		setForm((prev) => ({
			...prev,
			[field]: value,
		}));
	};

	const handleSave = async () => {
		if (!user?.uid) return;

		const userPayload = {
			displayName: form.displayName.trim(),
			email: form.email.trim(),
			phoneNumber: normalizePhone(form.phoneNumber) || null,
			emailVerified: form.emailVerified,
		};

		const customClaims = {
			admin: form.admin,
			isActive: form.isActive,
			isBalanca: form.isBalanca,
			isDefensivos: form.isDefensivos,
			isVendas: form.isVendas,
			unidadeOp: form.unidadeOp,
			category: form.category,
			projetosLiberados: selectedProjects,
			canClassify: form.canClassify,
		};

		try {
			setIsSaving(true);

			await onSave?.({
				uid: user.uid,
				userPayload,
				customClaims,
			});
		} catch { /* Parent displays the save error. */ } finally {
			setIsSaving(false);
		}
	};

	const handlePassword = async () => {
		if (!user || !form.newPassword) return;

		if (form.newPassword.length < 6) {
			window.alert("A senha precisa ter pelo menos 6 caracteres.");
			return;
		}

		const confirmed = window.confirm(
			"Confirma a alteração da senha? As sessões antigas serão revogadas."
		);

		if (!confirmed) return;

		try {
			setPasswordLoading(true);
			await onChangePassword?.(user, form.newPassword);
			handleChange("newPassword", "");
		} catch { /* Parent displays the password error. */ } finally {
			setPasswordLoading(false);
		}
	};

 const buttonSx={borderRadius:"8px",textTransform:"none",fontWeight:600,boxShadow:"none"};
 const primarySx={...buttonSx,bgcolor:"primary.main",color:"#fff","&:hover":{bgcolor:"primary.dark",color:"#fff",boxShadow:"none"}};
 const inputSx={"& .MuiOutlinedInput-root":{borderRadius:"10px"}};
 const gridSx={display:"grid",gridTemplateColumns:{xs:"1fr",sm:"1fr 1fr"},gap:2};
 if(!user)return null;
 return <Drawer anchor="right" open={open} onClose={isSaving||passwordLoading?undefined:onClose} PaperProps={{sx:{
  width:{xs:"100%",sm:740},top:{xs:0,sm:16},right:{xs:0,sm:16},height:{xs:"100%",sm:"calc(100% - 32px)"},borderRadius:{xs:0,sm:"14px"},bgcolor:"background.paper",backgroundImage:"none",color:"text.primary",border:"1px solid",borderColor:"divider",overflow:"hidden","& ::-webkit-scrollbar-track":{background:"#edf1f3"},"& ::-webkit-scrollbar-thumb":{background:"#b8c4cb",borderRadius:"8px"}
 }}}>
  <Box sx={{height:"100%",display:"flex",flexDirection:"column"}}>
   <Box sx={{px:{xs:2,sm:3},pt:3,pb:2}}>
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
     <Box sx={{minWidth:0}}>
      <Typography variant="overline" color="text.secondary" sx={{letterSpacing:1,lineHeight:1.5}}>Gerenciar usuário</Typography>
      <Typography variant="h5" fontWeight={650} sx={{overflowWrap:"anywhere"}}>{user.displayName||user.email||"Sem nome"}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{overflowWrap:"anywhere"}}>{user.email}</Typography>
     </Box>
     <IconButton aria-label="Fechar gerenciamento" onClick={onClose} disabled={isSaving||passwordLoading}><CloseRoundedIcon/></IconButton>
    </Stack>
    <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap" useFlexGap sx={{mt:1}}>
     <Typography variant="caption" sx={{color:form.isActive?"success.main":"error.main",fontWeight:600}}>{form.isActive?"● Ativo":"● Inativo"}</Typography>
     <Typography variant="caption" color="text.secondary">{form.admin?"Administrador":"Usuário regular"}</Typography>
     <Typography variant="caption" color="text.secondary">{selectedProjects.length} projetos</Typography>
     <Tooltip title={user.uid}><Button size="small" startIcon={<ContentCopyRoundedIcon fontSize="small"/>} onClick={()=>onCopyUid?.(user)} sx={{...buttonSx,color:"text.secondary",ml:{sm:"auto"}}}>Copiar UID</Button></Tooltip>
    </Stack>
   </Box>
   <Tabs value={tab} onChange={(_,value)=>setTab(value)} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile aria-label="Seções do usuário" sx={{mx:{xs:1.5,sm:3},px:.5,mb:1,bgcolor:"#f0f3f5",borderRadius:"10px",minHeight:46,"& .MuiTab-root":{textTransform:"none",minHeight:42,fontWeight:600,minWidth:0,px:1.75,my:.25,borderRadius:"8px",color:"#52616b","&:hover":{bgcolor:"#e1e9ee",color:"#26343c"}},"& .MuiTab-root.Mui-selected":{bgcolor:"#fff",color:"#26343c",boxShadow:"0 1px 4px rgba(38,52,60,.12)"},"& .MuiTabs-indicator":{display:"none"}}}>
    {["Dados","Acessos gerais","Projetos ("+selectedProjects.length+")","FarmApplicacoes","Segurança"].map((label,i)=><Tab key={i} id={"user-tab-"+i} aria-controls={"user-panel-"+i} label={label}/>)}
   </Tabs>
   <Box sx={{flex:1,minHeight:0,overflowY:"auto",p:{xs:2,sm:3},bgcolor:"#f5f7f8","& > [role=tabpanel]:not([hidden])":{bgcolor:"#fff",border:"1px solid #dde3e7",borderRadius:"12px",p:{xs:2,sm:2.5}}}}>
    <Box role="tabpanel" id="user-panel-0" aria-labelledby="user-tab-0" hidden={tab!==0}>
     <SectionTitle title="Dados da conta" subtitle="Identificação, contato e unidade operacional."/>
     <Box sx={gridSx}>
      <TextField label="Nome" size="small" value={form.displayName} onChange={e=>handleChange("displayName",e.target.value)} sx={inputSx}/>
      <TextField label="E-mail" size="small" value={form.email} onChange={e=>handleChange("email",e.target.value)} sx={inputSx}/>
      <TextField label="Telefone" size="small" value={form.phoneNumber} onChange={e=>handleChange("phoneNumber",e.target.value)} helperText="Use formato +55..." sx={inputSx}/>
      <TextField select label="Unidade operacional" size="small" value={form.unidadeOp} onChange={e=>handleChange("unidadeOp",e.target.value)} sx={inputSx}><MenuItem value="">Sem unidade</MenuItem>{UNIDADES.map(item=><MenuItem key={item} value={item}>{item}</MenuItem>)}</TextField>
      <TextField select label="Categoria" size="small" value={form.category} onChange={e=>handleChange("category",e.target.value)} sx={inputSx}>{CATEGORIES.map(item=><MenuItem key={item} value={item}>{item}</MenuItem>)}</TextField>
      <PermissionRow label="E-mail verificado" checked={form.emailVerified} onChange={value=>handleChange("emailVerified",value)}/>
     </Box>
    </Box>
    <Box role="tabpanel" id="user-panel-1" aria-labelledby="user-tab-1" hidden={tab!==1}>
     <SectionTitle title="Acessos gerais" subtitle="Permissões dos módulos e status da conta."/>
     <Box sx={{border:"1px solid",borderColor:"divider",borderRadius:"10px",overflow:"hidden"}}>
      {[
       ["isActive","Usuário ativo","Controla isActive e acesso geral."],
       ["admin","Administrador","Permissão administrativa nos claims."],
       ["isBalanca","Balança","Libera o módulo Balança."],
       ["canClassify","Classificação de cargas","Libera a tela e o registro de classificação."],
       ["isDefensivos","Defensivos","Libera o módulo Defensivos."],
       ["isVendas","Vendas","Libera o módulo Vendas."]
      ].map(([field,label,description])=><PermissionRow key={field} label={label} description={description} checked={form[field]} onChange={value=>handleChange(field,value)}/>)}
     </Box>
    </Box>
    <Box role="tabpanel" id="user-panel-2" aria-labelledby="user-tab-2" hidden={tab!==2}>
     <SectionTitle title="Projetos" subtitle="Defina o acesso por projeto ou por fazenda. Esta seleção também é utilizada pelo FarmApplicacoes."/>
     <ProjectMultiSelect key={user.uid+":"+open} value={selectedProjects} onChange={projects=>handleChange("projetosLiberados",projects)}/>
    </Box>
    <Box role="tabpanel" id="user-panel-3" aria-labelledby="user-tab-3" hidden={tab!==3}>
     <FarmPermissions key={user.uid} uid={user.uid} open={open} isAdmin={user.customClaims?.admin===true||form.admin===true}/>
    </Box>
    <Box role="tabpanel" id="user-panel-4" aria-labelledby="user-tab-4" hidden={tab!==4}>
     <SectionTitle title="Segurança" subtitle="Gerencie a senha, sessões e status da conta."/>
     <Typography variant="body2" fontWeight={600} sx={{mb:1}}>Alterar senha</Typography>
     <Stack direction={{xs:"column",sm:"row"}} spacing={1}>
      <TextField label="Nova senha" type="password" size="small" fullWidth value={form.newPassword} onChange={e=>handleChange("newPassword",e.target.value)} sx={inputSx}/>
      <Button variant="outlined" startIcon={passwordLoading?<CircularProgress size={16} color="inherit"/>:<LockResetRoundedIcon/>} onClick={handlePassword} disabled={passwordLoading||isActionLoading||!form.newPassword} sx={{...buttonSx,whiteSpace:"nowrap"}}>Alterar senha</Button>
     </Stack>
     <Divider sx={{my:3}}/>
     <Typography variant="body2" fontWeight={600} sx={{mb:1}}>Ações da conta</Typography>
     <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      <Button variant="outlined" startIcon={getIsActive(user)?<BlockRoundedIcon/>:<CheckCircleRoundedIcon/>} color={getIsActive(user)?"error":"success"} onClick={()=>onToggleStatus?.(user)} disabled={isActionLoading} sx={buttonSx}>{getIsActive(user)?"Desativar":"Ativar"}</Button>
      <Button variant="outlined" color="warning" startIcon={<LogoutRoundedIcon/>} onClick={()=>onRevokeSessions?.(user)} disabled={isActionLoading} sx={buttonSx}>Revogar sessões</Button>
      <Button variant="outlined" color="error" startIcon={<DeleteOutlineRoundedIcon/>} onClick={()=>onDeleteUser?.(user)} disabled={isActionLoading} sx={buttonSx}>Excluir usuário</Button>
     </Stack>
    </Box>
   </Box>
   <Stack direction={{xs:"column",sm:"row"}} justifyContent="space-between" alignItems={{xs:"stretch",sm:"center"}} spacing={1} sx={{p:{xs:2,sm:2.5},borderTop:"1px solid",borderColor:"divider",bgcolor:"background.paper"}}>
    <Typography variant="caption" color="text.secondary">{tab===3?"FarmApplicacoes possui seu próprio botão de salvar.":"Salva dados, acessos gerais e projetos."}</Typography>
    <Stack direction="row" justifyContent="flex-end" spacing={1}>
     <Button onClick={onClose} disabled={isSaving||passwordLoading} sx={{...buttonSx,color:"text.secondary"}}>Fechar</Button>
     {tab!==3&&<Button variant="contained" startIcon={isSaving?<CircularProgress size={16} color="inherit"/>:<SaveRoundedIcon/>} onClick={handleSave} disabled={isSaving||isActionLoading} sx={primarySx}>Salvar alterações</Button>}
    </Stack>
   </Stack>
  </Box>
 </Drawer>;
};
const SectionTitle=({title,subtitle})=><Box sx={{mb:2}}><Typography variant="subtitle1" fontWeight={650}>{title}</Typography><Typography variant="body2" color="text.secondary">{subtitle}</Typography></Box>;
const PermissionRow=({label,description,checked,onChange})=><Stack direction="row" alignItems="center" spacing={2} sx={{px:2,py:1.5,borderBottom:"1px solid",borderColor:"divider","&:hover":{bgcolor:"#f3f6f8"},"&:last-child":{borderBottom:0}}}><Box sx={{flex:1}}><Typography variant="body2" fontWeight={600}>{label}</Typography>{description&&<Typography variant="caption" color="text.secondary">{description}</Typography>}</Box><Switch size="small" checked={checked} inputProps={{"aria-label":label}} onChange={e=>onChange(e.target.checked)} sx={{"& .MuiSwitch-switchBase.Mui-checked":{color:"primary.main"},"& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track":{backgroundColor:"primary.main"}}}/></Stack>;
export default UserDrawer;
