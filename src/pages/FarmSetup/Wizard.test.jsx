import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import Wizard from "./Wizard";
import { farmSetupApi } from "./api";
import { getAllUsers, addUserProjects } from "../../services/usersApi";

jest.mock("./api",()=>({farmSetupApi:{preview:jest.fn(),confirm:jest.fn(),kml:jest.fn()}}));
jest.mock("../../services/usersApi",()=>({getAllUsers:jest.fn(),addUserProjects:jest.fn()}));

beforeEach(()=>jest.clearAllMocks());

test("manual setup requires preview and explicit confirmation before save",async()=>{
  const data={farms:{f:{name:"Fazenda Teste",code:1,id:null}},projects:{p:{name:"Projeto Teste",code:2,id:null,farm_key:"f"}},stats:{farms_created:1,projects_created:1,plots_created:1,geometry_added:0,preserved:0,without_geometry:1,plantings_synced:0},rows:[],warnings:[],token:"signed-preview"};
  farmSetupApi.preview.mockResolvedValue(data);
  farmSetupApi.confirm.mockResolvedValue({stats:data.stats});
  const onSaved=jest.fn();
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto Teste"}} onClose={jest.fn()} onSaved={onSaved}/>);
  expect(screen.getByRole("button",{name:"Cancelar"})).toHaveClass("MuiButton-outlinedError");
  expect(screen.getByRole("button",{name:"Continuar"})).toHaveClass("MuiButton-outlinedSuccess");
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  expect(screen.getByRole("button",{name:"Voltar"})).toHaveClass("MuiButton-outlinedWarning");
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
  fireEvent.click(within(screen.getByRole("region",{name:"Projeto A"})).getByRole("button",{name:"Adicionar talhão"}));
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

test("project sections add and move plots without changing names or areas",()=>{
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Adicionar projeto"}));
  fireEvent.change(screen.getAllByLabelText("Nome do projeto")[1],{target:{value:"Projeto B"}});
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  const a=within(screen.getByRole("region",{name:"Projeto A"}));
  const b=within(screen.getByRole("region",{name:"Projeto B"}));
  fireEvent.click(a.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.click(a.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.change(a.getAllByLabelText("Talhão")[0],{target:{value:"F01"}});
  fireEvent.change(a.getAllByLabelText("Talhão")[1],{target:{value:"F02"}});
  fireEvent.change(a.getAllByLabelText("Área oficial")[0],{target:{value:"23,45"}});
  fireEvent.click(b.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.change(b.getByLabelText("Talhão"),{target:{value:"B01"}});
  expect(a.getByRole("table")).toBeInTheDocument();
  expect(b.getByRole("table")).toBeInTheDocument();
  expect(screen.queryByRole("columnheader",{name:"Fazenda"})).not.toBeInTheDocument();
  expect(screen.queryByRole("columnheader",{name:"Projeto"})).not.toBeInTheDocument();
  fireEvent.click(a.getByRole("checkbox",{name:"Selecionar linhas da página"}));
  fireEvent.click(a.getByRole("button",{name:"Mover 2 selecionados"}));
  fireEvent.change(screen.getByLabelText("Projeto de destino"),{target:{value:"Projeto B"}});
  fireEvent.click(screen.getByRole("button",{name:"Mover talhões"}));
  expect(a.getByText("Sem talhões neste lote")).toBeInTheDocument();
  expect(b.getAllByLabelText("Talhão").map(el=>el.value)).toEqual(["F01","F02","B01"]);
  expect(b.getAllByLabelText("Área oficial")[0]).toHaveValue("23,45");
  fireEvent.change(b.getAllByLabelText("Talhão")[0],{target:{value:"F03"}});
  expect(b.getAllByLabelText("Talhão").map(el=>el.value)).toEqual(["F03","F02","B01"]);
});

test("unassigned polygons remain visible and can be attributed in bulk",async()=>{
  const p={name:"T01",area:7.5,points:[{lat:0,lng:0},{lat:1,lng:1},{lat:0,lng:1}],source:"mapa.kml",index:1};
  farmSetupApi.kml.mockResolvedValueOnce({polygons:[p],errors:[]});
  farmSetupApi.preview.mockResolvedValue({farms:{},projects:{},stats:{},rows:[],warnings:[],token:"signed"});
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Adicionar projeto"}));
  fireEvent.change(screen.getAllByLabelText("Nome do projeto")[1],{target:{value:"Projeto B"}});
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.change(screen.getByLabelText("Selecionar arquivos KML"),{target:{files:[new File(["kml"],"mapa.kml")]}});
  await screen.findByText("mapa.kml");
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  const pending=within(screen.getByRole("region",{name:"Talhões sem destino"}));
  expect(pending.getByLabelText("Talhão")).toHaveValue("T01");
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  expect(await screen.findByText("Atribua as linhas sem destino a uma fazenda e um projeto antes de validar.")).toBeInTheDocument();
  expect(farmSetupApi.preview).not.toHaveBeenCalled();
  fireEvent.click(pending.getByRole("button",{name:"Atribuir todos"}));
  fireEvent.change(screen.getByLabelText("Projeto de destino"),{target:{value:"Projeto B"}});
  fireEvent.click(screen.getByRole("button",{name:"Mover talhões"}));
  expect(screen.queryByRole("region",{name:"Talhões sem destino"})).not.toBeInTheDocument();
  expect(within(screen.getByRole("region",{name:"Projeto B"})).getByLabelText("Talhão")).toHaveValue("T01");
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText("Prévia validada. Nenhum registro foi gravado até agora.");
  expect(farmSetupApi.preview.mock.calls[0][0].rows[0]).toMatchObject({farm:"Fazenda Teste",project:"Projeto B",plot:"T01",area:"7.5",points:p.points});
});

test("creates another project in review even without plots",async()=>{
  farmSetupApi.preview.mockResolvedValue({farms:{},projects:{},stats:{},rows:[],warnings:[],token:"signed"});
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  fireEvent.click(within(screen.getByRole("region",{name:"Fazenda Teste"})).getByRole("button",{name:"Adicionar projeto"}));
  fireEvent.change(screen.getByLabelText("Projeto de destino"),{target:{value:"Projeto C"}});
  fireEvent.click(within(screen.getByRole("dialog",{name:"Adicionar projeto à revisão"})).getByRole("button",{name:"Adicionar projeto"}));
  expect(within(screen.getByRole("region",{name:"Projeto C"})).getByText("Sem talhões neste lote")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText("Prévia validada. Nenhum registro foi gravado até agora.");
  expect(farmSetupApi.preview.mock.calls[0][0].rows.map(({project,plot})=>[project,plot])).toEqual([["Projeto C",""],["Projeto A",""]]);
});

test("batch sequencing is inline, previews in table order, protects collisions and preserves the other project",()=>{
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Adicionar projeto"}));
  fireEvent.change(screen.getAllByLabelText("Nome do projeto")[1],{target:{value:"Projeto B"}});
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  const a=within(screen.getByRole("region",{name:"Projeto A"}));
  const b=within(screen.getByRole("region",{name:"Projeto B"}));
  for(let i=0;i<3;i++)fireEvent.click(a.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.click(b.getByRole("button",{name:"Adicionar talhão"}));
  ["Área 1","Área 2","TL01"].forEach((value,index)=>fireEvent.change(a.getAllByLabelText("Talhão")[index],{target:{value}}));
  fireEvent.change(b.getByLabelText("Talhão"),{target:{value:"TL05"}});
  fireEvent.change(a.getAllByLabelText("Área oficial")[0],{target:{value:"32,10"}});
  // Reverse checking order: numbering follows table order, not clicking order.
  fireEvent.click(a.getAllByRole("checkbox",{name:"Selecionar linha",exact:true})[1]);
  fireEvent.click(a.getAllByRole("checkbox",{name:"Selecionar linha",exact:true})[0]);
  fireEvent.change(a.getByLabelText("Prefixo"),{target:{value:"tl"}});
  expect(a.getByRole("button",{name:"Aplicar sequência"})).toBeDisabled();
  expect(a.getByText(/TL01 já está em outro talhão/)).toBeInTheDocument();
  fireEvent.change(a.getByLabelText("Número inicial"),{target:{value:"5"}});
  expect(a.getByText("TL05 – TL06")).toBeInTheDocument();
  expect(a.getByText("Novo: TL05")).toBeInTheDocument();
  fireEvent.click(a.getByRole("button",{name:"Aplicar sequência"}));
  expect(a.getAllByLabelText("Talhão").map(el=>el.value)).toEqual(["TL05","TL06","TL01"]);
  expect(a.getAllByLabelText("Área oficial")[0]).toHaveValue("32,10");
  expect(b.getByLabelText("Talhão")).toHaveValue("TL05");
  expect(a.queryByText("Padronizar nomes em lote")).not.toBeInTheDocument();
});

test("row KML import preserves an existing name and official area and attaches only to the chosen row", async()=>{
  const polygon={name:"Área original",area:14.50,points:[{lat:0,lng:0},{lat:1,lng:1},{lat:0,lng:1}],source:"talhao.kml",index:1};
  let uploadResolve;
  farmSetupApi.kml.mockImplementationOnce(()=>new Promise(resolve=>{uploadResolve=resolve;}));
  farmSetupApi.preview.mockResolvedValue({farms:{},projects:{},stats:{},rows:[],warnings:[],token:"signed"});
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  const project=within(screen.getByRole("region",{name:"Projeto A"}));
  fireEvent.click(project.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.click(project.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.change(project.getAllByLabelText("Talhão")[0],{target:{value:"TL01"}});
  fireEvent.change(project.getAllByLabelText("Talhão")[1],{target:{value:"TL02"}});
  fireEvent.change(project.getAllByLabelText("Área oficial")[0],{target:{value:"23,40"}});
  fireEvent.change(project.getAllByLabelText("Área oficial")[1],{target:{value:"12"}});
  const file=new File(["kml"],"talhao.kml");
  fireEvent.change(project.getAllByLabelText("Importar KML do talhão")[0],{target:{files:[file]}});
  expect(farmSetupApi.kml).toHaveBeenCalledWith([file]);
  expect(screen.getByRole("button",{name:"Validar cadastro"})).toBeDisabled();
  uploadResolve({polygons:[polygon],errors:[]});
  await project.findByText("Manual + talhao.kml • 1");
  expect(project.getAllByLabelText("Talhão").map(el=>el.value)).toEqual(["TL01","TL02"]);
  expect(project.getAllByLabelText("Área oficial")[0]).toHaveValue("23,40");
  expect(project.getAllByLabelText("Importar KML do talhão")).toHaveLength(1);
  expect(project.queryByLabelText("Associar geometria")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText("Prévia validada. Nenhum registro foi gravado até agora.");
  expect(farmSetupApi.preview.mock.calls[0][0].rows.filter(r=>r.plot)).toEqual([
    {farm:"Fazenda Teste",farm_code:"",project:"Projeto A",project_code:"",plot:"TL01",area:"23,40",points:polygon.points},
    {farm:"Fazenda Teste",farm_code:"",project:"Projeto A",project_code:"",plot:"TL02",area:"12"},
  ]);
});

test("row KML with multiple polygons requires an explicit choice and suggests missing name and area",async()=>{
  const points=[{lat:0,lng:0},{lat:1,lng:1},{lat:0,lng:1}];
  const other=[{lat:2,lng:0},{lat:3,lng:1},{lat:2,lng:1}];
  const polygons=[{name:"A01",area:10,points,source:"consolidado.kml",index:1},{name:"A02",area:18.75,points:other,source:"consolidado.kml",index:2}];
  farmSetupApi.kml.mockResolvedValueOnce({polygons,errors:[]});
  farmSetupApi.preview.mockResolvedValue({farms:{},projects:{},stats:{},rows:[],warnings:[],token:"signed"});
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  const project=within(screen.getByRole("region",{name:"Projeto A"}));
  fireEvent.click(project.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.change(project.getByLabelText("Importar KML do talhão"),{target:{files:[new File(["kml"],"consolidado.kml")]}});
  const dialog=within(await screen.findByRole("dialog",{name:"Selecionar polígono do KML"}));
  expect(dialog.getByRole("button",{name:"Usar polígono"})).toBeDisabled();
  fireEvent.click(dialog.getByRole("radio",{name:/A02/}));
  fireEvent.click(dialog.getByRole("button",{name:"Usar polígono"}));
  await project.findByText("Manual + consolidado.kml • 2");
  expect(project.getByLabelText("Talhão")).toHaveValue("A02");
  expect(project.getByLabelText("Área oficial")).toHaveValue("18.75");
  expect(project.getByText("Área sugerida pelo KML")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText("Prévia validada. Nenhum registro foi gravado até agora.");
  expect(farmSetupApi.preview.mock.calls[0][0].rows.filter(r=>r.plot)).toEqual([
    {farm:"Fazenda Teste",farm_code:"",project:"Projeto A",project_code:"",plot:"A02",area:"18.75",points:other},
  ]);
});

test("invalid row KML shows the error next to the input and can be retried without changing draft", async()=>{
  const polygon={name:"KML",area:11,points:[{lat:0,lng:0},{lat:1,lng:1},{lat:0,lng:1}],source:"mapa.kml",index:1};
  farmSetupApi.kml.mockResolvedValueOnce({polygons:[],errors:["mapa.kml: arquivo inválido."]}).mockResolvedValueOnce({polygons:[polygon],errors:[]});
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  const project=within(screen.getByRole("region",{name:"Projeto A"}));
  fireEvent.click(project.getByRole("button",{name:"Adicionar talhão"}));
  fireEvent.change(project.getByLabelText("Talhão"),{target:{value:"TL01"}});
  const input=project.getByLabelText("Importar KML do talhão");
  fireEvent.change(input,{target:{files:[new File(["bad"],"mapa.kml")]}});
  expect(await project.findByText("mapa.kml: arquivo inválido.")).toBeInTheDocument();
  expect(project.getByLabelText("Talhão")).toHaveValue("TL01");
  expect(project.getByLabelText("Área oficial")).toHaveValue("");
  expect(input).toBeEnabled();
  fireEvent.change(input,{target:{files:[new File(["good"],"mapa.kml")]}});
  await project.findByText("Manual + mapa.kml • 1");
  expect(project.queryByText("mapa.kml: arquivo inválido.")).not.toBeInTheDocument();
  expect(project.getByLabelText("Talhão")).toHaveValue("TL01");
  expect(project.getByLabelText("Área oficial")).toHaveValue("11");
});

test("sets new project integrations and grants multiple users only after confirmation; retries failed access without duplicate creation", async()=>{
  const preview={farms:{f:{name:"Fazenda Teste",code:1,id:null}},projects:{p:{name:"Projeto Teste",code:2,id:null,farm_key:"f"}},stats:{farms_created:1,projects_created:1,plots_created:0,geometry_added:0,preserved:0,without_geometry:0,plantings_synced:0},rows:[],warnings:[],token:"signed",supports_creation_options:true};
  farmSetupApi.preview.mockResolvedValue(preview);
  farmSetupApi.confirm.mockResolvedValue({stats:preview.stats,created_projects:{p:{id:123,name:"Projeto Teste"}}});
  getAllUsers.mockResolvedValue({success:true,data:[{uid:"u1",displayName:"Ana",email:"ana@example.invalid"},{uid:"u2",displayName:"Bruno",email:"bruno@example.invalid"},{uid:"disabled",displayName:"Desativado",disabled:true}]});
  addUserProjects.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("falhou")).mockResolvedValueOnce({});
  const onSaved=jest.fn();
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto Teste"}} onClose={jest.fn()} onSaved={onSaved}/>);
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText("Integrações e acesso de usuários");
  fireEvent.click(screen.getByRole("checkbox",{name:"FarmAplicações"}));
  fireEvent.click(screen.getByRole("checkbox",{name:"FarmBox"}));
  fireEvent.click(screen.getByRole("checkbox",{name:/Liberar os novos projetos/}));
  await waitFor(()=>expect(screen.getByRole("combobox",{name:"Usuários autorizados"})).not.toBeDisabled());
  const input=screen.getByRole("combobox",{name:"Usuários autorizados"});
  fireEvent.mouseDown(input);
  fireEvent.click(await screen.findByRole("option",{name:/Ana/}));
  fireEvent.click(await screen.findByRole("option",{name:/Bruno/}));
  expect(screen.queryByRole("option",{name:/Desativado/})).not.toBeInTheDocument();
  expect(addUserProjects).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox",{name:/Revisei os nomes/}));
  fireEvent.click(screen.getByRole("button",{name:"Confirmar cadastro"}));
  await screen.findByText(/1 usuário\(s\) ainda/);
  expect(farmSetupApi.confirm).toHaveBeenCalledWith(expect.any(Object),"signed",{p:{farm_applicacoes_enabled:true,farmbox_enabled:true}});
  expect(addUserProjects).toHaveBeenCalledWith("u1",[123]);
  expect(addUserProjects).toHaveBeenCalledWith("u2",[123]);
  fireEvent.click(screen.getByRole("button",{name:"Tentar liberar novamente"}));
  await waitFor(()=>expect(onSaved).toHaveBeenCalledTimes(1));
  expect(farmSetupApi.confirm).toHaveBeenCalledTimes(1);
  expect(addUserProjects).toHaveBeenLastCalledWith("u2",[123]);
}, 30000);

test("replaces imported KML on a draft row, preserving manual area and other plots",async()=>{
  const original={name:"TL01",area:14,points:[{lat:0,lng:0},{lat:1,lng:1},{lat:0,lng:1}],source:"original.kml",index:1};
  const other={...original,name:"TL02",area:12,index:2};
  const replacement={...original,name:"Novo contorno",area:19,points:[{lat:3,lng:3},{lat:4,lng:4},{lat:3,lng:4}],source:"novo.kml"};
  const another={...replacement,name:"Outro contorno",index:2,area:21};
  farmSetupApi.kml.mockResolvedValueOnce({polygons:[original,other],errors:[]})
    .mockResolvedValueOnce({polygons:[],errors:["KML inválido"]})
    .mockResolvedValueOnce({polygons:[replacement,another],errors:[]})
    .mockResolvedValueOnce({polygons:[replacement],errors:[]});
  farmSetupApi.preview.mockResolvedValue({farms:{},projects:{},stats:{},rows:[],warnings:[],token:"signed"});
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto A"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.change(screen.getByLabelText("Selecionar arquivos KML"),{target:{files:[new File(["old"],"original.kml")]}});
  await screen.findByText("original.kml");
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  const project=within(screen.getByRole("region",{name:"Projeto A"}));
  expect(project.getAllByLabelText("Substituir KML do talhão")).toHaveLength(2);
  fireEvent.change(project.getAllByLabelText("Área oficial")[0],{target:{value:"23,40"}});
  const upload=()=>fireEvent.change(project.getAllByLabelText("Substituir KML do talhão")[0],{target:{files:[new File(["kml"],"novo.kml")]}});
  upload();
  await project.findByText("KML inválido");
  expect(project.getByText("original.kml • 1")).toBeInTheDocument();
  upload();
  const picker=within(await screen.findByRole("dialog",{name:"Selecionar polígono do KML"}));
  fireEvent.click(picker.getByRole("radio",{name:/Outro contorno/}));
  fireEvent.click(picker.getByRole("button",{name:"Cancelar"}));
  expect(project.getByText("original.kml • 1")).toBeInTheDocument();
  upload();
  await project.findByText("novo.kml • 1");
  expect(project.queryByText("original.kml • 1")).not.toBeInTheDocument();
  expect(project.getByText("original.kml • 2")).toBeInTheDocument();
  expect(project.getAllByLabelText("Talhão").map(el=>el.value)).toEqual(["TL01","TL02"]);
  expect(project.getAllByLabelText("Área oficial")[0]).toHaveValue("23,40");
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText("Prévia validada. Nenhum registro foi gravado até agora.");
  expect(farmSetupApi.preview.mock.calls[0][0].rows.filter(r=>r.plot)).toEqual([
    {farm:"Fazenda Teste",farm_code:"",project:"Projeto A",project_code:"",plot:"TL01",area:"23,40",points:replacement.points},
    {farm:"Fazenda Teste",farm_code:"",project:"Projeto A",project_code:"",plot:"TL02",area:"12",points:other.points},
  ]);
  expect(farmSetupApi.confirm).not.toHaveBeenCalled();
},30000);

test("shows creation options above the final plots table and resets the review scroll", async()=>{
  const preview={farms:{f:{name:"Fazenda Nova",code:1,id:null}},projects:{p:{name:"Projeto Novo",code:2,id:null,farm_key:"f"}},stats:{farms_created:1,projects_created:1,plots_created:1,geometry_added:0,preserved:0,without_geometry:1,plantings_synced:0},rows:[{row:1,project_key:"p",project:"Projeto Novo",plot:"A01",area:15,action:"create",warnings:[]}],warnings:[],token:"signed",supports_creation_options:true};
  farmSetupApi.preview.mockResolvedValue(preview);
  render(<Wizard farms={[]} initial={{farm:"Fazenda Nova",project:"Projeto Novo"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  expect(screen.getByText(/Na confirmação, você poderá ativar FarmAplicações/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  const content=screen.getByRole("dialog").querySelector(".MuiDialogContent-root");
  content.scrollTop=950;
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  const settings=await screen.findByRole("region",{name:"Integrações e acesso de usuários"});
  expect(settings.compareDocumentPosition(screen.getByRole("table")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(content.scrollTop).toBe(0);
  expect(within(settings).getByRole("checkbox",{name:"FarmAplicações"})).not.toBeChecked();
  expect(within(settings).getByRole("checkbox",{name:"FarmBox"})).not.toBeChecked();
});

test("explains why creation options are unavailable for existing projects", async()=>{
  const preview={farms:{f:{name:"Fazenda Existente",code:1,id:10}},projects:{p:{name:"Projeto Existente",code:2,id:20,farm_key:"f"}},stats:{farms_created:0,projects_created:0,plots_created:1,geometry_added:0,preserved:0,without_geometry:1,plantings_synced:0},rows:[],warnings:[],token:"signed",supports_creation_options:true};
  farmSetupApi.preview.mockResolvedValue(preview);
  render(<Wizard farms={[{id:10,name:"Fazenda Existente",code:1,projects:[{id:20,name:"Projeto Existente",code:2}]}]} initial={{farm:"Fazenda Existente",farm_code:"1",project:"Projeto Existente",project_code:"2"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText(/Nenhum projeto novo será criado neste lote/);
  expect(screen.queryByRole("region",{name:"Integrações e acesso de usuários"})).not.toBeInTheDocument();
  expect(addUserProjects).not.toHaveBeenCalled();
});

test("warns explicitly when a server does not support creation options",async()=>{
  const preview={farms:{f:{name:"Fazenda Nova",code:1,id:null}},projects:{p:{name:"Projeto Novo",code:2,id:null,farm_key:"f"}},stats:{farms_created:1,projects_created:1,plots_created:0,geometry_added:0,preserved:0,without_geometry:0,plantings_synced:0},rows:[],warnings:[],token:"signed"};
  farmSetupApi.preview.mockResolvedValue(preview);
  render(<Wizard farms={[]} initial={{farm:"Fazenda Nova",project:"Projeto Novo"}} onClose={jest.fn()} onSaved={jest.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText(/Este servidor ainda não oferece configuração de integrações e acessos/);
  expect(screen.queryByRole("region",{name:"Integrações e acesso de usuários"})).not.toBeInTheDocument();
  expect(screen.getByRole("button",{name:"Confirmar cadastro"})).toBeDisabled();
});
