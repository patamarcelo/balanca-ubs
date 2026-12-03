# Planejamento de Safra

Componente isolado, acessado pela página /defensivos. Usa o axios e Google Maps existentes. Para homologação com backend separado, configure REACT_APP_PLANNER_API_URL (URL base incluindo /diamante/). Em desenvolvimento local a configuração existente usa localhost:8000. A aplicação usa o token já existente, que deve ter permissões add_plantio, change_plantio e add_talhao para operações de escrita. Não habilite testes contra produção. O backend deve estar na branch feat/planner e com a migration aplicada em banco de homologação.

Limitações iniciais: não há edição do mapa base, criação de polígonos do zero, histórico de edição nem sincronização protegida no Farmbox legado. Divida antes de criar os plantios. A exclusão de vértices utiliza clique direito. A geometria é validada no servidor.
