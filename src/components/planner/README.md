# Planejamento de Safra

Componente isolado, acessado pela página /defensivos. Usa o axios e Google Maps existentes. Para homologação com backend separado, configure REACT_APP_PLANNER_API_URL (URL base incluindo /diamante/). Em desenvolvimento local a configuração existente usa localhost:8000. Não habilite testes contra produção. O backend deve estar na branch feat/planner e com a migration aplicada em banco de homologação.

Limitações iniciais: não há edição do mapa base, criação de polígonos do zero, histórico de edição nem sincronização protegida no Farmbox legado. Divida antes de criar os plantios. A exclusão de vértices utiliza duplo clique, Delete/Backspace ou clique direito. A geometria é validada no servidor.

## Modo consolidado
No cabeçalho, **Múltiplos projetos** abre uma área separada do fluxo operacional. Selecione os projetos, modo (mapa base, planejamento ou executado) e os talhões da exportação. O mapa base permite selecionar inclusive talhões ocupados; os modos de plantio consideram apenas plantios da safra/ciclo, evitando somar a área base e a área de plantio. Os filtros de cultura/variedade e as caixas de seleção delimitam tanto o PDF quanto o KML. O lápis abre o editor individual existente, e o botão de retorno preserva a seleção consolidada e atualiza o projeto.

PDF vetorial em A4/A3/A2 paisagem: mapa geral georreferenciado (rótulos adaptados à escala), prancha com até seis projetos por página e resumo consolidado com mapa/tabela por projeto. KML agrupado por projeto. Ambos aceitam as cores do modo selecionado ou contornos neutros (PDF em branco, KML sem preenchimento). No mapa base, a geometria é independente de cultura. Talhões sem contorno são sinalizados na tabela e não são desenhados. A exportação fica bloqueada enquanto qualquer projeto selecionado estiver carregando ou com falha de consulta.

A carga reutiliza as APIs existentes, com até três projetos consultados simultaneamente e cache por projeto/safra/ciclo. Não há alteração de API nem de nomenclatura cadastral.
