import { selectableBaseIds } from "./geometry";

test("permite selecionar talhões sem polígono e exclui ocupados ou inválidos", () => {
  const base = [
    {id:1, area_total:80, map_geo_points:null},
    {id:2, area_total:155, map_geo_points:[]},
    {id:3, area_total:90, map_geo_points:[{lat:1,lng:1},{lat:1,lng:2},{lat:2,lng:2}]},
    {id:4, area_total:50, map_geo_points:null},
    {id:5, area_total:94, map_geo_points:[{lat:1,lng:1}]},
    {id:6, area_total:0, map_geo_points:null},
    {id:7, area_total:86, map_geo_points:null, talhao_origem_id:1},
  ];
  expect(selectableBaseIds(base, new Set([4]))).toEqual([1,2,3]);
});
