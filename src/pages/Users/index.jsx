import {
	Alert,
	Box,
	Button,
	CircularProgress,
	Snackbar,
	Stack,
	Typography,
	useTheme,
	ThemeProvider,
	createTheme,
} from "@mui/material";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import PersonAddAltRoundedIcon from "@mui/icons-material/PersonAddAltRounded";
import { useCallback, useEffect, useMemo, useState } from "react";

import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import AgricultureRoundedIcon from "@mui/icons-material/AgricultureRounded";


import UsersTable from "../../components/users";
import UserDrawer from "../../components/users/UserDrawer";
import CreateUserDialog from "../../components/users/CreateUserDialog";

import {
	getAllUsers,
	createUser,
	updateUser,
	updateUserClaims,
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

const UsersPage = () => {
 const outerTheme=useTheme();
 const mode=outerTheme.palette.mode;
 const usersTheme=useMemo(()=>createTheme({palette:{mode,primary:{main:mode==='dark'?'#8bb8dc':'#28577d'},secondary:{main:mode==='dark'?'#8bb8dc':'#28577d'},background:{default:mode==='dark'?'#1b222c':'#f4f6f8',paper:mode==='dark'?'#242d38':'#ffffff'},text:{primary:mode==='dark'?'#e8edf2':'#253445',secondary:mode==='dark'?'#aab8c7':'#617184'},divider:mode==='dark'?'#3a4654':'#dce2e8',success:{main:mode==='dark'?'#83c7a0':'#32734d'},error:{main:mode==='dark'?'#f2a6a6':'#b64b4b'}},typography:outerTheme.typography,shape:{borderRadius:6}}),[mode,outerTheme.typography]);

	const [isLoading, setIsLoading] = useState(false);
	const [actionLoadingUid, setActionLoadingUid] = useState("");
	const [usersArr, setUsersArr] = useState([]);
	const [selectedUser, setSelectedUser] = useState(null);
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [createDialogOpen, setCreateDialogOpen] = useState(false);
	const [error, setError] = useState("");

	const [toast, setToast] = useState({
		open: false,
		severity: "success",
		message: "",
	});

	const showToast = useCallback((message, severity = "success") => {
		setToast({
			open: true,
			severity,
			message,
		});
	}, []);

	const closeToast = () => {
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
			const response = await createUser(payload);

			if (!response?.success) {
				throw new Error(response?.message || "Erro ao criar usuário.");
			}

			setUsersArr((prev) => [response.data, ...prev]);
			setCreateDialogOpen(false);
			showToast("Usuário criado com sucesso.");
		} catch (err) {
			console.error("Erro ao criar usuário", err);
			showToast(err?.message || "Erro ao criar usuário.", "error");
			throw err;
		}
	};

	const handleSaveUser = async ({ uid, userPayload, customClaims }) => {
		if (!uid) return;

		try {
			setActionLoadingUid(uid);

			let latestUser = null;

			if (userPayload && Object.keys(userPayload).length > 0) {
				const userResponse = await updateUser(uid, userPayload);

				if (!userResponse?.success) {
					throw new Error(
						userResponse?.message || "Erro ao atualizar dados do usuário."
					);
				}

				latestUser = userResponse.data;
			}

			if (customClaims && Object.keys(customClaims).length > 0) {
				const claimsResponse = await updateUserClaims(uid, customClaims, false);

				if (!claimsResponse?.success) {
					throw new Error(
						claimsResponse?.message || "Erro ao atualizar permissões."
					);
				}

				latestUser = claimsResponse.data;
			}

			if (latestUser) {
				updateUserInState(latestUser);
			}

			showToast("Usuário atualizado com sucesso.");
		} catch (err) {
			console.error("Erro ao salvar usuário", err);
			showToast(err?.message || "Erro ao salvar usuário.", "error");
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

			updateUserInState(response.data);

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

			updateUserInState(response.data);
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

 const actionSx={borderRadius:1.5,textTransform:"none",fontWeight:600,boxShadow:"none",color:"text.primary",borderColor:"divider","&:hover":{borderColor:"text.secondary",bgcolor:"action.hover"}};
 return <ThemeProvider theme={usersTheme}><Box sx={{width:"100%",minWidth:0,minHeight:"calc(100dvh - 64px)",bgcolor:"background.default",color:"text.primary",p:{xs:1.5,md:2.5}}}>
  <Stack direction={{xs:"column",lg:"row"}} alignItems={{xs:"flex-start",lg:"center"}} justifyContent="space-between" spacing={2} sx={{mb:2}}>
   <Box>
    <Typography variant="h4" fontWeight={650}>Usuários</Typography>
    <Typography variant="body2" color="text.secondary" sx={{mt:.4}}>Gerencie contas, permissões e projetos.</Typography>
   </Box>
   <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
    <Button size="small" variant="outlined" startIcon={<LocalShippingRoundedIcon/>} onClick={()=>handleCopyText(FARM_TRUCK_LINKS_TEXT,"Links do Farm Truck copiados.")} sx={actionSx}>Farm Truck</Button>
    <Button size="small" variant="outlined" startIcon={<AgricultureRoundedIcon/>} onClick={()=>handleCopyText(FARM_APLICACOES_LINKS_TEXT,"Links do Farm Aplicações copiados.")} sx={actionSx}>Farm Aplicações</Button>
    <Button size="small" variant="outlined" startIcon={<RefreshRoundedIcon/>} onClick={loadUsers} disabled={isLoading} sx={actionSx}>Atualizar</Button>
    <Button size="small" variant="contained" startIcon={<PersonAddAltRoundedIcon/>} onClick={()=>setCreateDialogOpen(true)} sx={{...actionSx,bgcolor:"#28577d",color:"#fff","&:hover":{bgcolor:"#1d4566",boxShadow:"none"}}}>Novo usuário</Button>
   </Stack>
  </Stack>
  <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr 1fr",sm:"repeat(4,1fr)"},border:"1px solid",borderColor:"divider",borderRadius:1.5,bgcolor:"background.paper",mb:2,overflow:"hidden"}}>
   {[[ "Total",pageStats.total,"text.primary"],["Ativos",pageStats.active,"success.main"],["Inativos",pageStats.inactive,"error.main"],["Administradores",pageStats.admins,"text.primary"]].map(([label,value,color],i)=><Box key={label} sx={{px:2,py:1.4,borderRight:{xs:i%2===0?"1px solid":"none",sm:i<3?"1px solid":"none"},borderBottom:{xs:i<2?"1px solid":"none",sm:"none"},borderColor:"divider"}}>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    <Typography variant="h5" fontWeight={650} color={color}>{value}</Typography>
   </Box>)}
  </Box>
  {error&&<Alert severity="error" sx={{mb:2}}>{error}</Alert>}
  {isLoading&&<Stack direction="row" alignItems="center" spacing={1} sx={{mb:2}}><CircularProgress size={16}/><Typography variant="body2" color="text.secondary">{usersArr.length?"Atualizando lista…":"Carregando usuários…"}</Typography></Stack>}
  {(!isLoading||usersArr.length>0)&&<UsersTable users={usersArr} actionLoadingUid={actionLoadingUid} onOpenUser={handleOpenUser} onToggleStatus={handleToggleStatus} onRevokeSessions={handleRevokeSessions} onCopyUid={handleCopyUid}/>}
  <UserDrawer open={drawerOpen} user={selectedUser} actionLoadingUid={actionLoadingUid} onClose={handleCloseDrawer} onSave={handleSaveUser} onChangePassword={handleChangePassword} onToggleStatus={handleToggleStatus} onRevokeSessions={handleRevokeSessions} onDeleteUser={handleDeleteUser} onCopyUid={handleCopyUid}/>
  <CreateUserDialog open={createDialogOpen} onClose={()=>setCreateDialogOpen(false)} onCreate={handleCreateUser} onCopyFeedback={showToast}/>
  <Snackbar open={toast.open} autoHideDuration={3600} onClose={closeToast} anchorOrigin={{vertical:"bottom",horizontal:"right"}}><Alert onClose={closeToast} severity={toast.severity} variant="filled" sx={{width:"100%"}}>{toast.message}</Alert></Snackbar>
 </Box></ThemeProvider>;
};
export default UsersPage;
