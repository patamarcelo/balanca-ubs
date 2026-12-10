import { ColorModeContext, useMode } from "./theme";
import { CssBaseline, ThemeProvider } from "@mui/material";

// import "react-notifications/lib/notifications.css";
// import { NotificationContainer } from "react-notifications";

import { Toaster } from "react-hot-toast";

import { useSelector } from "react-redux";
import { selectCurrentUser } from "./store/user/user.selector";

// import Auth from "./routes/auth";
import LoggedApp from "./routes/logged-app";
import "./index.css";

import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import FarmApplicacoesApp from "./pages/FarmApplicacoes";
import { signOutUser } from "./utils/firebase/firebase";
import { useDispatch } from "react-redux";
import { setUser } from "./store/user/user.action";

import { onAuthStateChangedListener } from "./utils/firebase/firebase";
import LogginApp from "./routes/login-app";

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
		return <FarmApplicacoesApp session={session} />;
	}
	if (!session.ready) return <div role="status" style={{padding:24}}>Carregando sessão...</div>;
	if (session.error || session.only) return <main style={{padding:32,background:"#fff",color:"#172b42",minHeight:"100vh"}}><h2>{session.error ? "Não foi possível validar a sessão" : "Acesso exclusivo ao FarmApplicacoes"}</h2><a href="/farm-applicacoes">Acessar FarmApplicacoes</a><p><button onClick={signOutUser}>Sair</button></p></main>;
	return (
		<ColorModeContext.Provider value={colorMode}>
			<ThemeProvider theme={theme}>
				<CssBaseline />
				{/* <NotificationContainer /> */}
				<Toaster position="bottom-right" />
				<div className="app">
					{user ? <LoggedApp /> : <LogginApp />}
				</div>
			</ThemeProvider>
		</ColorModeContext.Provider>
	);
}

export default App;
