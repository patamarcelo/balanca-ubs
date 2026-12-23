import {Box,Button} from "@mui/material";
import ListAltOutlinedIcon from "@mui/icons-material/ListAltOutlined";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
const choices=[
 {value:"all",label:"Todos",icon:ListAltOutlinedIcon,fg:"#245783",bg:"#eaf2fb",border:"#92aecb"},
 {value:"in",label:"Entrada",icon:ArrowDownwardIcon,fg:"#267343",bg:"#e6f4ea",border:"#90bc9b"},
 {value:"out",label:"Saída",icon:ArrowUpwardIcon,fg:"#b32626",bg:"#fce8e8",border:"#dba4a4"}
];
export default function StockMovementFilter({value,onChange}){
 return <Box role="group" aria-label="Filtrar direção das movimentações" sx={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:.75,width:{xs:"100%",sm:315},mb:1}}>
  {choices.map(({value:key,label,icon:Icon,fg,bg,border})=>{
   const active=value===key;
   return <Button key={key} type="button" size="small" variant="outlined" aria-pressed={active} onClick={()=>onChange(key)} startIcon={<Icon/>}
    sx={{minWidth:0,minHeight:32,px:{xs:.5,sm:1},fontSize:12,fontWeight:active?750:550,whiteSpace:"nowrap",textTransform:"none",color:fg,bgcolor:active?bg:"#fff",borderColor:active?border:"#d5dfe8",boxShadow:active?"inset 0 0 0 1px "+border:"none","&:hover":{bgcolor:bg,borderColor:border},"& .MuiButton-startIcon":{mr:.5,ml:0},"& .MuiButton-startIcon > svg":{fontSize:16}}}>{label}</Button>;
  })}
 </Box>;
}
