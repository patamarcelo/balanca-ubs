import {
	Alert,
	Box,
	Button,
	CircularProgress,
	Snackbar,
	Portal,
	Stack,
	Typography,
	ThemeProvider,
	createTheme,
} from "@mui/material";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import PersonAddAltRoundedIcon from "@mui/icons-material/PersonAddAltRounded";
import { useCallback, useEffect, useMemo, useState } from "react";

import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import AgricultureRoundedIcon from "@mui/icons-material/AgricultureRounded";
import SmartphoneRoundedIcon from "@mui/icons-material/SmartphoneRounded";


import UsersTable from "../../components/users";
import UserDrawer from "../../components/users/UserDrawer";
import CreateUserDialog from "../../components/users/CreateUserDialog";

import {
	getAllUsers,
	createUser,
	updateUser,
	updateUserClaims,
	setUserProjects,
	readUserProjects,
	setUserDisabled,
	revokeUserSessions,
	updateUserPassword,
	deleteUser,
} from "../../services/usersApi";

const FARM_TRUCK_LINKS_TEXT = `LINKS APPS:

Farm Truck:

IOS:
https://testflight.apple.com/join/nvzsTk5K

Android:
https://play.google.com/store/apps/details?id=com.patamarcelo.farmtruck`;

const FARM_APLICACOES_LINKS_TEXT = `LINKS APPS:

Farm Aplicações:

IOS:
https://testflight.apple.com/join/5yrl2KYq

Android:
https://play.google.com/store/apps/details?id=com.patamarcelo.fetchapp`;

const FARM_APP_PWA_TEXT = `📱 *Instalação do FarmAplicações*

O sistema FarmAplicações já está disponível para utilização diretamente pelo celular, com interface adaptada para dispositivos móveis.

Para instalar, acesse o link:

https://farmapp.diamanteagricola.com.br/farm-applicacoes

*🍎 iPhone (iOS)*

1. Abra o link pelo Safari.
2. Toque no botão de compartilhar (quadrado com uma seta para cima).
3. Selecione a opção "Adicionar à Tela de Início".
4. Se aparecer a opção "Abrir como App da Web", mantenha-a ativada.
5. Confirme em "Adicionar".

*🤖 Android*

1. Abra o link pelo Google Chrome.
2. Toque nos três pontos no canto superior direito.
3. Selecione "Instalar aplicativo" ou "Adicionar à tela inicial".
4. Confirme a instalação.

Após esse procedimento, o ícone do aplicativo estará disponível na tela inicial do celular.

Basta abrir o aplicativo e acessar com suas credenciais.

✅ Não é necessário baixar pela App Store ou Play Store.
✅ As atualizações são disponibilizadas automaticamente.
✅ O sistema permite consultar aplicações, registrar progressões, movimentar insumos e acessar almoxarifados, conforme as permissões de cada usuário.

⚠️ Abra o link diretamente no Safari ou Chrome, e não no navegador interno do WhatsApp.`;

