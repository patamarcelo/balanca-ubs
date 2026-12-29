import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PolygonKmlImport from "./PolygonKmlImport";

const points=[{latitude:"0",longitude:"0"},{latitude:"0",longitude:".01"},{latitude:".01",longitude:".01"}];
const a={name:"A01",index:1,area:11.23,points};
const b={name:"C01",index:2,area:15.45,points};
const file=new File(["<kml/>"],"eldorado.kml");
const change=container=>fireEvent.change(container.querySelector('input[type="file"]'),{target:{files:[file]}});

test("lists multiple polygons and only selects after explicit confirmation",async()=>{
  const upload=jest.fn().mockResolvedValue({polygons:[a,b]});
  const onApply=jest.fn();
  const {container}=render(<PolygonKmlImport upload={upload} onApply={onApply} plotName="C01" errorMessage={e=>e.message}/>);
  change(container);
  await screen.findByText("Selecionar polígono do KML");
  expect(upload).toHaveBeenCalledWith(file);
  const use=screen.getByRole("button",{name:"Usar polígono"});
  expect(use.disabled).toBe(true);
  fireEvent.click(screen.getByRole("radio",{name:/C01/}));
  expect(onApply).not.toHaveBeenCalled();
  fireEvent.click(use);
  expect(onApply).toHaveBeenCalledWith(expect.objectContaining(b));
});
test("cancelling a one-polygon selection leaves the existing draft untouched",async()=>{
  const onApply=jest.fn();
  const {container}=render(<PolygonKmlImport upload={()=>Promise.resolve({polygons:[a]})} onApply={onApply} errorMessage={e=>e.message}/>);
  change(container);
  await screen.findByText("Selecionar polígono do KML");
  fireEvent.click(screen.getByRole("button",{name:"Cancelar"}));
  await waitFor(()=>expect(screen.queryByText("Selecionar polígono do KML")).toBeNull());
  expect(onApply).not.toHaveBeenCalled();
});
test("invalid file or geometry never changes the draft",async()=>{
  const onApply=jest.fn(),upload=jest.fn().mockResolvedValue({polygons:[],errors:["Sem polígonos"]});
  const {container}=render(<PolygonKmlImport upload={upload} onApply={onApply} errorMessage={e=>e.message}/>);
  fireEvent.change(container.querySelector('input[type="file"]'),{target:{files:[new File(["a"],"map.txt")]}});
  expect(screen.getByRole("alert").textContent).toMatch(/KML/);
  expect(upload).not.toHaveBeenCalled();
  change(container);
  await screen.findByText("Sem polígonos");
  expect(onApply).not.toHaveBeenCalled();
});

test("lists polygons in ascending natural name order without changing their identities",async()=>{
  const c={...a,name:"A10",index:7,area:17.8};
  const d={...b,name:"A2",index:3,area:9.2};
  const unnamed={...a,name:"",index:12,area:3.2};
  const upload=jest.fn().mockResolvedValue({polygons:[c,unnamed,b,d,a]});
  const onApply=jest.fn();
  const {container}=render(<PolygonKmlImport upload={upload} onApply={onApply} plotName="A2" errorMessage={e=>e.message}/>);
  change(container);
  await screen.findByText("Selecionar polígono do KML");
  const radios=screen.getAllByRole("radio");
  expect(radios.map(radio=>radio.value)).toEqual(["4","3","0","2","1"]);
  fireEvent.click(radios[1]);
  fireEvent.click(screen.getByRole("button",{name:"Usar polígono"}));
  expect(onApply).toHaveBeenCalledWith(expect.objectContaining(d));
});

test("filters instantly by case-insensitive name, clears search and prevents applying a hidden selection",async()=>{
  const d07={...a,name:"D07",index:7,area:12.3};
  const d08={...b,name:"D08",index:8,area:15.4};
  const upload=jest.fn().mockResolvedValue({polygons:[d08,a,d07,b]});
  const onApply=jest.fn();
  const {container}=render(<PolygonKmlImport upload={upload} onApply={onApply} plotName="A01" errorMessage={e=>e.message}/>);
  change(container);
  const search=await screen.findByRole("textbox",{name:"Buscar polígono"});
  fireEvent.change(search,{target:{value:"d07"}});
  expect(screen.getAllByRole("radio")).toHaveLength(1);
  fireEvent.click(screen.getByRole("radio",{name:/D07/}));
  const use=screen.getByRole("button",{name:"Usar polígono"});
  expect(use.disabled).toBe(false);
  fireEvent.change(search,{target:{value:"ZZZ"}});
  expect(screen.getByText("Nenhum polígono encontrado.")).toBeTruthy();
  expect(use.disabled).toBe(true);
  fireEvent.click(screen.getByRole("button",{name:"Limpar busca"}));
  expect(screen.getAllByRole("radio")).toHaveLength(4);
  fireEvent.click(use);
  expect(onApply).toHaveBeenCalledWith(expect.objectContaining(d07));
});
