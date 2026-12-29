export const normalizeText = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
const alias = (value) => normalizeText(value).replace(/^(fazenda|projeto)\s+/, "");
export function resolveProject(catalog, name, farmboxId) {
    if (!Array.isArray(catalog)) return null;
    if (farmboxId != null) {
        const matches = catalog.filter((p) => p.id_farmbox != null && String(p.id_farmbox) === String(farmboxId));
        if (matches.length === 1) return matches[0];
    }
    const key = normalizeText(name);
    if (!key) return null;
    const exact = catalog.filter((p) => normalizeText(p.nome) === key);
    if (exact.length === 1) return exact[0];
    const matches = catalog.filter((p) => alias(p.nome) === alias(name));
    return matches.length === 1 ? matches[0] : null;
}
export function getPreStDestination(catalog, names) {
    if (!Array.isArray(catalog)) return { error: "Configurações dos projetos indisponíveis. Atualize a página." };
    if (!Array.isArray(names) || !names.length) return { error: "Selecione um projeto." };
    const selected = names.map((name) => resolveProject(catalog, name));
    if (selected.some((p) => !p)) return { error: "Projeto não identificado. Confira o Django Admin." };
    if (selected.every((p) => p.protheus_enabled === false)) {
        if (selected.some((p) => p.fazenda_id !== selected[0].fazenda_id)) return { error: "Selecione somente projetos da mesma fazenda." };
        return { internal: true, filial: "", armazem: "" };
    }
    if (selected.some((p) => p.protheus_enabled === false)) return { error: "Não misture projetos com e sem integração Protheus." };
    if (selected.some((p) => !p?.protheus_enabled || !/^\d{4}$/.test(p.protheus_filial) || !/^\d{2}$/.test(p.protheus_armazem))) {
        return { error: "Projeto não identificado ou sem filial/armazém habilitados para Pré-ST. Confira o Django Admin." };
    }
    const [first] = selected;
    if (selected.some((p) => p.protheus_filial !== first.protheus_filial || p.protheus_armazem !== first.protheus_armazem)) {
        return { error: "Selecione somente projetos com a mesma filial e armazém de destino." };
    }
    const multipleFarms = selected.some((p) => p.fazenda_id !== first.fazenda_id);
    return {
        filial: first.protheus_filial,
        armazem: first.protheus_armazem,
        ...(multipleFarms ? {
            warning: `Atenção: foram selecionados projetos de fazendas diferentes. A Pré-ST será gerada para a filial ${first.protheus_filial} e o armazém ${first.protheus_armazem} das fazendas selecionadas.`,
        } : {}),
    };
}
