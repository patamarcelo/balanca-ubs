import * as React from "react";
import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import Button from "@mui/material/Button";
import List from "@mui/material/List";
import Divider from "@mui/material/Divider";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import InboxIcon from "@mui/icons-material/MoveToInbox";
import MailIcon from "@mui/icons-material/Mail";
import LogoutIcon from "@mui/icons-material/Logout";
import { signOutUser } from "../../utils/firebase/firebase";
import { ReactComponent as Diamond } from "../../utils/assets/img/diamond.svg";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHouse, faUser } from "@fortawesome/free-solid-svg-icons";
import { faChartSimple } from "@fortawesome/free-solid-svg-icons";
import { faPaperPlane } from "@fortawesome/free-solid-svg-icons";
import { faClipboard } from "@fortawesome/free-solid-svg-icons";
import { faCalendarDays } from "@fortawesome/free-solid-svg-icons";
import { faMapLocationDot } from "@fortawesome/free-solid-svg-icons";
import { faTractor } from "@fortawesome/free-solid-svg-icons";
import farmLogo from "../../utils/assets/icons/farm_applicacoes.png";

import { useNavigate } from "react-router-dom";

import { useSelector } from "react-redux";
import {
	selectUnidadeOpUser,
	selectIsDefensivosUser,
	selectIsAdminUser,
	selectCanClassifyUser,
	selectCanAccessFarmApplicacoes,
	selectCanManageFarms,
} from "../../store/user/user.selector";


export default function TempDrawer({ toggleDrawer, isdrawerOpen }) {
	const isDefensivosUser = useSelector(selectIsDefensivosUser);
	const isAdminUser = useSelector(selectIsAdminUser);

	const navigate = useNavigate();

	const handlerNvaigate = (to) => {
		navigate(to);
	};

	const unidadeOpUser = useSelector(selectUnidadeOpUser);
	const canClassifyUser = useSelector(selectCanClassifyUser);
	const canAccessFarm = useSelector(selectCanAccessFarmApplicacoes);
	const canManageFarms = useSelector(selectCanManageFarms);

	const NAVIGATION = [
		{
			title: "Início",
			icon: faHouse,
			to: "/",
			unidade: "all",
			permission: true
		},
		{
			title: "Relatório",
			icon: faChartSimple,
			to: "/report",
			unidade: "all",
			permission: true
		},
		{
			title: "Envio Semente",
			icon: faPaperPlane,
			to: "/sendseed",
			unidade: "ubs",
			permission: unidadeOpUser === "ubs" ? true : false
		},
		{
			title: "Ordens",
			icon: faClipboard,
			to: "/ordem",
			unidade: "ubs",
			permission: unidadeOpUser === "ubs" ? true : false
		},
		{
			title: "Defensivos",
			icon: faCalendarDays,
			to: "/defensivo",
			unidade: "ubs",
			permission: isDefensivosUser
		},
		{
			title: "FarmApplicacoes",
			image: farmLogo,
			to: "/farm-applicacoes",
			unidade: "all",
			permission: canAccessFarm,
		},
		{
			title: "Visitas",
			icon: faMapLocationDot,
			to: "/visitas",
			unidade: "ubs",
			permission: isDefensivosUser
		},
		{
			title: "Plantio / Colheita",
			icon: faTractor,
			to: "/plantio-colheita",
			unidade: "ubs",
			permission: isDefensivosUser
		},
		{
			title: "Gestão de Fazendas",
			icon: faMapLocationDot,
			to: "/gestao-fazendas",
			unidade: "all",
			permission: canManageFarms,
		},
		{
			title: "Usuários",
			icon: faUser,
			to: "/users",
			unidade: "ubs",
			permission: isAdminUser
		},
		{
			title: "Classificação",
			icon: faClipboard,
			to: "/classificacao-cargas",
			unidade: "all",
			permission: canClassifyUser,
		},
	];


	const filteredArr = NAVIGATION.filter(data => data.permission === true);

	const list = (anchor) => (
		<Box
			sx={{
				width: 250,
				height:{xs:"100%",sm:"auto"},
				minHeight:0
			}}
			display="flex"
			flexDirection="column"
			justifyContent="space-between"
			alignItems="start"
			role="presentation"
			onClick={toggleDrawer}
			onKeyDown={toggleDrawer}
		>
			<Box
				sx={{
					width: "100%",
					minHeight:0,
					flex:{xs:1,sm:"initial"},
					display:{xs:"flex",sm:"block"},
					flexDirection:"column"
				}}
			>
				<List sx={{overflowY:{xs:"auto",sm:"visible"},minHeight:0,flex:{xs:"1 1 auto",sm:"initial"}}}>
					{filteredArr.map((data, index) => (
						<ListItem
							key={index}
							disablePadding
							onClick={() => handlerNvaigate(data.to)}
						>
							<ListItemButton>
								<ListItemIcon>
									{data.image ? <Box component="img" src={data.image} alt="" sx={{width:24,height:24,borderRadius:1,objectFit:"contain"}} /> : <FontAwesomeIcon icon={data.icon} />}
								</ListItemIcon>
								<ListItemText primary={data.title} />
							</ListItemButton>
						</ListItem>
					))}
				</List>
				<Divider />
				<List sx={{display:{xs:"block",sm:"none"},pb:"20px",flexShrink:0}}>
					<ListItem disablePadding>
						<ListItemButton onClick={signOutUser} sx={{minHeight:44,color:"error.main","& .MuiListItemIcon-root":{color:"inherit"}}}>
							<ListItemIcon><LogoutIcon /></ListItemIcon>
							<ListItemText primary="Sair" />
						</ListItemButton>
					</ListItem>
				</List>
				{/* <List>
					{["All mail", "Trash", "Spam"].map((text, index) => (
						<ListItem key={text} disablePadding>
							<ListItemButton>
								<ListItemIcon>
									{index % 2 === 0 ? (
										<InboxIcon />
									) : (
										<MailIcon />
									)}
								</ListItemIcon>
								<ListItemText primary={text} />
							</ListItemButton>
						</ListItem>
					))}
				</List> */}
			</Box>
			<Box
				display="flex"
				justifyContent="center"
				alignItems="center"
				mt="60px"
				sx={{
					width: "100%",
					display:{xs:"none",sm:"flex"}
				}}
			>
				<Box
					sx={{
						width: "50px",
						height: "50px"
					}}
				>
					<Diamond
						sx={{
							fontSize: "30px"
						}}
					/>
				</Box>
			</Box>
		</Box>
	);

	return (
		<div>
			<>
				<Drawer
					anchor="left"
					open={isdrawerOpen}
					onClose={toggleDrawer}
					sx={{
						".MuiPaper-root ": {
							paddingTop:{xs:"env(safe-area-inset-top, 0px)",sm:0},
							paddingBottom:{xs:"env(safe-area-inset-bottom, 0px)",sm:0},
							// display: 'flex',
							// justifyContent: 'space-between',
							// backgroundColor: 'blue'
						}
					}}
				>
					{list("left")}
				</Drawer>
			</>
		</div>
	);
}
