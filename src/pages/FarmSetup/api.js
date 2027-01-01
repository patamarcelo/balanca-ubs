import { getAuth } from "firebase/auth";
import djangoApi from "../../utils/axios/axios.utils";
import { authenticatedFarmRequest } from "../../services/farmRequestPolicy";

function request(method, path, data) {
  return authenticatedFarmRequest(getAuth(), async token => {
    const headers = { Authorization: "Bearer " + token };
    if (data instanceof FormData) headers["Content-Type"] = "multipart/form-data";
    const response = await djangoApi.request({ method, url: "farm-setup/" + path, data, headers });
    return response.data;
  });
}

export const farmSetupApi = {
  catalog: () => request("GET", "catalog/"),
  plots: id => request("GET", `projects/${id}/plots/`),
  kml: files => { const form = new FormData(); files.forEach(f => form.append("files", f)); return request("POST", "import-kml/", form); },
  preview: data => request("POST", "preview/", data),
  confirm: (data, token, projectSettings) => request("POST", "confirm/", { data, token, ...(projectSettings ? {project_settings: projectSettings} : {}) }),
  history: () => request("GET", "history/"),
  edit: (kind, id, data) => request("PATCH", `config/${kind}/${id}/`, data),
};