// Deliberately independent of the application's light/dark setting.
const usersTheme = createTheme({
 palette: {
  mode: "light",
  primary: { main: "#31566a", dark: "#244251", light: "#e5edf1", contrastText: "#ffffff" },
  secondary: { main: "#31566a", contrastText: "#ffffff" },
  background: { default: "#eef1f3", paper: "#ffffff" },
  text: { primary: "#26343c", secondary: "#52616b", disabled: "#78858e" },
  divider: "#dde3e7",
  success: { main: "#286747", contrastText: "#ffffff" },
  error: { main: "#a83838", contrastText: "#ffffff" },
  warning: { main: "#805618", contrastText: "#ffffff" },
  action: { hover: "#edf2f5", selected: "#e4edf1", disabled: "#7b8790", disabledBackground: "#e5e9ec", focus: "#dce8ee" }
 },
 typography: {
  fontFamily: '"Segoe UI", system-ui, -apple-system, sans-serif',
  fontSize: 13,
  h4: { fontSize: 24, fontWeight: 650 },
  h5: { fontSize: 20, fontWeight: 650 },
  subtitle1: { fontSize: 16, fontWeight: 600 },
  body2: { fontSize: 13, lineHeight: 1.5 },
  caption: { fontSize: 12, lineHeight: 1.45 },
  button: { textTransform: "none", fontWeight: 600 }
 },
 shape: { borderRadius: 8 },
 components: {
  MuiPaper: { styleOverrides: { root: { backgroundImage: "none", color: "#26343c" } } },
  MuiButton: {
   defaultProps: { disableElevation: true },
   styleOverrides: {
    root: { borderRadius: 8, minHeight: 34, transition: "background-color 120ms, border-color 120ms, color 120ms",
     "&.Mui-focusVisible": { outline: "2px solid #52788b", outlineOffset: 2 },
     "&.Mui-disabled": { color: "#78858e" } },
    textPrimary: { color: "#364b57", "&:hover": { color: "#26343c", backgroundColor: "#e5edf1" } },
    outlinedPrimary: { color: "#364b57", borderColor: "#bdcbd2", "&:hover": { color: "#26343c", backgroundColor: "#e5edf1", borderColor: "#8099a7" } },
    containedPrimary: { backgroundColor: "#31566a", color: "#fff", "&:hover": { backgroundColor: "#244251", color: "#fff" }, "&.Mui-disabled": { backgroundColor: "#e5e9ec", color: "#78858e" } }
   }
  },
  MuiIconButton: { styleOverrides: { root: { color: "#52616b", "&:hover": { backgroundColor: "#e5edf1" }, "&.Mui-focusVisible": { outline: "2px solid #52788b" }, "&.Mui-disabled": { color: "#a6afb6" } }, colorError: { color: "#a83838", "&:hover": { backgroundColor: "#f9e8e8", color: "#8b2929" } }, colorSuccess: { color: "#286747", "&:hover": { backgroundColor: "#e4f0e9", color: "#205439" } } } },
  MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: "#fff", borderRadius: 8, "& .MuiOutlinedInput-notchedOutline": { borderColor: "#c8d2d9" }, "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#8099a7" }, "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "#52788b" } } } },
  MuiInputLabel: { styleOverrides: { root: { color: "#52616b", "&.Mui-focused": { color: "#364b57" } } } },
  MuiMenu: { styleOverrides: { paper: { border: "1px solid #dde3e7", borderRadius: 10 } } },
  MuiMenuItem: { styleOverrides: { root: { color: "#26343c", "&:hover": { backgroundColor: "#edf2f5" }, "&&.Mui-selected, &&.Mui-selected:hover": { backgroundColor: "#e4edf1 !important", color: "#26343c !important", border: "0 !important" } } } },
  MuiTooltip: { styleOverrides: { tooltip: { backgroundColor: "#26343c", color: "#fff", fontSize: 12, padding: "7px 10px", borderRadius: 6 }, arrow: { color: "#26343c" } } },
  MuiTab: { styleOverrides: { root: { color: "#52616b", "&:hover": { backgroundColor: "#edf2f5", color: "#26343c" }, "&.Mui-selected": { color: "#26343c" } } } },
  MuiSwitch: { styleOverrides: { switchBase: { "&.Mui-checked:not(.Mui-disabled)": { color: "#31566a" }, "&.Mui-checked:not(.Mui-disabled) + .MuiSwitch-track": { backgroundColor: "#31566a", opacity: .7 } }, track: { backgroundColor: "#9daab3" } } },
  MuiCheckbox: { styleOverrides: { root: { color: "#657781", "&.Mui-checked, &.MuiCheckbox-indeterminate": { color: "#31566a" } } } }
 }
});

