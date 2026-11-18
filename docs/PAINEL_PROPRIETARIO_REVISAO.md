# Painel do Proprietário — revisão de confiabilidade e uso

## Entregas

1. Regras: pedidos de teste/cancelados excluídos; vendas reconhecidas apenas quando concluídas. Status normalizados, incluindo enviado. Sem alteração dos status reais do Gestor.
2. Visão geral: vendas, recebimentos confirmados, contribuição registrada e posição de caixa separados. Cada indicador abre sua composição. Custos históricos incompletos permanecem não apurados; a simulação por custos atuais continua identificada como estimativa.
3. Financeiro: liquidação tem data própria; registros antigos sem essa data continuam usando a data do lançamento, sem reconstrução retroativa. Referência opcional ajuda a detectar duplicação no formulário (não é garantia de unicidade concorrente no banco). Classificação distingue folha/fixo, variável já contemplado e compra de estoque. Variável e compra de estoque não são rateados de novo na estimativa de produtos. A revisão de fechamento só confere e leva ao fechamento oficial do Gestor.
4. Operação: fila atual independe do período financeiro, busca por comanda/cliente/entregador, entrega sem responsável gera prioridade; testes, cancelados e concluídos fora da fila. Vendas concluídas têm composição/exportação CSV separadas.
5. Clientes/produtos: recompra só usa vendas concluídas até hoje, telefones normalizados e histórico disponível. Ranking por receita não é ranking de rentabilidade. Campanhas sem atribuição e custos ausentes não produzem resultados inventados.
6. Uso/desempenho: textos legíveis, controles para toque, menu móvel recolhido com gesto horizontal na borda, Escape e fundo de fechamento. Listas renderizam 25 linhas por página. Consulta incremental com sobreposição de cinco segundos e reconciliação completa a cada cinco minutos ou no Atualizar. Primeira leitura ainda carrega o histórico necessário aos relatórios; grandes volumes futuros exigirão agregação no servidor.

## Critério da contribuição registrada

Venda registrada (com frete) menos custo unitário histórico × quantidade, taxa de pagamento registrada e custo de entrega registrado. Itens exigem analytics_cost.unit_cost e referência analytics_cost.basis; taxas vêm de paymentDetails.analytics_economics. Retirada/local não têm custo de motoboy. Ausência não equivale a zero. Tributos não registrados e despesas fixas não entram nesta métrica. Nenhum custo histórico é preenchido usando a ficha atual. A coleta de snapshots históricos ausentes precisa ser alimentada pela origem.

## Validação e limites

TypeScript e build de Gestão aprovados. Suíte completa de 197 testes: 196 aprovados; o teste opcional de contrato HTTP local não executado nesta rodada. Testes novos cobrem exclusão de testes, operação fora do período, contribuição histórica com ausência/divergência, liquidação, semana/ano e atualização incremental/exclusão. Nenhum dado real foi criado, alterado ou apagado para a revisão.

A publicação foi aberta com acesso temporário da Vercel e sessão proprietária fornecida pelo formulário seguro. Visão geral, revisão de fechamento, caixa e campos de liquidação foram conferidos sem gravar lançamentos. 22 pedidos de teste foram excluídos no mês observado. Os registros financeiros legados continuam preservados; valores são posição registrada, não conferência bancária. Escritas financeiras reais e homologação em celular físico continuam pendentes. A prévia local isolada não foi acessível pelo navegador remoto; a verificação ocorreu na versão publicada. Não houve flexibilização de autenticação nem publicação de fixtures de teste.
