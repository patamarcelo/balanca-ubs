export const isOpenApplication = app => ["sought", "active"].includes(app?.status);

export const applicationCountLabel = count =>
 count === 1 ? "1 aplicação aberta" : count + " aplicações abertas";

// A malformed response is not a zero count. Keep the last successful snapshot.
export function normalizeOpenApplicationCounts(response, scopeKey) {
 const values = response?.by_project;
 if (!values || typeof values !== "object" || Array.isArray(values)) return null;
 const permitted = new Set(scopeKey.slice(scopeKey.lastIndexOf(":")+1).split(",").filter(Boolean));
 const result = {};
 for (const [id, count] of Object.entries(values)) {
  if (!permitted.has(id)) continue;
  if (!Number.isSafeInteger(count) || count < 0) return null;
  result[id] = count;
 }
 return result;
}
