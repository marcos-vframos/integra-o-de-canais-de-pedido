# Pedidos, entregas e relatórios — 12/11/2026

## Alterações
- Confirmação do cliente: X discreto e botão de acompanhamento transacional pelo WhatsApp com autorização e verificação do número. Saudação, aceite, preparo, retirada/entrega e agradecimento usam a fila durável e modelo oficial de utilidade.
- Gestor: Comanda recolhível, entrega ou retirada e identificação/endereço do cliente no pedido do balcão. As entregas do balcão também aparecem na fila de acompanhamento, preservando a origem financeira.
- Sequência abaixo da Comanda: quatro resumos, expansão, consulta/edição de quantidades, observações e pagamento, sugestão de imprimir nova comanda.
- Edição validada no servidor: papel do operador, empresa, versão do registro, caixa fechado, totais, consumo incremental de estoque e auditoria. Pedidos cancelados/fechados ficam disponíveis para consulta e impressão.
- Histórico online e de entregas por dia, com calendário para dia ou intervalo.
- Caixa: resumos do dia, mês e todo o período, gráfico interativo por canal, exportação e impressão; fechamentos e pedidos abertos sem duplicação. Datas em America/Sao_Paulo.
- Imagens dos ingredientes em uma coluna de tamanho fixo para corrigir o desalinhamento do milho.

## Verificação
- TypeScript e builds Landing/Gestor verificados.
- Testes automatizados do repositório e testes adicionais de agrupamento, fuso e contagem única.
- Navegador Chromium: 1280x900 e 390x844, sequência, entrega, calendário, gráfico, imagens e estado real do WhatsApp.
- Banco: edição e ajuste de estoque, rejeição de versão antiga e permissões, em transações revertidas (sem alterar os dados operacionais).

## Pendência externa
A conexão oficial com a Meta permanece desativada. Não houve envio de mensagens reais. Ativar credenciais e modelos aprovados em Configurações é necessário para os disparos; a interface informa essa condição.
