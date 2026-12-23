import { Children, isValidElement } from "react";
import { Table, TableHead, TableBody, TableRow, TableCell, useMediaQuery } from "@mui/material";

// Keep the original Table/children in desktop mode. Phones render semantic
// records with the same cell content, keys and row actions, without tbody/tr/td.
const layouts={
 "farm-plots-table":{title:0,compact:true,labels:{1:"Solic. (ha)",2:"Aplic. (ha)",3:"Rest. (ha)",4:"Progresso"}},
 "farm-inputs-table":{title:0},
 "farm-progress-table":{title:0,wide:[4,5],actions:[5]},
 "farm-movement-table":{title:1,wide:[5,6],actions:[0,6],labels:{0:"Selecionar",6:"Ações"}},
 "farm-movement-summary":{title:0},
 "farm-movement-history":{title:1,wide:[6],actions:[6]},
 "farm-maintenance-plots":{title:0,wide:[4],actions:[4]},
 "farm-maintenance-inputs":{title:0,wide:[2,3,5],actions:[5],labels:{5:"Ação"}},
 "farm-stock-balances":{title:0},
 "farm-stock-consolidated-history":{title:2,wide:[1,7]},
 "farm-stock-history":{title:1,wide:[7,8],actions:[8]}
};
const elements=children=>Children.toArray(children).filter(isValidElement);
const labelOf=cell=>{
 const value=cell?.props?.children;
 return typeof value==="string"||typeof value==="number"?String(value):"";
};

function MobileRecord({row,labels,layout}){
 const cells=elements(row.props.children);
 const selected=!!row.props.selected;
 const total=String(row.props.className||"").split(" ").includes("farm-total");
 const tone=row.props["data-farm-tone"];
 const interactive=typeof row.props.onClick==="function";
 const title=layout.title??0;
 const ordered=cells.map((cell,index)=>({cell,index})).sort((a,b)=>(a.index===title?-1:b.index===title?1:a.index-b.index));
 const classes=["farm-record-card",layout.compact?"farm-record-card--compact-plots":"",selected?"farm-record-card--selected":"",total?"farm-record-card--total":"",tone?"farm-record-card--"+tone:""].filter(Boolean).join(" ");
 return <div className={classes} role={interactive?"button":"group"} tabIndex={interactive?(row.props.tabIndex??0):undefined}
  aria-pressed={interactive?selected:undefined} onClick={row.props.onClick} onKeyDown={row.props.onKeyDown}>
  {ordered.map(({cell,index})=>{
   const message=Number(cell.props.colSpan)>1;
   const isTitle=index===title&&!message;
   const wide=message||isTitle||layout.wide?.includes(index);
   const actions=layout.actions?.includes(index);
   const label=layout.labels?.[index]??labels[index];
   return <div key={cell.key??index} className={["farm-record-field",wide?"farm-record-field--wide":"",isTitle?"farm-record-field--title":"",message?"farm-record-field--message":"",actions?"farm-record-field--actions":""].filter(Boolean).join(" ")}>
    {!message&&!isTitle&&label&&<span className="farm-record-label">{label}</span>}
    <div className="farm-record-value">{cell.props.children}</div>
   </div>;
  })}
 </div>;
}
export default function ResponsiveFarmTable({children,emptyText,className="",...props}){
 const phone=useMediaQuery("(max-width: 599.95px)",{noSsr:true});
 const layout=Object.entries(layouts).find(([name])=>className.split(" ").includes(name))?.[1];
 if(!phone||!layout)return <Table {...props} className={className}>{children}</Table>;
 const sections=elements(children);
 const head=sections.find(el=>el.type===TableHead);
 const body=sections.find(el=>el.type===TableBody);
 const header=elements(head?.props.children).find(el=>el.type===TableRow);
 const labels=elements(header?.props.children).map(labelOf);
 const rows=elements(body?.props.children);
 // A future custom row component must not silently disappear.
 const supported=!!body&&rows.every(row=>row.type===TableRow&&elements(row.props.children).every(cell=>cell.type===TableCell));
 if(!supported)return <div style={{width:"100%",overflowX:"auto"}}><Table {...props} className={className}>{children}</Table></div>;
 return <div className="farm-records" role="region" aria-label={props["aria-label"]||undefined} aria-busy={body.props["aria-busy"]}>
  {rows.map((row,index)=><MobileRecord key={row.key??index} row={row} labels={labels} layout={layout}/>)}
  {!rows.length&&emptyText&&<div className="farm-record-empty">{emptyText}</div>}
 </div>;
}
