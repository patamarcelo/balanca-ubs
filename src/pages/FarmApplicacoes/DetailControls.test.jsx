import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NewProgressButton, TableProgress, DetailCollapse, DetailExpandButton } from "./DetailControls";
import ProgressTimeline from "./ProgressTimeline";
import InputCategory from "./InputCategory";
import { useState } from "react";

test("both new progression actions use the shared contained primary button", () => {
  const open=jest.fn();
  render(<><NewProgressButton onClick={open}/><NewProgressButton onClick={open}/></>);
  const buttons=screen.getAllByRole("button",{name:"Nova progressão"});
  for(const button of buttons) {
    expect(button).toHaveClass("MuiButton-containedPrimary");
    fireEvent.click(button);
  }
  expect(open).toHaveBeenCalledTimes(2);
});

test("progress keeps the true percentage accessible even when the bar is capped", () => {
  render(<TableProgress pct={126} color="#b45309"/>);
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow","100");
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext","126%");
  expect(screen.getByText("126%")).toBeInTheDocument();
});

test("compact category preserves the label", () => {
  render(<InputCategory name="Óleo Mineral" compact/>);
  expect(screen.getByText("Óleo Mineral")).toBeInTheDocument();
});

test("common toggle opens and closes animated content with accessible state", async () => {
  function Example(){
    const [expanded,setExpanded]=useState(false);
    return <><DetailExpandButton expanded={expanded} onClick={()=>setExpanded(v=>!v)} expandLabel="Exibir extrato" collapseLabel="Recolher extrato" controls="extract"/><DetailCollapse open={expanded} id="extract"><button>Excluir registro</button></DetailCollapse></>;
  }
  render(<Example/>);
  const toggle=screen.getByRole("button",{name:"Exibir extrato"});
  expect(toggle).toHaveAttribute("aria-expanded","false");
  expect(toggle.querySelector('[data-testid="ExpandMoreIcon"]')).toBeInTheDocument();
  expect(screen.queryByRole("button",{name:"Excluir registro"})).not.toBeInTheDocument();
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded","true");
  expect(toggle.querySelector('[data-testid="ExpandLessIcon"]')).toBeInTheDocument();
  expect(screen.getByRole("button",{name:"Excluir registro"})).toBeInTheDocument();
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded","false");
  await waitFor(()=>expect(screen.queryByRole("button",{name:"Excluir registro"})).not.toBeInTheDocument());
});

test("history previews three records, expands all days and preserves full subtotals and deletion", async () => {
  const progresses = [
    {id:1,date:"2026-12-24",area:10,source:"farmapplicacoes"},
    {id:2,date:"2026-12-26",area:20,source:"farmapplicacoes"},
    {id:3,date:"2026-12-26",area:30,source:"farmapplicacoes"},
    {id:4,date:"2026-12-26",area:40,source:"farmapplicacoes"},
    {id:5,date:"2026-12-26",area:50,source:"farmapplicacoes"}
  ];
  const onDelete=jest.fn();
  render(<ProgressTimeline app={{code:"AP1",plantations:[]}} progresses={progresses} canDelete onDelete={onDelete}/>);
  expect(screen.getAllByRole("button",{name:"Excluir esta progressão"})).toHaveLength(3);
  expect(screen.getByText("Subtotal: 140,00 ha")).toBeInTheDocument();
  expect(screen.getByText("150,00 ha no histórico da AP1")).toBeInTheDocument();
  const toggle=screen.getByRole("button",{name:"Exibir todas as 5 progressões"});
  const preview=screen.getAllByRole("button",{name:"Excluir esta progressão"});
  expect(preview[2].compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText("Total aplicado nas progressões").compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(toggle);
  const allEntries=screen.getAllByRole("button",{name:"Excluir esta progressão"});
  expect(allEntries[4].compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole("button",{name:"Recolher histórico"})).toBe(toggle);
  expect(screen.getByText("Total aplicado nas progressões").compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getAllByRole("button",{name:"Excluir esta progressão"})).toHaveLength(5);
  expect(screen.getByText("24/12/2026")).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole("button",{name:"Excluir esta progressão"})[4]);
  expect(onDelete).toHaveBeenCalledWith(1);
  fireEvent.click(screen.getByRole("button",{name:"Recolher histórico"}));
  await waitFor(()=>expect(screen.getAllByRole("button",{name:"Excluir esta progressão"})).toHaveLength(3));
  expect(screen.getByText("Subtotal: 140,00 ha")).toBeInTheDocument();
  expect(screen.getByRole("button",{name:"Exibir todas as 5 progressões"})).toBe(toggle);
  expect(screen.getAllByRole("button",{name:"Excluir esta progressão"})[2].compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
