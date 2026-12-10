import { USER_ACTIONS_TYPES } from "./user.types";

import { createAction } from "../../utils/reducer/reducer";

export const setIsAdminUserReducer = (user) => {
	let boolean = false;
	if (user?.reloadUserInfo) {
		const isAdmin = user.reloadUserInfo.customAttributes;
		if (isAdmin) {
			const isAdminBool = JSON.parse(isAdmin);
			if (isAdminBool.admin) {
				boolean = true;
			} else {
				boolean = false;
			}
		}
	}
	return boolean;
};
export const setIsVendasUserReducer = (user) => {
	let boolean = false;
	if (user?.reloadUserInfo) {
		const isAdmin = user.reloadUserInfo.customAttributes;
		if (isAdmin) {
			const isAdminBool = JSON.parse(isAdmin);
			if (isAdminBool.isVendas) {
				boolean = true;
			} else {
				boolean = false;
			}
		}
	}
	return boolean;
};

export const setIsBalancaUserReducer = (user) => {
	let boolean = false;
	if (user?.reloadUserInfo) {
		const isAdmin = user.reloadUserInfo.customAttributes;
		if (isAdmin) {
			const isAdminBool = JSON.parse(isAdmin);
			if (isAdminBool.isBalanca) {
				boolean = true;
			} else {
				boolean = false;
			}
		}
	}
	return boolean;
};

export const setIsDefensivosUserReducer = (user) => {
	let boolean = false;
	if (user?.reloadUserInfo) {
		const isAdmin = user.reloadUserInfo.customAttributes;
		if (isAdmin) {
			const isAdminBool = JSON.parse(isAdmin);
			if (isAdminBool.isDefensivos) {
				boolean = true;
			} else {
				boolean = false;
			}
		}
	}
	return boolean;
};
export const setUnidadeOpUser = (user) => {
	let unidadeOp = "";
	if (user?.reloadUserInfo) {
		const customAttr = user.reloadUserInfo.customAttributes;
		if (customAttr) {
			const unidade = JSON.parse(customAttr);
			unidadeOp = unidade.unidadeOp;
		}
	}
	return unidadeOp;
};

export const setToken = (user) => {
	let token = "";
	if (user?.reloadUserInfo) {
		const customAttr = user.reloadUserInfo.customAttributes;
		if (customAttr) {
			const unidade = JSON.parse(customAttr);
			token = unidade.token;
		}
	}
	return token;
};

export const setUser = (user, claims) => {
	return {...createAction(USER_ACTIONS_TYPES.SET_CURRENT_USER, user), claims};
};

export const setIsAuthUser = (boolean) => {
	return createAction(USER_ACTIONS_TYPES.SET_AUTH_USER, boolean);
};

export const logOffUser = () => {
	return createAction(USER_ACTIONS_TYPES.LOG_OFF_USER);
};

export const setCanClassifyUserReducer = (user) => {
	let boolean = false;

	if (user?.reloadUserInfo?.customAttributes) {
		const claims = JSON.parse(
			user.reloadUserInfo.customAttributes
		);

		boolean = claims.canClassify === true;
	}

	return boolean;
};