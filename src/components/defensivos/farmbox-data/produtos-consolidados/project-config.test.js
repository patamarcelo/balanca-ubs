import { getPreStDestination, resolveProject } from "./project-config";

const catalog = [
    { nome: "Projeto Ouro Branco", id_farmbox: 1, fazenda_id: 1, protheus_enabled: true, protheus_filial: "0206", protheus_armazem: "06" },
    { nome: "Fazenda Benção de Deus", id_farmbox: 2, fazenda_id: 2, protheus_enabled: true, protheus_filial: "0206", protheus_armazem: "01" },
    { nome: "Projeto Novo Horizonte", id_farmbox: 3, fazenda_id: 3, protheus_enabled: false, protheus_filial: "", protheus_armazem: "" },
];

test("resolves aliases and preserves leading zeroes", () => {
    expect(resolveProject(catalog, "Fazenda Ouro Branco").id_farmbox).toBe(1);
    expect(getPreStDestination(catalog, ["Fazenda Ouro Branco"])).toEqual({ filial: "0206", armazem: "06" });
    expect(resolveProject(catalog, "Fazenda Bencao de Deus").id_farmbox).toBe(2);
});
test("rejects unavailable, unknown, unconfigured and mixed destinations", () => {
    for (const [data, names] of [[null, ["Ouro Branco"]], [catalog, ["Santa Marta"]], [catalog, ["Ouro Branco", "Benção de Deus"]]]) {
        expect(getPreStDestination(data, names).error).toBeTruthy();
    }
});

test("allows internal requests without fiscal codes and rejects mixed modes", () => {
    expect(getPreStDestination(catalog, ["Novo Horizonte"])).toEqual({internal:true, filial:"", armazem:""});
    expect(getPreStDestination(catalog, ["Novo Horizonte","Ouro Branco"]).error).toBeTruthy();
});

test("allows distinct farms with the same fiscal destination and a nonblocking warning", () => {
    const other = { ...catalog[0], nome: "Projeto Outra Fazenda", fazenda_id: 4, id_farmbox: 4 };
    const sameFarm = { ...catalog[0], nome: "Projeto Mesmo Grupo", id_farmbox: 5 };
    const extended = [...catalog, other, sameFarm];
    const route = getPreStDestination(extended, ["Ouro Branco", "Outra Fazenda"]);
    expect(route).toMatchObject({ filial: "0206", armazem: "06", warning: expect.stringMatching(/fazendas diferentes/) });
    expect(route.error).toBeUndefined();
    expect(getPreStDestination(extended, ["Ouro Branco", "Mesmo Grupo"])).toEqual({ filial: "0206", armazem: "06" });
    expect(getPreStDestination(extended, ["Outra Fazenda", "Benção de Deus"]).error).toMatch(/filial e armazém/);
    expect(getPreStDestination([...extended, {...other, nome:"Outra Filial", protheus_filial:"0208"}],
        ["Ouro Branco", "Outra Filial"]).error).toBeTruthy();
});
