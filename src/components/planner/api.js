import djangoApi from "../../utils/axios/axios.utils";
import { getAuth } from "firebase/auth";

const config = {
  ...(process.env.REACT_APP_PLANNER_API_URL ? { baseURL: process.env.REACT_APP_PLANNER_API_URL } : {}),
};
const request = async (method, path, options = {}) => {
  const user = getAuth().currentUser;
  if (!user) throw new Error("Sessão encerrada. Entre novamente.");
  const token = await user.getIdToken();
  return djangoApi.request({ ...config, method, url: "planner/" + path, ...options,
    headers: { Authorization: `Bearer ${token}` } }).then(r => r.data);
};

export const plannerApi = {
  options: () => request("get", "options/"),
  base: projeto_id => request("get", "mapa-base/", { params: { projeto_id } }),
  plantios: params => request("get", "plantios/", { params }),
  create: data => request("post", "criar-plantios/", { data }),
  split: data => request("post", "dividir-talhao/", { data }),
  confirmSplit: data => request("post", "confirmar-divisao/", { data }),
  edit: (id, data) => request("patch", `plantios/${id}/geometria/`, { data }),
};

export function errorMessage(err) {
  const data = err?.response?.data;
  if (typeof data === "string") return data.startsWith("<") ? "API Planner indisponível." : data;
  if (Array.isArray(data)) return data.join(" · ");
  if (data?.detail) return String(data.detail);
  if (data && typeof data === "object") return Object.entries(data).map(([key, value]) => key + ": " + (Array.isArray(value) ? value.join(", ") : JSON.stringify(value))).join(" · ");
  return err?.message || "Não foi possível concluir a operação.";
}
