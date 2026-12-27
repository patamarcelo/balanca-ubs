import { Box } from "@mui/material";
const inputColors={inseticida:"218,78,75",herbicida:"166,166,54",adjuvante:"136,171,172",oleo:"120,161,144",micronutrientes:"118,192,226",fungicida:"238,165,56",fertilizante:"76,180,211",nutricao:"87,77,109",biologico:"69,133,255"};
export default function InputCategory({name,compact=false}){
 const key=String(name||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
 const rgb=inputColors[key.startsWith("oleo")?"oleo":key==="micronutriente"?"micronutrientes":key]||"112,130,151";
 if(!name)return null;
 const label=/^oleo\s+mineral\s*\/\s*vegetal\s*:?$/.test(key)?"Óleo Mineral":name;
 return <Box component="span" sx={{display:"inline-flex",alignItems:"center",justifyContent:"flex-start",boxSizing:"border-box",width:compact?"fit-content":116,minWidth:compact?0:116,maxWidth:compact?"100%":116,height:compact?"auto":22,minHeight:22,flexShrink:0,whiteSpace:"nowrap",gap:.7,px:.8,py:.25,borderRadius:compact?"999px":1,bgcolor:"rgba("+rgb+",.14)",border:"1px solid rgba("+rgb+",.35)",color:"#34465b",fontSize:11,fontWeight:650,lineHeight:1.4}}><Box component="span" sx={{width:7,height:7,borderRadius:"50%",bgcolor:"rgb("+rgb+")",flexShrink:0}}/><Box component="span" title={label} sx={{minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:compact?"normal":"nowrap",overflowWrap:compact?"anywhere":undefined}}>{label}</Box></Box>;
}
