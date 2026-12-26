# Gestão de Fazendas

Rota administrativa: /gestao-fazendas. A página e o menu usam a custom claim Firebase `admin === true`, com exclusão de contas inativas ou exclusivas do FarmAplicações. A API verifica o token de usuário e as claims atuais no servidor.

- Crie uma fazenda, projeto ou talhão manualmente; ou importe uma planilha XLS/XLSX, associe colunas e envie um ou vários KMLs.
- A associação automática usa nome do talhão apenas se for inequívoca. Se necessário, corrija o destino, vincule o polígono a outra linha ou remova linhas.
- A revisão é organizada em fazendas e projetos; adicione talhões diretamente na seção do projeto ou mova os selecionados. Selecione as linhas para padronizar nomes por prefixo, número inicial e quantidade de dígitos.
- Em qualquer linha sem mapa, use **Importar KML** para vincular um único polígono; um arquivo com vários polígonos exige escolha explícita. O nome e a área oficial já preenchidos são mantidos.
- A área da planilha prevalece. O KML sugere uma área quando não há área oficial. O backend recalcula a geometria, valida o lote e não altera registros na prévia.
- Após confirmar, veja o resumo e o histórico. Configure integrações externas somente quando necessário.
- Para complementar um projeto, abra sua fazenda/projeto e clique em Importar talhões (destino preenchido).
- A importação não altera áreas oficiais existentes nem substitui contornos. A edição explícita de área oficial raiz é separada das áreas de plantio.
- Sem geometria, um talhão base continua cadastrado para o Planner.

Requer a API `diamante/farm-setup/` do qualidade-backend e a configuração Firebase Admin que já atende FarmAplicações. Google Maps usa REACT_APP_GOOGLE_MAPS_KEY existente. Sem a chave, a revisão da tabela continua disponível.
