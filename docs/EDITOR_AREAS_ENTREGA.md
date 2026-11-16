# Editor de áreas de entrega — estado atual em 16/11/2026

## Marcação e gravação

A barra principal segue a ordem Marcar pontos → Fechar circuito → Salvar área e taxa → Calcular trajetos dos bairros. Existe um único botão Fechar circuito. Ele valida e une o contorno, pausa a marcação e mantém o rascunho vermelho, sem gravar no banco. Salvar área e taxa confirma a gravação no servidor e mostra a delimitação verde, removendo os pontos vermelhos. Um circuito aberto precisa ser fechado antes de salvar. Um ponto único proveniente da pesquisa usa Salvar área e taxa sem exigir circuito.

Os campos de latitude/longitude do cadastro novo foram retirados. CEP, rua, endereço completo, local ou coordenadas continuam disponíveis na pesquisa; o resultado pode ser usado no cadastro. Os controles de ajuste fino de delimitadores e pontos de referência existentes permanecem disponíveis por clique/arraste.

Desfazer último ponto, Limpar circuito e Cancelar cadastro ficam lado a lado. Marcar próxima área, Listar bairros abrangidos e Consultar trânsito da rota selecionada ficam em outro grupo, também lado a lado. A disponibilidade do trânsito continua dependendo da integração e da autenticação; a mudança de posição não ativa um provedor.

O bloco explicativo “Marcar pontos e fechar circuito de taxa”, a contagem de pontos e a caixa de status duplicada foram removidos. O editor contextual de um ponto selecionado e os grupos de botões permanecem; mensagens de gravação ou erro aparecem junto à barra principal.

## Áreas e pontos

O GPS de cada bairro enquadra seu limite no mapa. Limites importados são associados por nome normalizado exato, sem inventar contornos para bairros próximos. Sem limite conhecido, o sistema informa a ausência e oferece Definir área deste bairro. Clique em um contorno para Editar área ou Excluir área. A exclusão do contorno preserva bairro, taxa, ponto de referência e pedidos; a confirmação explica que as demais regras de entrega voltam a selecionar a taxa.

Referência total: azul. Contorno em edição: vermelho. Circuito por pontos salvo: verde. A referência azul fica abaixo das delimitações verdes; várias delimitações internas podem coexistir. Selecionar não muda essas cores. O foco usa a linha, sem retângulo preto. A taxa do circuito contendo o destino prevalece sobre a referência geral, tanto na prévia quanto no cálculo e na confirmação do pedido. Taxa pendente no circuito não usa silenciosamente a taxa externa.

Clique em um delimitador para alterar coordenadas ou arraste-o. A gravação só ocorre em Salvar área e taxa. Desfazer e remover pontos mantêm o rascunho editável; linhas cruzadas, pontos intermediários repetidos e contornos sem área não podem ser salvos. O erro identifica pontos ou segmentos envolvidos. Um último ponto igual ao primeiro é aceito como fechamento explícito. Acima de quinze pontos, etiquetas fixas são reduzidas para evitar sobreposição.

## Filtro da área selecionada

Área selecionada no seletor de zonas mostra localidades cadastradas contidas ou parcialmente abrangidas pelo contorno escolhido, incluindo zonas distintas. Ativar limpa a busca e a faixa de distância; selecionar outro contorno atualiza a lista. Sem contorno selecionado nem circuito fechado, solicita seleção em vez de usar uma área antiga. Sem limite do bairro conhecido, a inclusão usa o ponto de referência, com ressalva visível. Mostrar todas restaura a lista; Listar bairros abrangidos aplica o mesmo filtro ao rascunho fechado.

## Persistência e validação

Metadados de delivery_fees guardam contornos e ocultação de referências vinculadas. landing_content/delivery_map_boundaries guarda a ocultação de referências sem cadastro associado. Editar uma referência sem cadastro cria uma região com taxa pendente. Nenhuma via do OpenStreetMap é modificada. Coordenadas e taxa vindas como texto e descrição JSONB encapsulada são aceitas na confirmação, mantendo conferência de taxa em centavos e de todos os delimitadores. Resposta divergente mantém o desenho com erro visível.

Um circuito já existente pode ter seus limites e taxa atualizados mediante confirmação explícita na interface, preservando ID e ponto de referência. Um bairro que não é circuito continua usando editar/definir área para preservar sua referência.

Verificados: geometria, prioridade de taxa, exclusão de contorno sem excluir bairro, filtro espacial, confirmação com formato do servidor e duas áreas consecutivas. A interface renderizada usa APIs e mapa isolados para testar a ordem e a unicidade dos botões, ausência dos campos removidos, agrupamentos, fechamento sem escrita, gravação verde, ajuste de pontos e pesquisas. Transações anteriores no Supabase confirmaram persistência e isolamento, com dados sintéticos revertidos. A revisão com mapa e conta operacional do usuário é distinta desses testes isolados.

Backup desta reorganização: backup/pre-organizacao-botoes-20261116, commit anterior f9c6b72a3f5ef6f6a03cc8dceaebf6be065ba47d. Nenhum cadastro operacional foi alterado durante os testes desta reorganização.
