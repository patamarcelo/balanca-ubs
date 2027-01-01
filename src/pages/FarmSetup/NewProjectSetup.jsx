import { useState } from "react";
import { Alert, Autocomplete, Box, Button, Checkbox, CircularProgress, Divider, FormControlLabel, Paper, Stack, Switch, TextField, Typography } from "@mui/material";
import PersonAddAltOutlined from "@mui/icons-material/PersonAddAltOutlined";
import { getAllUsers } from "../../services/usersApi";
import { farmErrorMessage } from "../../services/farmRequestPolicy";

const userLabel = user => [user.displayName, user.email].filter(Boolean).join(" · ") || user.uid;

export default function NewProjectSetup({groups, settings, farmUsers, onSettings, onFarmUsers, busy}) {
  const [enabled, setEnabled] = useState({});
  const [users, setUsers] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadUsers() {
    if (loading || users) return;
    setLoading(true); setError("");
    try {
      const response = await getAllUsers();
      if (!response?.success || !Array.isArray(response.data)) throw new Error("Não foi possível carregar usuários.");
      setUsers(response.data.filter(user => user.uid && !user.disabled && user.customClaims?.isActive !== false)
        .sort((a,b) => userLabel(a).localeCompare(userLabel(b), "pt-BR")));
    } catch (e) { setError(farmErrorMessage(e, e.message)); }
    finally { setLoading(false); }
  }

  return <Paper variant="outlined" role="region" aria-label="Integrações e acesso de usuários" sx={{p:2,borderRadius:2,borderColor:"primary.main"}}>
    <Stack direction="row" alignItems="center" gap={1} mb={1}>
      <PersonAddAltOutlined color="primary"/>
      <Box><Typography fontWeight={700}>Integrações e acesso de usuários</Typography>
        <Typography variant="body2" color="text.secondary">Antes de confirmar o cadastro, escolha as integrações e os usuários que terão acesso aos novos projetos. Os projetos e permissões já existentes serão preservados.</Typography></Box>
    </Stack>
    {groups.map((farm,index) => <Box key={farm.key} mt={1.5}>
      {!!index && <Divider sx={{my:2}}/>}
      <Typography fontWeight={700}>{farm.name}</Typography>
      {farm.projects.map(project => <Stack key={project.key} direction={{xs:"column",md:"row"}} alignItems={{xs:"start",md:"center"}} gap={{xs:0,md:2}} sx={{mt:1,p:1,border:"1px solid",borderColor:"divider",borderRadius:1}}>
        <Typography sx={{flex:1}} fontWeight={600}>{project.name}</Typography>
        <FormControlLabel control={<Switch color="success" disabled={busy} checked={!!settings[project.key]?.farm_applicacoes_enabled} onChange={e=>onSettings(project.key,"farm_applicacoes_enabled",e.target.checked)}/>} label="FarmAplicações"/>
        <FormControlLabel control={<Switch disabled={busy} checked={!!settings[project.key]?.farmbox_enabled} onChange={e=>onSettings(project.key,"farmbox_enabled",e.target.checked)}/>} label="FarmBox"/>
      </Stack>)}
      {farm.projects.some(project=>settings[project.key]?.farmbox_enabled) && <Typography variant="caption" color="warning.main" display="block" mt={.5}>Os IDs de integração FarmBox continuam sendo configurados separadamente, se necessário.</Typography>}
      <FormControlLabel sx={{mt:1}} control={<Switch color="success" disabled={busy} checked={!!enabled[farm.key] || !!farmUsers[farm.key]?.length} onChange={e=>{
        const value=e.target.checked;
        setEnabled(old=>({...old,[farm.key]:value}));
        if(value) loadUsers(); else onFarmUsers(farm.key,[]);
      }}/>} label="Liberar os novos projetos desta fazenda para usuários"/>
      {(enabled[farm.key] || farmUsers[farm.key]?.length>0) && <Stack gap={1}>
        {error && <Alert severity="warning" action={<Button size="small" onClick={loadUsers} disabled={loading}>Tentar novamente</Button>}>{error}</Alert>}
        <Autocomplete multiple disableCloseOnSelect size="small" fullWidth
          options={users || []} loading={loading} disabled={busy || !users}
          value={(users||[]).filter(user=>(farmUsers[farm.key]||[]).includes(user.uid))}
          isOptionEqualToValue={(a,b)=>a.uid===b.uid}
          getOptionLabel={userLabel}
          onChange={(_, selected)=>onFarmUsers(farm.key,selected.map(user=>user.uid))}
          renderOption={(props,user,{selected})=><li {...props} key={user.uid}><Checkbox checked={selected} size="small"/>{userLabel(user)}</li>}
          renderInput={params=><TextField {...params} label="Usuários autorizados" placeholder="Buscar nome ou e-mail" InputProps={{...params.InputProps,endAdornment:<>{loading&&<CircularProgress size={16}/>} {params.InputProps.endAdornment}</>}}/>}/>
        <Typography variant="caption" color="text.secondary">{farmUsers[farm.key]?.length||0} selecionado(s). A seleção concede acesso aos projetos novos; não altera as demais permissões do usuário.</Typography>
      </Stack>}
    </Box>)}
  </Paper>;
}
