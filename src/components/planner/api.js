import djangoApi from "../../utils/axios/axios.utils";

const config = {
  headers: { Authorization: `Token ${process.env.REACT_APP_DJANGO_TOKEN}` },
  ...(process.env.REACT_APP_PLANNER_API_URL ? { baseURL: process.env.REACT_APP_PLANNER_API_URL } : {}),
};
const request = (method, path, options = {}) =>
  djangoApi.request({ ...config, method, url: "planner/" + path, ...options }).then(r => r.data);

export const plannerApi = {
  importKml: (file, kind) => {
    const data = new FormData();
    data.append("files", file);
    data.append("kind", kind);
    return request("post", "import-kml/", { data, headers: {...config.headers, "Content-Type":"multipart/form-data"} });
  },
  options: () => request("get", "options/"),
  base: projeto_id => request("get", "mapa-base/", { params: { projeto_id } }),
  baseOverlaps: projeto_id => request("get", "mapa-base/sobreposicoes/", { params: { projeto_id } }),
  previewBase: (id, data) => request("post", `mapa-base/${id}/geometria/`, { data }),
  editBase: (id, data) => request("patch", `mapa-base/${id}/geometria/`, { data }),
  plantios: params => request("get", "plantios/", { params }),
  create: data => request("post", "criar-plantios/", { data }),
  split: data => request("post", "dividir-talhao/", { data }),
  confirmSplit: data => request("post", "confirmar-divisao/", { data }),
  previewEdit: (id, data) => request("post", `plantios/${id}/geometria/`, { data }),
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
