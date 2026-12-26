import { createTheme } from "@mui/material/styles";

// Same visual identity as FarmAplicações; scoped to this administrative module.
export const farmSetupTheme = createTheme({
  palette:{
    mode:"light",primary:{main:"#245783"},secondary:{main:"#64748b"},success:{main:"#278449"},
    warning:{main:"#936000"},error:{main:"#a34238"},background:{default:"#f5f7fa",paper:"#fff"},
    text:{primary:"#172b42",secondary:"#64748b"},divider:"#dce4ed",
  },
  shape:{borderRadius:4},
  typography:{fontFamily:"Inter, system-ui, sans-serif",button:{textTransform:"none",fontWeight:650}},
  components:{
    MuiPaper:{styleOverrides:{rounded:{borderRadius:6}}},
    MuiButton:{
      defaultProps:{variant:"outlined",size:"small",disableElevation:true},
      styleOverrides:{root:{borderRadius:4,boxShadow:"none",minHeight:32,whiteSpace:"nowrap"},outlinedPrimary:{color:"#245783",borderColor:"#91abc4","&:hover":{borderColor:"#245783",backgroundColor:"#edf4fc"}}},
    },
    MuiTextField:{defaultProps:{variant:"outlined",size:"small"}},
    MuiOutlinedInput:{styleOverrides:{root:{backgroundColor:"#fff",borderRadius:5,minHeight:40,fontSize:14,"& fieldset":{borderColor:"#c4d0de"},"&:hover fieldset":{borderColor:"#7f9ab5"},"&.Mui-focused fieldset":{borderColor:"#245783"},"&.Mui-error fieldset":{borderColor:"#a34238"}}}},
    MuiInputLabel:{styleOverrides:{root:{fontSize:14}}},
    MuiFormHelperText:{styleOverrides:{root:{fontSize:11,marginLeft:0}}},
    MuiChip:{defaultProps:{size:"small",variant:"outlined"},styleOverrides:{root:{borderRadius:4,fontWeight:600}}},
    MuiDialogTitle:{styleOverrides:{root:{backgroundColor:"#f4f7fa",borderBottom:"1px solid #dce4ed",color:"#182c42",fontSize:19,fontWeight:750}}},
    MuiDialogContent:{styleOverrides:{root:{backgroundColor:"#f5f7fa"}}},
    MuiDialogActions:{styleOverrides:{root:{backgroundColor:"#fff",padding:"12px 16px",borderTop:"1px solid #dce4ed",
      "&& .MuiButton-outlinedError:not(.Mui-disabled)":{color:"#a34238",borderColor:"#cc8981",backgroundColor:"#fff7f6","&:hover":{borderColor:"#a34238",backgroundColor:"#fbe9e7"}},
      "&& .MuiButton-outlinedWarning:not(.Mui-disabled)":{color:"#936000",borderColor:"#d6a744",backgroundColor:"#fff9eb","&:hover":{borderColor:"#936000",backgroundColor:"#fff1cc"}},
      "&& .MuiButton-outlinedSuccess:not(.Mui-disabled)":{color:"#278449",borderColor:"#81b68e",backgroundColor:"#f2f9f3","&:hover":{borderColor:"#278449",backgroundColor:"#e3f2e6"}},
    }}},
    // Legacy pages ship global th/td rules (including !important). Keep the
    // fix limited to the FarmSetup theme, without altering those pages.
    MuiTable:{styleOverrides:{root:{
      "&& .MuiTableCell-root":{padding:"10px 12px !important",border:"0 !important",borderBottom:"1px solid #e4ebf3 !important",color:"#24384d !important",verticalAlign:"middle",fontSize:13,lineHeight:1.45},
      "&& .MuiTableCell-head":{backgroundColor:"#e4eee7 !important",color:"#36594a !important",fontWeight:"750 !important",fontSize:"12px !important",padding:"10px 12px !important",borderRight:"0 !important",borderBottom:"1px solid #d2e2d7 !important"},
      "&& .MuiTableCell-paddingCheckbox":{padding:"4px 6px !important",width:44},
      "&& .MuiTableBody-root .MuiTableRow-root:hover":{backgroundColor:"#edf4fc !important",color:"#24384d !important"},
      "&& .MuiTableBody-root .MuiTableRow-root.Mui-selected":{backgroundColor:"#e3eef9 !important"},
    }}},
    MuiTableCell:{styleOverrides:{root:{borderBottom:"1px solid #e7edf4",fontSize:13,color:"#24384d",padding:"8px 10px"},head:{backgroundColor:"#e4eee7",color:"#36594a",fontWeight:750,fontSize:12,whiteSpace:"nowrap"}}},
    MuiTableRow:{styleOverrides:{root:{backgroundColor:"#fff","&:nth-of-type(even)":{backgroundColor:"#f7f9fc"},"&.Mui-selected":{backgroundColor:"#e6eef8"},"&:hover":{backgroundColor:"#edf4fc"}}}},
    MuiAccordion:{styleOverrides:{root:{boxShadow:"none",borderRadius:6,"&:before":{display:"none"}}}},
  }
});
export const setupPanelSx={border:"1px solid #dce4ed",borderRadius:"6px",boxShadow:"0 1px 3px rgba(24,44,66,.07)",minWidth:0};
export const setupIconSx={p:1,display:"flex",border:"1px solid #dce4ed",borderRadius:"6px",color:"#245783",backgroundColor:"#edf4fc"};
