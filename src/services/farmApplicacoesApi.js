import { getAuth } from "firebase/auth";
import djangoApi from "../utils/axios/axios.utils";
import { authenticatedFarmRequest } from "./farmRequestPolicy";

export const FARM_CLAIMS = [
 ["canAccessFarmApplicacoes","Acessar central"],
 ["canExecuteFarmApplicacoes","Registrar progressões"],
 ["canMoveFarmInputs","Movimentar insumos"],
 ["canManageFarmStock","Gerenciar estoque físico"],
 ["canEditFarmApplicacoes","Editar aplicações"],
 ["canCloseFarmApplicacoes","Encerrar aplicações"],
 ["farmApplicacoesOnly","Acesso exclusivo ao FarmApplicacoes"],
];

export async function farmRequest(path, method="GET", data) {
 return authenticatedFarmRequest(getAuth(), async token => {
  const result = await djangoApi.request({url:"farm-applicacoes/"+path, method, data, headers:{Authorization:"Bearer "+token}});
  return result.data;
 });
}
