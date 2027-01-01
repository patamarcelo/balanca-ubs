import { applyRowKml,rowKmlCandidates } from "./rowKml";
const points=[{lat:1,lng:1},{lat:1,lng:2},{lat:2,lng:2}];
const polygon={name:"Nome KML",source:"mapa.kml",index:1,points,area:15.2,center:{lat:1,lng:1}};
test("attaches a contour only to the intended unmapped row and preserves its official area and name",()=>{
  const original=[{key:1,plot:"TL01",area:"27,30",source:"Manual",farm:"A",project:"P"},
    {key:2,plot:"TL02",area:"20",source:"Excel"}];
  const result=applyRowKml(original,1,polygon);
  expect(result[0]).toMatchObject({key:1,plot:"TL01",area:"27,30",points,geometricArea:15.2,geometricCenter:polygon.center,source:"Manual + mapa.kml • 1",farm:"A",project:"P",areaSuggested:false,directGeometry:true});
  expect(result[1]).toBe(original[1]);
  expect(applyRowKml(result,1,{...polygon,points:[]})[0]).toBe(result[0]);
});
test("suggests KML name and area only when empty",()=>{
  const result=applyRowKml([{key:1,plot:" ",area:"",source:"Manual"}],1,polygon);
  expect(result[0]).toMatchObject({plot:"Nome KML",area:"15.2",areaSuggested:true});
  expect(applyRowKml([{key:1,plot:"TL10",area:"0"}],1,polygon)[0].area).toBe("0");
});
test("reports invalid entries and returns valid polygons without silently selecting one",()=>{
  const invalid={name:"Inválido",source:"mapa.kml",index:2,error:"contorno inválido"};
  const result=rowKmlCandidates({polygons:[polygon,invalid,{...polygon,index:3}],errors:["Arquivo parcialmente inválido"]},"mapa.kml");
  expect(result.valid).toHaveLength(2);
  expect(result.warnings).toEqual(["Arquivo parcialmente inválido","mapa.kml • polígono 2: contorno inválido"]);
  expect(rowKmlCandidates({polygons:[{...polygon,points:[]}],errors:[]},"mapa.kml").valid).toHaveLength(0);
});

test("explicit replacement changes only the selected draft contour and preserves manual area",()=>{
  const old={key:1,plot:"TL01",area:"27,30",points:[{lat:0,lng:0}],geometricArea:27,source:"Excel linha 2 + antigo.kml",farm:"A",project:"P",areaSuggested:false};
  const other={...old,key:2,plot:"TL02"};
  const rows=[old,other];
  const result=applyRowKml(rows,1,polygon,{replace:true});
  expect(result[0]).toMatchObject({key:1,plot:"TL01",area:"27,30",points,geometricArea:15.2,geometricCenter:polygon.center,source:"Excel linha 2 + mapa.kml • 1",areaSuggested:false,farm:"A",project:"P",directGeometry:true});
  expect(result[1]).toBe(other);
  expect(rows[0]).toBe(old);
  expect(applyRowKml(rows,1,polygon)[0]).toBe(old);
});

test("refreshes an area suggested by the previous KML without renaming the plot",()=>{
  const old={key:1,plot:"Nome original",area:"27",areaSuggested:true,points,source:"antigo.kml • 1"};
  const newPolygon={...polygon,area:31.5};
  expect(applyRowKml([old],1,newPolygon,{replace:true})[0]).toMatchObject({plot:"Nome original",area:"31.5",areaSuggested:true,geometricArea:31.5,source:"mapa.kml • 1"});
});
