import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MovementHistory } from "./MovementDialog";
import { cachedFarmRequest } from "../../store/farmApplicacoes/cache";

jest.mock("../../services/farmApplicacoesApi",()=>({ farmRequest: jest.fn() }));
jest.mock("../../store/farmApplicacoes/cache",()=>({ cachedFarmRequest: jest.fn() }));

test("movement extract remains collapsed until requested, loads warehouses and can close again", async () => {
  cachedFarmRequest.mockResolvedValue({warehouses:[{id:9,name:"Estoque A"}]});
  const app={id:1,status:"active",plantations:[{applied_area:10}],inputs:[{id:2,input:{id:3,name:"Glifosato",input_type_name:"Herbicida"},sought_quantity:20,sought_quantity_unit:"L",sought_dosage_value:2,sought_dosage_unit:"L/ha"}],input_movimentations:[{id:4,input_id:3,storage_id:9,datetime:"2026-12-27T12:00:00Z",kind:"removed",value:10,unit:"L",created_by_name:"GILBERTO SILVA"}]};
  render(<MovementHistory app={app} project={5} canMove onSaved={jest.fn()}/>);
  expect(screen.queryByText("Registro: 09:00:00")).not.toBeInTheDocument();
  expect(cachedFarmRequest).not.toHaveBeenCalled();
  const toggle=screen.getByRole("button",{name:"Exibir extrato (1)"});
  const footer=screen.getByText("A retirada líquida pode incluir sobras ainda em campo.");
  expect(footer.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(toggle);
  expect(await screen.findByText("Estoque A")).toBeInTheDocument();
  expect(screen.getByText("27/12/2026")).toBeInTheDocument();
  expect(screen.getByText("Registro: 09:00:00")).toBeInTheDocument();
  expect(screen.getByText("Gilberto Silva")).toBeInTheDocument();
  expect(cachedFarmRequest).toHaveBeenCalledWith("projects/5/warehouses/",{force:false});
  const lastMovement=screen.getByRole("button",{name:"Excluir movimentação"});
  expect(lastMovement).toBeInTheDocument();
  expect(lastMovement.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(footer.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole("button",{name:"Recolher extrato"})).toBe(toggle);
  fireEvent.click(screen.getByRole("button",{name:"Recolher extrato"}));
  await waitFor(()=>expect(screen.queryByText("Registro: 09:00:00")).not.toBeInTheDocument());
  expect(screen.getByRole("button",{name:"Exibir extrato (1)"})).toBe(toggle);
  expect(toggle).toHaveAttribute("aria-expanded","false");
  expect(footer.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
