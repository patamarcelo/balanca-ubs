import {buildKml} from "./exports";

const path=[{lat:-5,lng:-48},{lat:-5,lng:-47.99},{lat:-4.99,lng:-48}];
const row={name:"A01 & B",path,center:{lat:"-4.997",lng:"-47.997"},color:"#ffffff",status:"Base",planned:10,executed:null,remaining:null};
const meta={title:"Safira",subtitle:"Mapa base"};
test("KML exports independently named polygons and center pointers",()=>{
  const result=buildKml([row],meta);
  const doc=new DOMParser().parseFromString(result.content,"application/xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  expect(doc.getElementsByTagName("Polygon")).toHaveLength(1);
  expect(doc.getElementsByTagName("Point")).toHaveLength(1);
  const pin=doc.getElementsByTagName("Point")[0];
  expect(pin.parentNode.getElementsByTagName("name")[0].textContent).toBe(row.name);
  expect(pin.getElementsByTagName("coordinates")[0].textContent).toBe("-47.997,-4.997,0");
  expect(result.missingCenters).toBe(0);
});
test("invalid centers do not create false markers or remove polygons",()=>{
  const result=buildKml([{...row,center:{lat:"",lng:0}}],meta);
  expect(result.missingCenters).toBe(1);
  expect(result.content).not.toContain("<Point>");
  expect(result.content).toContain("<Polygon>");
});
