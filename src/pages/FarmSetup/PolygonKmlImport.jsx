import { useEffect, useRef, useState } from "react";
import { Alert, Button, CircularProgress, Dialog, DialogContent, DialogTitle, Stack } from "@mui/material";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import RowKmlPicker from "./RowKmlPicker";
import { rowKmlCandidates } from "./rowKml";

// Read-only upload and explicit selection. The parent owns the draft and save.
export default function PolygonKmlImport({ upload, onApply, plotName, disabled, errorMessage }) {
  const [loading,setLoading]=useState(false), [picker,setPicker]=useState(null), [error,setError]=useState("");
  const request=useRef(0);
  useEffect(()=>()=>{request.current++;},[]);
  async function selectFile(event) {
    const file=event.target.files?.[0];
    event.target.value="";
    if(!file)return;
    setError("");setPicker(null);
    if(!/\.kml$/i.test(file.name)||file.size>10*1024*1024){
      setError("Selecione um arquivo KML de até 10 MB.");return;
    }
    const id=++request.current;
    setLoading(true);
    try {
      const result=rowKmlCandidates(await upload(file),file.name);
      if(id!==request.current)return;
      if(!result.valid.length){
        setError(result.warnings.join(" · ")||"O arquivo não contém polígonos válidos.");return;
      }
      setPicker({...result,filename:file.name});
    } catch(e) {
      if(id===request.current)setError(errorMessage(e));
    } finally {
      if(id===request.current)setLoading(false);
    }
  }
  return <Stack spacing={.75}>
    <Button component="label" variant="outlined" size="small" fullWidth disabled={disabled||loading} startIcon={<UploadFileOutlined/>}>
      Importar polígono (KML)
      <input type="file" hidden accept=".kml,application/vnd.google-earth.kml+xml" onChange={selectFile} disabled={disabled||loading}/>
    </Button>
    {error&&<Alert severity="error" onClose={()=>setError("")}>{error}</Alert>}
    {loading&&<Dialog open onClose={()=>{request.current++;setLoading(false);}}><DialogTitle>Lendo polígonos do KML</DialogTitle><DialogContent><Stack spacing={2} alignItems="center"><CircularProgress size={28}/><Button onClick={()=>{request.current++;setLoading(false);}}>Cancelar</Button></Stack></DialogContent></Dialog>}
    {picker&&<RowKmlPicker replacement data={picker} row={{plot:plotName}} onClose={()=>setPicker(null)} onApply={polygon=>{onApply(polygon);setPicker(null);}}/>}
  </Stack>;
}
