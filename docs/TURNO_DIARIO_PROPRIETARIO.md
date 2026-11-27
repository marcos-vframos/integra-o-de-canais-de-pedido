# Turno diário do proprietário

Cards: Pedidos balcão (Gestor /gestao?tab=pedido), Pedidos online (/gestao?tab=online), Caixa (saldo inicial e liquidações; abre fluxo de caixa), Estoque em atenção (quantidade abaixo do mínimo; abre estoque). Os dois primeiros contam pedidos elegíveis recebidos no turno; testes/cancelados excluídos. Não há prazo operacional suficiente para afirmar atraso, por isso reposição é a quarta ação.

Gráfico substitui o antigo bloco "Precisa da sua decisão". Alertas continuam no menu lateral. Barras por hora de balcão e online; canal desconhecido não é adivinhado. Eixo esquerdo: pedidos. Direito: R$. Linha acumulada de vendas concluídas, por horário de criação. Faturamento inclui frete. Alternativa: contribuição histórica após custo dos itens, taxa de pagamento e entrega, verde/vermelho pelo sinal. Não é lucro líquido: despesas fixas/tributos não registrados estão fora. Custo incompleto interrompe a linha, não vira zero.

America/Sao_Paulo, intervalo semiaberto [17h, 3h do dia seguinte). Às 3h, gráfico e contagens reiniciam; entre 3h e 17h aguardam o próximo turno. Caixa e pedidos originais não são limpos. Relógio atualizado a cada segundo; fontes conservam atualização a cada 15s quando visível e reconciliação de 5min. O filtro global do restante do painel não muda o turno do gráfico.

## Arquivamento

SQL: docs/sql/owner_daily_shift.sql. app_private.owner_shift_config habilita cada tenant individualmente. Cron owner-shift-archive-v1 roda a cada minuto, arquiva somente períodos encerrados e recupera falhas sem duplicar (PK tenant/day). public.owner_shift_archives tem RLS e SELECT exclusivo ao proprietário com PIN aberto; sem escrita do navegador, leitura anônima ou acesso a outro tenant. RPC owner_shift_history carrega até 120 turnos por consulta; paginação não exclui registros.

Snapshots contêm só dados de cálculo: ID/data, estado/canal, totais e custos históricos. Sem nomes, telefones, endereços, observações ou documentos. Cada registro guarda captured_at. Captura mais de 2 minutos depois do término é identificada como reconstituída. O histórico corresponde à posição capturada e não recalcula após edições posteriores dos pedidos originais; financeiro e recibos continuam no Gestor. Ativação prevista para o turno anterior como reconstituição e seguintes automáticos. Não altera o fechamento financeiro.

Prévia /previa-turno usa dados fictícios fixos, sem histórico real. Permite testar 23h, 2h59, 3h, 17h e custos positivos/negativos/ausentes. Painel real protegido por login e PIN.

## Validação e rollback

Testes de unidade: viradas de dia/mês/ano, limites exatos, canais, pendentes/concluídos/testes/cancelados, futuros, custo ausente e contribuição negativa. TypeScript, build de Gestão e suíte completa: 219 aprovados; 1 contrato HTTP opcional não executado. SQL em transação revertida: arquivamento e repetição sem duplicação, ausência de campos de cliente, grants e leitura recusada sem sessão proprietária. Navegador: troca de métrica, negativo, custo ausente e reinício às 3h.

Backup Git: backup/pre-daily-dashboard-20261127 (82b8062ac7025ba203b91ef5dc2a1451b38c437d). Rollback: restaurar publicação anterior e desabilitar apenas cron owner-shift-archive-v1; preservar arquivos diários e pedidos. Migração aditiva: não altera autenticação nem tabelas de pedidos/caixa.
