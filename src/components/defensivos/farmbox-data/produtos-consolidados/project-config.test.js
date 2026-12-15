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
