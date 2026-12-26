import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Wizard from "./Wizard";
import { farmSetupApi } from "./api";

jest.mock("./api",()=>({farmSetupApi:{preview:jest.fn(),confirm:jest.fn(),kml:jest.fn()}}));

test("manual setup requires preview and explicit confirmation before save",async()=>{
  const data={farms:{f:{name:"Fazenda Teste",code:1,id:null}},projects:{p:{name:"Projeto Teste",code:2,id:null,farm_key:"f"}},stats:{farms_created:1,projects_created:1,plots_created:1,geometry_added:0,preserved:0,without_geometry:1,plantings_synced:0},rows:[],warnings:[],token:"signed-preview"};
  farmSetupApi.preview.mockResolvedValue(data);
  farmSetupApi.confirm.mockResolvedValue({stats:data.stats});
  const onSaved=jest.fn();
  render(<Wizard farms={[]} initial={{farm:"Fazenda Teste",project:"Projeto Teste"}} onClose={jest.fn()} onSaved={onSaved}/>);
  fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
  fireEvent.click(screen.getByRole("button",{name:"Revisar dados"}));
  fireEvent.change(screen.getByLabelText("Talhão"),{target:{value:"F01"}});
  fireEvent.change(screen.getByLabelText("Área oficial"),{target:{value:"22.50"}});
  fireEvent.click(screen.getByRole("button",{name:"Validar cadastro"}));
  await screen.findByText("Prévia validada. Nenhum registro foi gravado até agora.");
  expect(farmSetupApi.preview).toHaveBeenCalledWith({rows:[{farm:"Fazenda Teste",farm_code:"",project:"Projeto Teste",project_code:"",plot:"F01",area:"22.50"}]});
  const confirm=screen.getByRole("button",{name:"Confirmar cadastro"});
  expect(confirm).toBeDisabled();
  expect(farmSetupApi.confirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox",{name:/Revisei os nomes/}));
  fireEvent.click(confirm);
  await waitFor(()=>expect(onSaved).toHaveBeenCalledTimes(1));
  expect(farmSetupApi.confirm).toHaveBeenCalledWith(expect.any(Object),"signed-preview");
});
