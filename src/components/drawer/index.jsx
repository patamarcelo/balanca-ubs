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
import { getAuth } from "firebase/auth";

import { useNavigate } from "react-router-dom";

import { useSelector } from "react-redux";
import {
	selectUnidadeOpUser,
	selectIsDefensivosUser,
	selectIsAdminUser,
	selectCanClassifyUser,
} from "../../store/user/user.selector";

import { useEffect, useState } from "react";

export default function TempDrawer({ toggleDrawer, isdrawerOpen }) {
	const isDefensivosUser = useSelector(selectIsDefensivosUser);
	const isAdminUser = useSelector(selectIsAdminUser);

	const navigate = useNavigate();

	const handlerNvaigate = (to) => {
		navigate(to);
	};

	const unidadeOpUser = useSelector(selectUnidadeOpUser);
	const canClassifyUser = useSelector(selectCanClassifyUser);
	const [filteredArr, setFilteredArr] = useState([]);
	const [canAccessFarm, setCanAccessFarm] = useState(false);

	useEffect(() => {
		let active = true;
		setCanAccessFarm(false);
		if (isdrawerOpen) {
			const user = getAuth().currentUser;
			if (user) user.getIdTokenResult(true).then(({ claims }) => {
				if (active) setCanAccessFarm(claims.canAccessFarmApplicacoes === true && claims.isActive !== false);
			}).catch(() => { if (active) setCanAccessFarm(false); });
		}
		return () => { active = false; };
	}, [isdrawerOpen]);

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


	useEffect(() => {
		const newArr = NAVIGATION.filter((data) => data.permission === true);
		setFilteredArr(newArr);
	}, [
		unidadeOpUser,
		isDefensivosUser,
		isAdminUser,
		canClassifyUser,
		canAccessFarm,
	]);

	const list = (anchor) => (
		<Box
			sx={{
				width: 250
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
					width: "100%"
				}}
			>
				<List>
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
					width: "100%"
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
