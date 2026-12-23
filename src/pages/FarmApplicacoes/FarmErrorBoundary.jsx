import { Component, useLayoutEffect } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";

// Including body protects dialogs rendered in MUI portals. Restore the
// previous document settings when leaving the FarmApplicacoes route.
export function FarmDocumentLanguage({ children }) {
 useLayoutEffect(() => {
  const nodes = [document.documentElement, document.body];
  const previous = nodes.map(node => ({node, lang: node.getAttribute("lang"), translate: node.getAttribute("translate"), notranslate: node.classList.contains("notranslate")}));
  for (const {node} of previous) { node.setAttribute("lang", "pt-BR"); node.setAttribute("translate", "no"); node.classList.add("notranslate"); }
  let meta = document.querySelector('meta[name="google"][content="notranslate"]');
  const created = !meta;
  if (created) { meta = document.createElement("meta"); meta.name = "google"; meta.content = "notranslate"; document.head.appendChild(meta); }
  return () => {
   for (const {node, lang, translate, notranslate} of previous) {
    for (const [key, value] of [["lang", lang], ["translate", translate]]) {
     if (value == null) node.removeAttribute(key); else node.setAttribute(key, value);
    }
    if (!notranslate) node.classList.remove("notranslate");
   }
   if (created) meta.remove();
  };
 }, []);
 return children;
}

export default class FarmErrorBoundary extends Component {
 state = { failed: false };
 static getDerivedStateFromError() { return { failed: true }; }
 componentDidCatch(error) { console.error("FarmApplicacoes: falha de interface", error?.name, error?.message); }
 render() {
  if (!this.state.failed) return this.props.children;
  return <Box translate="no" lang="pt-BR" className="notranslate" sx={{minHeight:"100dvh",display:"grid",placeItems:"center",p:2,bgcolor:"#f5f7fa",color:"#172b42"}}>
   <Stack spacing={2} sx={{maxWidth:480,bgcolor:"#fff",p:3,borderRadius:2,border:"1px solid #dce4ed"}}>
    <Typography variant="h6" fontWeight={700}>Não foi possível atualizar a tela</Typography>
    <Alert severity="warning">Se você acabou de registrar uma progressão ou movimentação, ela pode já ter sido salva. Recarregue a página e confira o histórico antes de repetir o lançamento.</Alert>
    <Button variant="contained" onClick={()=>window.location.reload()}>Recarregar página</Button>
   </Stack>
  </Box>;
 }
}
