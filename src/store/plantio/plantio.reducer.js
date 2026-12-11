import { PLANTIO_ACTIONS_TYPES } from "./plantio.types";

const savedSafra = localStorage.getItem("safraCiclo");
const savedUseMulti = localStorage.getItem("useMulti");


const INITIAL_STATE = {
	plantio: [],
	plantioMapAll: [],
	app: [],
	projectConfig: null,
	appFarmBox: [],
	safraCiclo: savedSafra ? JSON.parse(savedSafra) : { safra: "2025/2026", ciclo: "3" },
	pluvi: [],
	plantioCalendarDone: [],
	plantioColheitaAtual: [],
	colheitaPortaldata: [],
	useMulti: savedUseMulti ? JSON.parse(savedUseMulti) : false
};

export const plantioReducer = (state = INITIAL_STATE, action = {}) => {
	const { type, payload } = action;
	switch (type) {
		case PLANTIO_ACTIONS_TYPES.SET_PLANTIO:
			return {
				...state,
				plantio: payload
			};
		case PLANTIO_ACTIONS_TYPES.SET_PROJECT_CONFIG:
			return { ...state, projectConfig: payload };
		case PLANTIO_ACTIONS_TYPES.SET_APP:
			return {
				...state,
				app: payload
			};
		case PLANTIO_ACTIONS_TYPES.SET_APP_FARMBOX:
			return {
				...state,
				appFarmBox: payload
			};
		case PLANTIO_ACTIONS_TYPES.SET_SAFRA_CICLO:
			return {
				...state,
				safraCiclo: payload
			};
		case PLANTIO_ACTIONS_TYPES.SET_PLANTIO_MAP_ALL:
			return {
				...state,
				plantioMapAll: payload
			};
		case PLANTIO_ACTIONS_TYPES.SET_PLUVI:
			return {
				...state,
				pluvi: payload
			};
		case PLANTIO_ACTIONS_TYPES.SET_CALENDAR_DONE:
			return {
				...state,
				plantioCalendarDone: payload
			};
		case PLANTIO_ACTIONS_TYPES.SET_PLANTIO_COLHEITA_ATUAL:
			return {
				...state,
				plantioColheitaAtual: payload
			};
		case PLANTIO_ACTIONS_TYPES.SET_COLHEITA_PORTAL_DATA:
			return {
				...state,
				colheitaPortaldata: payload
			};
		case PLANTIO_ACTIONS_TYPES.SET_USE_MULTI:
			return {
				...state,
				useMulti: payload
			};
		default:
			return state;
	}
};
