import { USER_ACTIONS_TYPES } from "./user.types";
import {
	setIsAdminUserReducer,
	setIsBalancaUserReducer,
	setUnidadeOpUser,
	setToken,
	setIsVendasUserReducer,
	setIsDefensivosUserReducer,
	setCanClassifyUserReducer,
} from "./user.action";

export const INITIAL_STATE = {
	currentUser: null,
	isAuth: false,
	isAdmin: false,
	isBalanca: false,
	unidadeOp: "",
	token: "",
	isVendas: false,
	isDefensivos: false,
	canClassify: false,
	canAccessFarmApplicacoes: false,
	canManageFarms: false,
};

export const userReducer = (state = INITIAL_STATE, action = {}) => {
	// process.env.NODE_ENV !== "production" && console.log("dispatch");
	// process.env.NODE_ENV !== "production" && console.log(action);
	const { type, payload, claims } = action;
	switch (type) {
		case USER_ACTIONS_TYPES.SET_CURRENT_USER:
			const isAdminUser = setIsAdminUserReducer(payload);
			const isBalanca = setIsBalancaUserReducer(payload);
			const unidadeOp = setUnidadeOpUser(payload);
			const token = setToken(payload);
			const isVendas = setIsVendasUserReducer(payload);
			const isDefensivos = setIsDefensivosUserReducer(payload);
			const canClassify = setCanClassifyUserReducer(payload);
			return {
				...state,
				currentUser: payload,
				isAdmin: isAdminUser,
				isBalanca: isBalanca,
				unidadeOp: unidadeOp,
				token: token,
				isVendas: isVendas,
				isDefensivos: isDefensivos,
				canClassify,
				canManageFarms: !!payload && (claims ? claims.admin === true && claims.isActive !== false && claims.farmApplicacoesOnly !== true : state.currentUser?.uid === payload.uid && state.canManageFarms === true),
				canAccessFarmApplicacoes: !!payload && (claims ? claims.canAccessFarmApplicacoes === true && claims.isActive !== false : state.currentUser?.uid === payload.uid && state.canAccessFarmApplicacoes === true),
			};
		case USER_ACTIONS_TYPES.SET_AUTH_USER:
			return {
				...state,
				isAuth: payload
			};
		case USER_ACTIONS_TYPES.SET_ADMIN_USER:
			return {
				...state,
				isAdmin: payload
			};
		case USER_ACTIONS_TYPES.LOG_OFF_USER:
			return INITIAL_STATE;
		default:
			return state;
	}
};
