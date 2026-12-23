export const tableSx={
 borderCollapse:"separate !important",borderSpacing:"0 !important",width:"100%",
 "&& .MuiTableCell-root":{padding:"8px 12px !important",border:"0 !important",borderBottom:"1px solid #e7edf4 !important",color:"#24384d !important",fontSize:13,lineHeight:1.4,fontVariantNumeric:"tabular-nums",verticalAlign:"middle",backgroundImage:"none !important"},
 "&& .MuiTableCell-head":{height:"38px !important",boxSizing:"border-box",padding:"9px 12px !important",backgroundColor:"#e4eee7 !important",color:"#36594a !important",fontWeight:"750 !important",fontSize:"12px !important",lineHeight:"18px !important",textTransform:"none",whiteSpace:"nowrap",borderBottom:"1px solid #d2e2d7 !important"},
 "&& .MuiTableBody-root .MuiTableRow-root:nth-of-type(odd) .MuiTableCell-root":{backgroundColor:"#fff !important"},
 "&& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even) .MuiTableCell-root":{backgroundColor:"#f7f9fc !important"},
 "&& .MuiTableBody-root .MuiTableRow-root:hover .MuiTableCell-root":{backgroundColor:"#edf4fc !important"},
 "&& .MuiTableCell-alignRight":{textAlign:"right",whiteSpace:"nowrap"}
};
export const panelSx={border:"1px solid #dce4ed",borderRadius:"6px",boxShadow:"none",overflow:"hidden",minWidth:0};
export const tablePanelSx={...panelSx,boxShadow:"0 2px 5px rgba(24,44,66,0.08), 0 6px 16px rgba(24,44,66,0.10)"};
export const stockTableScrollSx={maxHeight:"min(420px, 55vh)",overflow:"auto",scrollbarWidth:"thin",scrollbarColor:"#a7b7c9 transparent"};
export const compactButtonSx={fontSize:12,minHeight:30,px:1.25,py:.35,lineHeight:1.5,whiteSpace:"nowrap","& .MuiButton-startIcon":{mr:.65,ml:0},"& .MuiButton-startIcon > *:nth-of-type(1)":{fontSize:16}};
export const compactInputSx={"& .MuiOutlinedInput-root":{fontSize:12,minHeight:32},"& .MuiOutlinedInput-input":{py:.75},"& .MuiInputLabel-root":{fontSize:12},"& .MuiInputLabel-root:not(.MuiInputLabel-shrink)":{transform:"translate(14px, 8px) scale(1)"},"& .MuiSelect-select":{minHeight:"18px !important"}};
export const sectionHeadingSx={px:.25,pt:.75,pb:1.25,minWidth:0};
export const sectionTitleSx={fontSize:20,fontWeight:750,lineHeight:1.35,color:"#182c42"};
export const filterSx={...compactInputSx,bgcolor:"#fff",minWidth:200,"& .MuiInputBase-input":{color:"#24384d"},"& .MuiOutlinedInput-notchedOutline":{borderColor:"#c5d2e0"},"&:hover .MuiOutlinedInput-notchedOutline":{borderColor:"#245783"}};

