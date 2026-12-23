import { farmErrorMessage } from "../../services/farmRequestPolicy";

export function isApplicationSnapshot(application, id = application?.id) {
 return application != null && application.id != null && String(application.id) === String(id) &&
  Array.isArray(application.plantations) &&
  (application.inputs == null || Array.isArray(application.inputs)) &&
  (application.progresses == null || Array.isArray(application.progresses));
}

export function hasProgressOperation(application, operationId) {
 return (Array.isArray(application?.farm_execution_audit) ? application.farm_execution_audit : []).some(entry => entry?.operation_id === operationId && entry.action === "progress") ||
  (Array.isArray(application?.progresses) ? application.progresses : []).some(entry => entry?.farm_operation_id === operationId || entry?.id === operationId);
}

// A write can succeed even if its response fails. Reconcile against the exact
// operation UUID, not the total hectares (which another user could have changed).
export async function saveProgress(request, project, appId, payload) {
 const path = "projects/"+project+"/applications/";
 let failure;
 try {
  const response = await request(path+appId+"/actions/", "POST", payload);
  if (response?.ok === true && isApplicationSnapshot(response.application, appId)) return response.application;
  failure = new Error("Resposta de confirmação incompleta.");
 } catch (error) { failure = error; }

 // Do not reconcile under a different or invalid session.
 if (!failure.farmSession) {
  try {
   const latest = await request(path);
   const application = latest?.applications?.find(item => String(item.id) === String(appId));
   if (isApplicationSnapshot(application, appId) && hasProgressOperation(application, payload.operation_id)) return application;
  } catch (error) {
   if (error.farmSession) failure = error;
  }
 }
 const status = failure?.response?.status;
 const uncertain = failure.farmSession || !status || status >= 500 || status === 408;
 const error = new Error(uncertain
  ? (failure.farmSession ? farmErrorMessage(failure) + " " : "") + "Não foi possível confirmar o registro. Confira o histórico antes de lançar novamente. Se tentar confirmar neste formulário, o mesmo identificador será mantido."
  : farmErrorMessage(failure, "Não foi possível registrar a progressão. Confira os dados e atualize a aplicação se necessário."));
 error.uncertain = uncertain;
 throw error;
}
