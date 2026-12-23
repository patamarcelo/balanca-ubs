import { useEffect, useState } from "react";
import { farmRequest } from "../../services/farmApplicacoesApi";
import { normalizeOpenApplicationCounts } from "./applicationCountUtils";

const EMPTY = Object.freeze({});

export function useOpenApplicationCounts(scopeKey, version, project, page) {
 const [snapshot, setSnapshot] = useState(null);
 useEffect(() => {
  if (!scopeKey) return;
  let active = true, generation = 0, timer;
  const refresh = () => {
   const current = ++generation;
   farmRequest("applications/count/").then(data => {
    if (!active || current !== generation) return;
    const counts = normalizeOpenApplicationCounts(data, scopeKey);
    if (counts !== null) setSnapshot({scopeKey, counts});
   }).catch(error => {
    if (!active || current !== generation) return;
    if (error?.farmSession || [401, 403].includes(error?.response?.status)) setSnapshot(null);
    // Preserve the last successful count for this session on transient errors.
   });
  };
  // Focus and visibility often fire together; collapse them into one request.
  const scheduleRefresh = () => {
   if (document.visibilityState !== "visible") return;
   clearTimeout(timer);
   timer = setTimeout(refresh, 120);
  };
  refresh();
  window.addEventListener("focus", scheduleRefresh);
  document.addEventListener("visibilitychange", scheduleRefresh);
  return () => {
   active = false;
   clearTimeout(timer);
   window.removeEventListener("focus", scheduleRefresh);
   document.removeEventListener("visibilitychange", scheduleRefresh);
  };
 }, [scopeKey, version, project, page]);
 // Never display a snapshot belonging to another user or permission scope.
 return snapshot && snapshot.scopeKey === scopeKey ? snapshot.counts : EMPTY;
}
