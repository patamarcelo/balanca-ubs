import { ColorModeContext, tokens, useMode } from "./theme";
import { Box, CssBaseline, LinearProgress, Paper, Skeleton, Stack, ThemeProvider, useTheme } from "@mui/material";

// import "react-notifications/lib/notifications.css";
// import { NotificationContainer } from "react-notifications";

import { Toaster } from "react-hot-toast";

import { useSelector } from "react-redux";
import { selectCurrentUser } from "./store/user/user.selector";

// import Auth from "./routes/auth";
import LoggedApp from "./routes/logged-app";
import "./index.css";

import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import FarmApplicacoesApp from "./pages/FarmApplicacoes";
import FarmErrorBoundary, { FarmDocumentLanguage } from "./pages/FarmApplicacoes/FarmErrorBoundary";
import { signOutUser } from "./utils/firebase/firebase";
import { useDispatch } from "react-redux";
import { setUser } from "./store/user/user.action";

import { onAuthStateChangedListener } from "./utils/firebase/firebase";
import LogginApp from "./routes/login-app";

// Presentational only: protected routes and their requests stay unmounted
// until Firebase has finished validating the session and custom claims.
function SessionSkeleton() {
	const theme = useTheme();
	const colors = tokens(theme.palette.mode);

	return (
		<Box
			role="status"
			aria-label="Carregando aplicação"
			aria-busy="true"
			sx={{
				width: "100%",
				height: "100%",
				minHeight: 0,
				overflow: "hidden",
				display: "flex",
				flexDirection: "column",
				bgcolor: colors.blueOrigin[900],
			}}
		>
			<LinearProgress aria-hidden="true" sx={{ height: 3, flexShrink: 0, bgcolor: "action.hover", "& .MuiLinearProgress-bar": { bgcolor: colors.blueOrigin[500] } }} />
			<Stack aria-hidden="true" direction="row" alignItems="center" spacing={2} sx={{ px: { xs: 2, md: 3 }, py: 2, minHeight: 64, flexShrink: 0, borderBottom: "1px solid", borderColor: "divider" }}>
				<Skeleton animation="wave" variant="rounded" width={32} height={32} />
				<Skeleton animation="wave" variant="rounded" width={160} height={32} sx={{ display: { xs: "none", md: "block" } }} />
				<Skeleton animation="wave" variant="rounded" width={100} height={32} sx={{ display: { xs: "none", md: "block" } }} />
				<Box flex={1} />
				<Skeleton animation="wave" variant="text" width={112} height={30} />
				<Skeleton animation="wave" variant="circular" width={32} height={32} />
			</Stack>
			<Stack aria-hidden="true" spacing={2} sx={{ p: { xs: 2, md: 3 }, flex: 1, minHeight: 0, overflow: "hidden" }}>
				<Stack direction="row" spacing={2} sx={{ flexShrink: 0 }}>
					{[0, 1].map((i) => <Skeleton key={i} animation="wave" variant="rounded" height={48} sx={{ width: { xs: "50%", md: 200 } }} />)}
				</Stack>
				<Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
					{[0, 1, 2, 3].map((i) => <Skeleton key={i} animation="wave" variant="rounded" height={34} sx={{ width: { xs: "25%", md: 120 } }} />)}
				</Stack>
				<Paper elevation={0} sx={{ bgcolor: colors.blueOrigin[800], border: "1px solid", borderColor: "divider", borderRadius: 2, overflow: "hidden", flex: 1, minHeight: 0 }}>
					<Stack direction="row" spacing={2} sx={{ px: 2, py: 2, borderBottom: "1px solid", borderColor: "divider" }}>
						{[0, 1, 2, 3].map((i) => <Skeleton key={i} animation="wave" variant="text" height={25} sx={{ flex: 1 }} />)}
					</Stack>
					{Array.from({ length: 8 }, (_, i) => (
						<Stack key={i} direction="row" spacing={2} alignItems="center" sx={{ px: 2, py: 1.5, borderBottom: "1px solid", borderColor: "divider" }}>
							{[0, 1, 2, 3].map((j) => <Box key={j} sx={{ flex: 1, minWidth: 0 }}><Skeleton animation="wave" variant="text" width={j === 0 ? "80%" : j === 3 ? "55%" : "70%"} height={24} /></Box>)}
						</Stack>
					))}
				</Paper>
			</Stack>
		</Box>
	);
}

function App() {
	const [theme, colorMode] = useMode();
	const user = useSelector(selectCurrentUser);
	const dispatch = useDispatch();
	const location = useLocation();
	const [session, setSession] = useState({ ready: false, user: null, only: false, error: false });

	useEffect(() => {
		let active = true;
		let generation = 0;
		const unsubscribe = onAuthStateChangedListener(async (nextUser) => {
			const id = ++generation;
			setSession({ready:false,user:nextUser,only:false,error:false});
			dispatch(setUser(null));
			try {
				const claims = nextUser ? (await nextUser.getIdTokenResult(true)).claims : {};
				if (!active || id !== generation) return;
				const only = claims.farmApplicacoesOnly === true;
				setSession({ready:true,user:nextUser,only,error:false});
				dispatch(setUser(only ? null : nextUser, claims));
			} catch {
				if (active && id === generation) setSession({ready:true,user:nextUser,only:false,error:true});
			}
		});
		return () => { active = false; unsubscribe(); };
	}, [dispatch]);

	if (/^\/farm-applicacoes(?:\/|$)/.test(location.pathname)) {
		return <FarmDocumentLanguage><FarmErrorBoundary key={session.user?.uid || "guest"}><FarmApplicacoesApp session={session} /></FarmErrorBoundary></FarmDocumentLanguage>;
	}
	// Installed phone PWA: exclusive users open their authorized workspace directly.
	const installedPhone = window.matchMedia("(max-width: 599.95px)").matches && (window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true);
	if (installedPhone && location.pathname === "/" && session.ready && session.user && !session.error && session.only) return <Navigate to="/farm-applicacoes" replace />;
	if (session.ready && (session.error || session.only)) return <main style={{padding:32,background:"#fff",color:"#172b42",minHeight:"100vh"}}><h2>{session.error ? "Não foi possível validar a sessão" : "Acesso exclusivo ao FarmApplicacoes"}</h2><a href="/farm-applicacoes">Acessar FarmApplicacoes</a><p><button onClick={signOutUser}>Sair</button></p></main>;
	return (
		<ColorModeContext.Provider value={colorMode}>
			<ThemeProvider theme={theme}>
				<CssBaseline />
				{/* <NotificationContainer /> */}
				<Toaster position="bottom-right" />
				<div className="app">
					{!session.ready ? <SessionSkeleton /> : user ? <LoggedApp /> : <LogginApp />}
				</div>
			</ThemeProvider>
		</ColorModeContext.Provider>
	);
}

export default App;
