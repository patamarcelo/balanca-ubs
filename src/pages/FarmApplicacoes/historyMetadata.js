export const formatAuthorName=value=>{
 if(typeof value!=="string")return "";
 const name=value.trim().replace(/\s+/g," ");
 if(name!==name.toLocaleUpperCase("pt-BR")&&name!==name.toLocaleLowerCase("pt-BR"))return name;
 return name.toLocaleLowerCase("pt-BR").split(" ").map((word,i)=>i>0&&["da","das","de","do","dos","e"].includes(word)?word:word.replace(/(^|[-'’])\p{L}/gu,letter=>letter.toLocaleUpperCase("pt-BR"))).join(" ");
};
