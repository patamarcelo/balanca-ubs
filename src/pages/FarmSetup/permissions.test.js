import { userReducer } from "../../store/user/user.reducer";
import { USER_ACTIONS_TYPES } from "../../store/user/user.types";
import { selectCanManageFarms } from "../../store/user/user.selector";

const uid = {uid:"a"};
const state = claims => ({user:userReducer(undefined,{type:USER_ACTIONS_TYPES.SET_CURRENT_USER,payload:uid,claims})});
test("only active verified Firebase administrators see farm setup",()=>{
  expect(selectCanManageFarms(state({admin:true}))).toBe(true);
  expect(selectCanManageFarms(state({admin:false}))).toBe(false);
  expect(selectCanManageFarms(state({admin:"true"}))).toBe(false);
  expect(selectCanManageFarms(state({admin:true,isActive:false}))).toBe(false);
  expect(selectCanManageFarms(state({admin:true,farmApplicacoesOnly:true}))).toBe(false);
});
test("switching accounts never inherits administrative access",()=>{
  const old=state({admin:true}).user;
  const next=userReducer(old,{type:USER_ACTIONS_TYPES.SET_CURRENT_USER,payload:{uid:"b"}});
  expect(selectCanManageFarms({user:next})).toBe(false);
});
