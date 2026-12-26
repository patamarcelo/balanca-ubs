import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Wizard from "./Wizard";
import { farmSetupApi } from "./api";

jest.mock("./api",()=>({farmSetupApi:{preview:jest.fn(),confirm:jest.fn(),kml:jest.fn()}}));

beforeEach(()=>jest.clearAllMocks());

test("manual setup requires preview and explicit confirmation before save",async()=>{
  const data={farms:{f:{name:"Fazenda Teste",code:1,id:null}},projects:{p:{name:"Projeto Teste",code:2,id:null,farm_key:"f"}},stats:{farms_created:1,projects_created:1,plots_created:1,geometry_added:0,preserved:0,without_geometry:1,plantings_synced:0},rows:[],warnings:[],token:"signed-preview"};
  farmSetupApi.preview.mockResolvedValue(data);
  farmSetupApi.confirm.mockResolvedValue({stats:data.stats});
  const onSaved=jest.fn();
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto Teste"}} onClose={jest.fn()} onSaved={onSaved}/>);
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  fireEvent.click(screen.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.change(screen.getByLabelText("Talhão"),{target:{value:"F01"}});
  fireEvent.change(screen.getByLabelText("Área oficial"),{target:{value:"22.50"}});
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText("Prévia validada. Nenhum registro foi gravado até agora.");
  expect(farmSetupApi.preview).toHaveBeenCalledWith({rows:[{farm:"Fazenda Teste",farm_code:"",project:"Projeto Teste",project_code:"",plot:"F01",area:"22.50"},{farm:"Fazenda Teste",farm_code:"",project:"Projeto Teste",project_code:"",plot:"",area:""}]});
  const confirm=screen.getByRole("button",{name:"Confirmar cadastro"});
  expect(confirm).toBeDisabled();
  expect(farmSetupApi.confirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox",{name:/Revisei os nomes/}));
  fireEvent.click(confirm);
  await waitFor(()=>expect(onSaved).toHaveBeenCalledTimes(1));
  expect(farmSetupApi.confirm).toHaveBeenCalledWith(expect.any(Object),"signed-preview");
});

test("one farm can register two projects while only one receives plots", async()=>{
  const data={farms:{f:{name:"Fazenda Teste",code:1,id:null}},projects:{a:{name:"Projeto A",code:2,id:null,farm_key:"f"},b:{name:"Projeto B",code:3,id:null,farm_key:"f"}},stats:{farms_created:1,projects_created:2,plots_created:1,geometry_added:0,preserved:0,without_geometry:1,plantings_synced:0},rows:[{row:1,project_key:"a",project:"Projeto A",plot:"F01",area:"12.00",action:"create",warnings:[]}],warnings:[],token:"signed"};
  farmSetupApi.preview.mockResolvedValue(data);
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Adicionar projeto"}));
  fireEvent.change(screen.getAllByLabelText("Nome do projeto")[1],{target:{value:"Projeto B"}});
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  expect(screen.getAllByText("Sem talhões neste lote")).toHaveLength(2);
  fireEvent.mouseDown(screen.getByLabelText("Destino dos talhões"));
  fireEvent.click(screen.getByRole("option",{name:"Projeto A"}));
  fireEvent.click(screen.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.change(screen.getByLabelText("Talhão"),{target:{value:"F01"}});
  fireEvent.change(screen.getByLabelText("Área oficial"),{target:{value:"12.00"}});
  expect(screen.getAllByText("Sem talhões neste lote")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button",{name:"Voltar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  expect(screen.getByLabelText("Talhão")).toHaveValue("F01");
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText("Prévia validada. Nenhum registro foi gravado até agora.");
  expect(farmSetupApi.preview).toHaveBeenCalledWith({rows:[
    {farm:"Fazenda Teste",farm_code:"",project:"Projeto A",project_code:"",plot:"F01",area:"12.00"},
    {farm:"Fazenda Teste",farm_code:"",project:"Projeto A",project_code:"",plot:"",area:""},
    {farm:"Fazenda Teste",farm_code:"",project:"Projeto B",project_code:"",plot:"",area:""}]});
  expect(screen.getByText("0 talhões neste lote")).toBeInTheDocument();
  expect(farmSetupApi.confirm).not.toHaveBeenCalled();
});

test("separate KML uploads can use the same plot name in different projects",async()=>{
  const polygon={name:"F01",area:12.5,points:[{lat:0,lng:0},{lat:1,lng:1},{lat:0,lng:1}],source:"mapa-a.kml",index:1};
  farmSetupApi.kml.mockResolvedValueOnce({polygons:[polygon],errors:[]})
    .mockResolvedValueOnce({polygons:[{...polygon,source:"mapa-b.kml"}],errors:[]});
  const preview={farms:{},projects:{},stats:{},rows:[],warnings:[],token:"signed"};
  farmSetupApi.preview.mockResolvedValue(preview);
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Adicionar projeto"}));
  fireEvent.change(screen.getAllByLabelText("Nome do projeto")[1],{target:{value:"Projeto B"}});
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  const choose=project=>{
    fireEvent.mouseDown(screen.getByRole("combobox",{name:/Destino deste envio KML/}));
    fireEvent.click(screen.getByRole("option",{name:project}));
  };
  choose("Projeto A");
  const input=screen.getByLabelText("Selecionar arquivos KML");
  fireEvent.change(input,{target:{files:[new File(["a"],"mapa-a.kml")]}});
  await screen.findByText("mapa-a.kml");
  choose("Projeto B");
  fireEvent.change(input,{target:{files:[new File(["b"],"mapa-b.kml")]}});
  await screen.findByText("mapa-b.kml");
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  expect(screen.getAllByLabelText("Talhão").map(el=>el.value)).toEqual(["F01","F01"]);
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText("Prévia validada. Nenhum registro foi gravado até agora.");
  const rows=farmSetupApi.preview.mock.calls[0][0].rows;
  expect(rows.filter(r=>r.plot).map(r=>[r.project,r.plot,r.points.length])).toEqual([["Projeto A","F01",3],["Projeto B","F01",3]]);
});

test("bulk attribution preserves individual row identities",()=>{
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Adicionar projeto"}));
  fireEvent.change(screen.getAllByLabelText("Nome do projeto")[1],{target:{value:"Projeto B"}});
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  fireEvent.click(screen.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.click(screen.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.change(screen.getAllByLabelText("Talhão")[0],{target:{value:"F01"}});
  fireEvent.change(screen.getAllByLabelText("Talhão")[1],{target:{value:"F02"}});
  fireEvent.mouseDown(screen.getByLabelText("Destino dos talhões"));
  fireEvent.click(screen.getByRole("option",{name:"Projeto B"}));
  fireEvent.click(screen.getByRole("checkbox",{name:"Selecionar linhas da página"}));
  fireEvent.click(screen.getByRole("button",{name:"Atribuir 2 selecionados"}));
  expect(screen.getAllByLabelText("Projeto").map(el=>el.value)).toEqual(["Projeto B","Projeto B"]);
  fireEvent.change(screen.getAllByLabelText("Talhão")[0],{target:{value:"F03"}});
  expect(screen.getAllByLabelText("Talhão").map(el=>el.value)).toEqual(["F03","F02"]);
});
