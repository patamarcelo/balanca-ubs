import { combineReducers } from "redux";

import { userReducer } from "./user/user.reducer";
import { TruckReport } from "./trucks/reducer.trucks";
import { plantioReducer } from "./plantio/plantio.reducer";
import { programaReducer } from "./programas/programa.reducer";
import { taskMonitorReducer } from "./tasks/tasks-monitor.reducer";
import { uiReducer } from './ui/ui.reducer';

import { farmApplicacoesReducer } from "./farmApplicacoes/cache";

export const rootReducer = combineReducers({
	user: userReducer,
	truckLoads: TruckReport,
	plantio: plantioReducer,
	programa: programaReducer,
	taskMonitor: taskMonitorReducer,
	ui: uiReducer,
	farmApplicacoes: farmApplicacoesReducer,
});
