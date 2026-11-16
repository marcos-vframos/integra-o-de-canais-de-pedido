# Editor de áreas de entrega — 16/11/2026

O ícone GPS em cada bairro destaca seu limite em azul e enquadra o contorno. A correspondência com limites importados é por nome normalizado exato, sem atribuir ao bairro um polígono vizinho. Se não houver contorno conhecido, o editor informa a ausência e oferece Definir área deste bairro.

Clique no contorno para selecionar a área e mostrar Editar área/Excluir área. Editar carrega os delimitadores em um rascunho. Clique em qualquer ponto para ajustar suas coordenadas ou arraste-o. O contorno só é gravado ao salvar; Cancelar descarta o rascunho. Uma área compartilhada atualiza todos os bairros vinculados. Excluir área remove o contorno e sua prioridade espacial, preservando bairro, ponto de referência, taxa e pedidos anteriores. A confirmação explica que a seleção da taxa volta às demais regras. Limites importados excluídos permanecem ocultos após recarregar.

Os controles de marcar pontos e fechar circuito ficam dentro de Cadastrar novo local e taxa. Nome, taxa e zona do formulário servem tanto para ponto único quanto para área. Quando há pontos de contorno, Salvar área e taxa executa o mesmo fluxo de Fechar e salvar circuito. Fechar circuito sozinho apenas fecha a prévia; o botão combinado valida, fecha e grava. Depois da confirmação do banco, pontos, seleção, filtros e campos do circuito são limpos. Marcar próxima área começa um novo contorno. Falhas ficam visíveis junto ao botão e mantêm o rascunho para correção. Pontos repetidos intermediários, linhas cruzadas ou contornos sem área não são gravados. Um último ponto idêntico ao primeiro é tratado como fechamento explícito.

Clique em um ponto de referência já cadastrado para ajustar o marcador azul por arraste ou coordenadas e salvar. Essa ação não muda os delimitadores nem a taxa. Acima de quinze delimitadores, só o selecionado mantém sua etiqueta numérica fixa; os demais exibem o número ao passar o mouse para reduzir sobreposição.

Persistência: contornos e ocultação de referências vinculadas ficam nos metadados existentes de delivery_fees. Referências sem bairro associado usam landing_content/delivery_map_boundaries para ocultação. Editar e salvar uma referência sem cadastro cria a região com taxa pendente. Não há novas permissões públicas, migrações de banco ou alteração das vias do OpenStreetMap.

Validação: testes de geometria/remoção e precificação em tests/delivery-boundary-editor.test.mjs; teste da interface renderizada com APIs e adaptador de mapa isolados (GPS, azul, edição, arraste, gravação, exclusão, ajuste de referência e duas áreas consecutivas). Transação no Supabase confirmou gravar/remover limites, mover ponto, preservar taxa e rejeitar escrita entre empresas; todos os dados sintéticos foram revertidos. Esse teste isolado não substitui a revisão visual com a conta operacional no mapa publicado.

Rollback: commit anterior 0e55049bc75ea8d1f201297e671c5f78ef2a1f61, preservado na branch backup/pre-editor-areas-20261116. Nenhuma área real foi excluída ou movida durante os testes.

## Referência total e delimitações internas

Marcar novo local no mapa foi substituído por Marcar pontos. Referências totais usam azul, rascunhos por pontos usam vermelho e delimitações por pontos gravadas usam verde. A seleção preserva essas cores e destaca a espessura da linha. Referências, delimitações salvas e rascunhos usam camadas separadas, nessa ordem, para que o contorno azul não esconda nem intercepte os contornos internos. O foco do SVG não desenha um retângulo preto; a indicação de foco usa a própria linha. Várias delimitações verdes podem existir dentro da referência azul. A taxa de um circuito por pontos contendo o destino prevalece sobre a taxa da referência geral, tanto na prévia quanto no cálculo e na confirmação do pedido. Taxa pendente dentro do circuito continua bloqueando o envio, sem usar silenciosamente o valor da referência externa.

## Confirmação da gravação e barra de ações

Os quatro botões Marcar pontos, Salvar área e taxa, Fechar e salvar circuito e Calcular trajetos dos bairros ficam juntos, com quatro colunas em telas maiores e duas em telas pequenas. A largura total global dos botões primários é substituída apenas nessa barra.

A confirmação da resposta aceita valores numéricos de Postgres serializados como texto e descrição JSONB encapsulada como texto. A taxa continua sendo conferida em centavos e todos os delimitadores são comparados; respostas divergentes preservam o rascunho e exibem erro. Depois de confirmado, o circuito salvo é selecionado em verde e os pontos vermelhos são removidos. Um circuito existente pode ter contorno e taxa atualizados mediante confirmação explícita na interface, preservando seu ID e ponto de referência. Um bairro existente que ainda não é circuito continua direcionado ao fluxo de editar/definir área, para não sobrescrever silenciosamente sua referência.

O teste da interface isolada foi repetido com a resposta de gravação contendo taxa e coordenadas como texto e descrição encapsulada; confirmou duas áreas consecutivas verdes, atualização sem duplicação e manutenção do rascunho inválido. Nenhuma área operacional foi alterada nesse teste.

## Filtro Área selecionada

O seletor de zonas inclui Área selecionada. Nessa opção, a lista mostra localidades cadastradas contidas ou parcialmente abrangidas pelo contorno escolhido, sem limitar a uma zona urbana/rural/central/distrito. A busca e a faixa de distância são limpas ao ativar a opção. Selecionar outro contorno atualiza a lista. Sem contorno selecionado ou rascunho fechado, a lista fica vazia e solicita a seleção, em vez de mostrar bairros de uma área anterior.

A interseção usa o limite cadastrado ou importado do bairro; sem limite conhecido, usa o ponto de referência, com ressalva visível. Mostrar todas restaura a listagem. O botão Listar bairros abrangidos também ativa esse filtro para o circuito fechado em rascunho. Testados: inclusão total, cruzamento parcial, exclusão de bairro externo, ponto interno/na borda, referência importada e remoção de filtros anteriores na interface isolada.