const UsersPage = () => {
	const [isLoading, setIsLoading] = useState(false);
	const [actionLoadingUid, setActionLoadingUid] = useState("");
	const [usersArr, setUsersArr] = useState([]);
	const [selectedUser, setSelectedUser] = useState(null);
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [createDialogOpen, setCreateDialogOpen] = useState(false);
	const [error, setError] = useState("");

	const [toast, setToast] = useState({
		open: false,
		id: 0,
		severity: "success",
		message: "",
	});

	const showToast = useCallback((message, severity = "success") => {
		setToast(prev => ({
			open: true,
			id: prev.id + 1,
			severity,
			message,
		}));
	}, []);

	const closeToast = (_, reason) => {
		if (reason === "clickaway") return;
		setToast((prev) => ({
			...prev,
			open: false,
		}));
	};

	const loadUsers = useCallback(async () => {
		try {
			setIsLoading(true);
			setError("");

			const response = await getAllUsers();

			if (!response?.success) {
				throw new Error(response?.message || "Erro ao buscar usuários.");
			}

			setUsersArr(response.data || []);
		} catch (err) {
			console.error("Erro ao buscar usuários", err);
			setError(err?.message || "Erro ao buscar usuários.");
		} finally {
			setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		loadUsers();
	}, [loadUsers]);

	const updateUserInState = useCallback((updatedUser) => {
		if (!updatedUser?.uid) return;

		setUsersArr((prev) =>
			prev.map((user) => {
				if (user.uid !== updatedUser.uid) return user;
				return updatedUser;
			})
		);

		setSelectedUser((prev) => {
			if (!prev || prev.uid !== updatedUser.uid) return prev;
			return updatedUser;
		});
	}, []);

	const removeUserFromState = useCallback((uid) => {
		setUsersArr((prev) => prev.filter((user) => user.uid !== uid));
		setSelectedUser(null);
		setDrawerOpen(false);
	}, []);

	const handleOpenUser = (user) => {
		setSelectedUser(user);
		setDrawerOpen(true);
	};

	const handleCloseDrawer = () => {
		setDrawerOpen(false);
	};

	const handleCreateUser = async (payload) => {
		try {
			const { projetosLiberados = [], ...generalClaims } = payload.customClaims || {};
			const response = await createUser({ ...payload, customClaims: generalClaims });

			if (!response?.success) {
				throw new Error(response?.message || "Erro ao criar usuário.");
			}

			let created = response.data;
			setCreateDialogOpen(false);
			try {
				const grants = await setUserProjects(created.uid, projetosLiberados);
				created = { ...created, customClaims: { ...created.customClaims, projetosLiberados: grants.projetosLiberados } };
				showToast("Usuário criado com sucesso.");
			} catch (err) {
				showToast("Usuário criado, mas os projetos não foram liberados. Abra a conta e revise a seleção.", "error");
			}
			setUsersArr((prev) => [created, ...prev]);
		} catch (err) {
			console.error("Erro ao criar usuário", err);
			showToast(err?.message || "Erro ao criar usuário.", "error");
			throw err;
		}
	};

	const handleSaveUser = async ({ uid, userPayload, customClaims, section }) => {
		if (!uid) return;

		try {
			setActionLoadingUid(uid);

			let latestUser = null;

			const profileChanges = Object.fromEntries(Object.entries(userPayload || {}).filter(([key, value]) => {
				const previous = selectedUser?.[key];
				return key === "phoneNumber" ? (previous || null) !== (value || null) : previous !== value;
			}));
			if (Object.keys(profileChanges).length > 0) {
				const userResponse = await updateUser(uid, profileChanges);

				if (!userResponse?.success) {
					throw new Error(
						userResponse?.message || "Erro ao atualizar dados do usuário."
					);
				}

				latestUser = userResponse.data;
			}

			if (customClaims && Object.keys(customClaims).length > 0) {
				const { projetosLiberados, ...generalClaims } = customClaims;
				const existing = selectedUser?.customClaims || {};
				const normalizedExisting = {
					...existing,
					admin: !!existing.admin,
					isActive: existing.isActive !== undefined ? !!existing.isActive : !selectedUser?.disabled,
					isBalanca: !!existing.isBalanca,
					isDefensivos: !!existing.isDefensivos,
					isVendas: !!existing.isVendas,
					canClassify: !!existing.canClassify,
					unidadeOp: existing.unidadeOp || "",
					category: existing.category || "admin",
				};
				const changedClaims = Object.fromEntries(Object.entries(generalClaims).filter(
					([key, value]) => normalizedExisting[key] !== value
				));
				if (Object.keys(changedClaims).length > 0) {
					const claimsResponse = await updateUserClaims(uid, changedClaims, false);
					if (!claimsResponse?.success) {
						throw new Error(claimsResponse?.message || "Erro ao atualizar permissões.");
					}
					latestUser = claimsResponse.data;
				}
				const current = await readUserProjects(uid);
				const next = [...new Set(projetosLiberados || [])].sort();
				const previous = [...new Set(existing.projetosLiberados || [])].sort();
				const grants = JSON.stringify(next) === JSON.stringify(previous)
					? current : await setUserProjects(uid, next);
				latestUser = latestUser || selectedUser;
				latestUser = { ...latestUser, customClaims: { ...latestUser.customClaims, projetosLiberados: grants.projetosLiberados } };
			}

			if (latestUser) {
				updateUserInState(latestUser);
			}

			showToast(({dados:"Dados do usuário salvos com sucesso.",acessos:"Acessos gerais salvos com sucesso.",projetos:"Projetos liberados salvos com sucesso."})[section] || "Dados, acessos e projetos salvos com sucesso.");
		} catch (err) {
			console.error("Erro ao salvar usuário", err);
			showToast(err?.response?.data?.detail || err?.response?.data?.message || err?.message || "Erro ao salvar usuário.", "error");
			throw err;
		} finally {
			setActionLoadingUid("");
		}
	};

	const handleToggleStatus = async (user) => {
		if (!user?.uid) return;

		const userName = user.displayName || user.email || "este usuário";
		const currentClaims = user.customClaims || {};
		const isActive =
			currentClaims.isActive !== undefined ? currentClaims.isActive : !user.disabled;
		const willDisable = isActive;

		const confirmed = window.confirm(
			willDisable
				? `Deseja desativar ${userName}? O acesso será bloqueado.`
				: `Deseja ativar ${userName}? O acesso será liberado.`
		);

		if (!confirmed) return;

		try {
			setActionLoadingUid(user.uid);

			const response = await setUserDisabled(user.uid, willDisable);

			if (!response?.success) {
				throw new Error(response?.message || "Erro ao alterar status.");
			}

			const grants = await readUserProjects(user.uid);
			updateUserInState({ ...response.data, customClaims: { ...response.data.customClaims, projetosLiberados: grants.projetosLiberados } });

			showToast(
				willDisable
					? "Usuário desativado com sucesso."
					: "Usuário ativado com sucesso."
			);
		} catch (err) {
			console.error("Erro ao alterar status", err);
			showToast(err?.message || "Erro ao alterar status.", "error");
		} finally {
			setActionLoadingUid("");
		}
	};

	const handleRevokeSessions = async (user) => {
		if (!user?.uid) return;

		const userName = user.displayName || user.email || "este usuário";

		const confirmed = window.confirm(
			`Deseja revogar as sessões de ${userName}? Ele precisará fazer login novamente.`
		);

		if (!confirmed) return;

		try {
			setActionLoadingUid(user.uid);

			const response = await revokeUserSessions(user.uid);

			if (!response?.success) {
				throw new Error(response?.message || "Erro ao revogar sessões.");
			}

			const grants = await readUserProjects(user.uid);
			updateUserInState({ ...response.data, customClaims: { ...response.data.customClaims, projetosLiberados: grants.projetosLiberados } });
			showToast("Sessões revogadas com sucesso.");
		} catch (err) {
			console.error("Erro ao revogar sessões", err);
			showToast(err?.message || "Erro ao revogar sessões.", "error");
		} finally {
			setActionLoadingUid("");
		}
	};

	const handleChangePassword = async (user, password) => {
		if (!user?.uid || !password) return;

		try {
			setActionLoadingUid(user.uid);

			const response = await updateUserPassword(user.uid, password);

			if (!response?.success) {
				throw new Error(response?.message || "Erro ao alterar senha.");
			}

			showToast("Senha alterada com sucesso.");
		} catch (err) {
			console.error("Erro ao alterar senha", err);
			showToast(err?.message || "Erro ao alterar senha.", "error");
			throw err;
		} finally {
			setActionLoadingUid("");
		}
	};

	const handleDeleteUser = async (user) => {
		if (!user?.uid) return;

		const userName = user.displayName || user.email || "este usuário";

		const confirmed = window.confirm(
			`Tem certeza que deseja excluir ${userName}? Essa ação remove o usuário do Firebase Auth.`
		);

		if (!confirmed) return;

		try {
			setActionLoadingUid(user.uid);

			const response = await deleteUser(user.uid);

			if (!response?.success) {
				throw new Error(response?.message || "Erro ao excluir usuário.");
			}

			removeUserFromState(user.uid);
			showToast("Usuário excluído com sucesso.");
		} catch (err) {
			console.error("Erro ao excluir usuário", err);
			showToast(err?.message || "Erro ao excluir usuário.", "error");
		} finally {
			setActionLoadingUid("");
		}
	};

	const handleCopyUid = async (user) => {
		if (!user?.uid) return;

		try {
			await navigator.clipboard.writeText(user.uid);
			showToast("UID copiado.");
		} catch (err) {
			console.error("Erro ao copiar UID", err);
			showToast("Não foi possível copiar o UID.", "error");
		}
	};

	const handleCopyText = async (text, successMessage) => {
		try {
			await navigator.clipboard.writeText(text);
			showToast(successMessage);
		} catch (err) {
			console.error("Erro ao copiar texto", err);
			showToast("Não foi possível copiar.", "error");
		}
	};

	const pageStats = useMemo(() => {
		const total = usersArr.length;
		const active = usersArr.filter((user) => {
			const claims = user.customClaims || {};
			return claims.isActive !== undefined ? claims.isActive : !user.disabled;
		}).length;
		const admins = usersArr.filter((user) => !!user?.customClaims?.admin).length;

		return {
			total,
			active,
			inactive: total - active,
			admins,
		};
	}, [usersArr]);

 const actionSx={borderRadius:"8px",textTransform:"none",fontWeight:600,boxShadow:"none",color:"text.primary",borderColor:"#bdcbd2",bgcolor:"#fff","&:hover":{borderColor:"#8099a7",bgcolor:"#e5edf1",color:"#26343c"}};
 return <ThemeProvider theme={usersTheme}><Box sx={{width:"100%",minWidth:0,minHeight:"100%",bgcolor:"background.default",color:"text.primary",fontFamily:usersTheme.typography.fontFamily,boxSizing:"border-box",p:{xs:2,sm:3.5,lg:4},borderRadius:{xs:0,md:"14px"},alignSelf:"flex-start",colorScheme:"light","& ::-webkit-scrollbar-track":{background:"#edf1f3"},"& ::-webkit-scrollbar-thumb":{background:"#b8c4cb",borderRadius:"8px"}}}>
  <Box sx={{maxWidth:1800,mx:"auto"}}>
  <Stack direction={{xs:"column",lg:"row"}} alignItems={{xs:"flex-start",lg:"center"}} justifyContent="space-between" spacing={2} sx={{mb:3.5}}>
   <Box>
    <Typography variant="h4" fontWeight={650}>Usuários</Typography>
    <Typography variant="body2" color="text.secondary" sx={{mt:.4}}>Gerencie contas, permissões e projetos.</Typography>
   </Box>
   <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
    <Button size="small" variant="outlined" startIcon={<LocalShippingRoundedIcon/>} onClick={()=>handleCopyText(FARM_TRUCK_LINKS_TEXT,"Links do Farm Truck copiados.")} sx={actionSx}>Farm Truck</Button>
    <Button size="small" variant="outlined" startIcon={<AgricultureRoundedIcon/>} onClick={()=>handleCopyText(FARM_APLICACOES_LINKS_TEXT,"Links do Farm Aplicações copiados.")} sx={actionSx}>Farm Aplicações</Button>
    <Button size="small" variant="outlined" startIcon={<SmartphoneRoundedIcon/>} onClick={()=>handleCopyText(FARM_APP_PWA_TEXT,"Instruções da PWA FarmApp copiadas.")} sx={actionSx}>PWA FarmApp</Button>
     <Button size="small" variant="outlined" startIcon={<RefreshRoundedIcon/>} onClick={loadUsers} disabled={isLoading} sx={actionSx}>Atualizar</Button>
    <Button size="small" variant="contained" startIcon={<PersonAddAltRoundedIcon/>} onClick={()=>setCreateDialogOpen(true)} sx={{...actionSx,bgcolor:"primary.main",color:"#fff","&:hover":{bgcolor:"primary.dark",color:"#fff",boxShadow:"none"}}}>Novo usuário</Button>
   </Stack>
  </Stack>
  <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr 1fr",sm:"repeat(4,1fr)"},gap:{xs:1.5,sm:2},mb:3.5}}>
   {[[ "Total",pageStats.total,"text.primary"],["Ativos",pageStats.active,"success.main"],["Inativos",pageStats.inactive,"error.main"],["Administradores",pageStats.admins,"text.primary"]].map(([label,value,color])=><Box key={label} sx={{px:2.5,py:2,border:"1px solid",borderColor:"divider",borderRadius:"12px",bgcolor:"background.paper"}}>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    <Typography variant="h5" fontWeight={650} color={color}>{value}</Typography>
   </Box>)}
  </Box>
  {error&&<Alert severity="error" sx={{mb:2}}>{error}</Alert>}
  {isLoading&&<Stack direction="row" alignItems="center" spacing={1} sx={{mb:2}}><CircularProgress size={16}/><Typography variant="body2" color="text.secondary">{usersArr.length?"Atualizando lista…":"Carregando usuários…"}</Typography></Stack>}
  {(!isLoading||usersArr.length>0)&&<Box sx={{bgcolor:"background.paper",border:"1px solid",borderColor:"divider",borderRadius:"14px",p:{xs:1.75,sm:3},boxShadow:"0 2px 6px rgba(38,52,60,.04)"}}><UsersTable users={usersArr} actionLoadingUid={actionLoadingUid} onOpenUser={handleOpenUser} onToggleStatus={handleToggleStatus} onRevokeSessions={handleRevokeSessions} onCopyUid={handleCopyUid}/></Box>}
  </Box>
  <UserDrawer open={drawerOpen} user={selectedUser} actionLoadingUid={actionLoadingUid} onClose={handleCloseDrawer} onSave={handleSaveUser} onChangePassword={handleChangePassword} onToggleStatus={handleToggleStatus} onRevokeSessions={handleRevokeSessions} onDeleteUser={handleDeleteUser} onCopyUid={handleCopyUid} onFeedback={showToast}/>
  <CreateUserDialog open={createDialogOpen} onClose={()=>setCreateDialogOpen(false)} onCreate={handleCreateUser} onCopyFeedback={showToast}/>
  <Portal>
   <Snackbar key={toast.id} open={toast.open} autoHideDuration={toast.severity==="error"?7500:4500} onClose={closeToast} anchorOrigin={{vertical:"top",horizontal:"right"}} sx={{zIndex:theme=>Math.max(theme.zIndex.modal,theme.zIndex.drawer,theme.zIndex.tooltip,theme.zIndex.snackbar)+1,top:{xs:"calc(env(safe-area-inset-top, 0px) + 12px)",sm:24},right:{xs:12,sm:24},left:{xs:12,sm:"auto"},maxWidth:{sm:420}}}>
    <Alert onClose={closeToast} severity={toast.severity} variant="filled" sx={{width:"100%",color:"#fff",boxShadow:"0 4px 14px rgba(0,0,0,.18)","& .MuiAlert-icon, & .MuiAlert-action .MuiIconButton-root":{color:"inherit"},"& .MuiAlert-message":{overflowWrap:"anywhere"}}}>{toast.message}</Alert>
   </Snackbar>
  </Portal>
 </Box></ThemeProvider>;
};
export default UsersPage;

