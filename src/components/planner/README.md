# Planejamento de Safra

Componente isolado, acessado pela página /defensivos. Usa o axios e Google Maps existentes. Para homologação com backend separado, configure REACT_APP_PLANNER_API_URL (URL base incluindo /diamante/). Em desenvolvimento local a configuração existente usa localhost:8000. O acesso exige o claim admin do Firebase, conforme selectIsAdminUser. A API utiliza o ID token individual do usuário, não o token Django compartilhado. Configure PLANNER_FIREBASE_PROJECT_ID no backend com o projectId do Firebase do balanca-ubs. Não habilite testes contra produção. O backend deve estar na branch feat/planner e com a migration aplicada em banco de homologação.

Limitações iniciais: não há edição do mapa base, criação de polígonos do zero, histórico de edição nem sincronização protegida no Farmbox legado. Divida antes de criar os plantios. A exclusão de vértices utiliza clique direito. A geometria é validada no servidor.
