// DRF's manual Firebase authentication can return 403 for an invalid session.
const SESSION_MESSAGE = "Sessão expirada ou inválida. Saia e entre novamente para continuar.";
const authDetails = new Set(["Sessão inválida.", "Entre com sua conta.", "Authentication credentials were not provided."]);

export function farmErrorMessage(error, fallback = "Não foi possível concluir a operação.") {
 const detail = error?.response?.data?.detail;
 if (typeof detail === "string" && detail.trim()) return detail;
 if (Array.isArray(detail) && detail.every(item => typeof item === "string")) return detail.join(" ") || fallback;
 return fallback;
}

export function isFarmAuthError(error) {
 const status = error?.response?.status;
 const detail = error?.response?.data?.detail;
 return status === 401 || (status === 403 && (authDetails.has(detail) ||
  ["not_authenticated", "authentication_failed"].includes(error?.response?.data?.code)));
}

function sessionError(cause) {
 const error = new Error(SESSION_MESSAGE);
 error.farmSession = true;
 error.response = {status: cause?.response?.status || 401, data: {detail: SESSION_MESSAGE}};
 return error;
}

function normalizeError(error) {
 const detail = error?.response?.data?.detail;
 if (detail != null && typeof detail !== "string") {
  error.response = {...error.response, data: {...error.response.data, detail: farmErrorMessage(error)}};
 }
 return error;
}

export async function authenticatedFarmRequest(auth, send) {
 const user = auth.currentUser;
 if (!user) throw sessionError();
 const ensureUser = () => { if (auth.currentUser?.uid !== user.uid) throw sessionError(); };
 const request = async force => {
  ensureUser();
  let token;
  try { token = await user.getIdToken(force); }
  catch (error) {
   if (error?.code === "auth/network-request-failed") throw error;
   throw sessionError(error);
  }
  ensureUser();
  const result = await send(token);
  ensureUser();
  return result;
 };
 try { return await request(false); }
 catch (error) {
  ensureUser();
  if (error.farmSession || !isFarmAuthError(error)) throw normalizeError(error);
  ensureUser();
  // Retry only authentication failures, never permission denials or validation errors.
  try { return await request(true); }
  catch (retryError) {
   ensureUser();
   if (isFarmAuthError(retryError)) throw sessionError(retryError);
   throw normalizeError(retryError);
  }
 }
}
