import { Box, Tooltip } from "@mui/material";
import beans from "../../utils/assets/icons/beans2.png";
import rice from "../../utils/assets/icons/rice.png";
import soy from "../../utils/assets/icons/soy.png";
import corn from "../../utils/assets/icons/corn.png";
import question from "../../utils/assets/icons/question.png";

const icons={"feijao":beans,arroz:rice,soja:soy,milho:corn};
const normalize=value=>String(value??"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
export const plantationCulture=row=>row?.plantation?.culture_name||row?.plantation?.planned_culture_name||row?.cultura||row?.culture||"";
export function applicationCultures(app){
 const direct=app?.cultura||app?.culture||app?.dados?.cultura;
 const values=direct?[direct]:(app?.plantations||[]).map(plantationCulture);
 const unique=new Map();
 values.forEach(v=>{const key=normalize(v);if(!unique.has(key))unique.set(key,v)});
 return unique.size?[...unique.values()]:[""];
}
export default function CultureIcon({culture,size=22}){
 const name=String(culture||"").trim();
 const icon=icons[normalize(name)]||question;
 const label=name||"Cultura não definida";
 return <Tooltip title={label}><Box component="img" src={icon} alt={label} sx={{width:size,height:size,objectFit:"contain",flexShrink:0,display:"inline-block"}}/></Tooltip>;
}
export function ApplicationCultureIcons({app,size=24}){
 return <Box sx={{display:"inline-flex",alignItems:"center",gap:.5,flexShrink:0}}>{applicationCultures(app).map(c=><CultureIcon key={normalize(c)} culture={c} size={size}/>)}</Box>;
}
