# Nexo operacional — sincronização de pedidos

Publicado em https://nexo-analytics-production.up.railway.app . Credenciais e tokens não integram o código.

A Landing, o Gestor e o Painel de Controle continuam usando a base operacional existente. O Nexo recebe uma projeção analítica dos pedidos, por uma fila transacional no Supabase. Um job por minuto envia até quatro lotes de 100 snapshots por execução (limite remoto: 500). A interface de indicadores consulta os dados a cada 30 segundos enquanto estiver visível e sem formulário em edição. Não há garantia de simultaneidade instantânea.

O endpoint POST /api/connections/sync aceita {version:1,records:[{external_id,revision,order}]} com o token Bearer do vínculo. A empresa e a origem são derivadas do token. Cada snapshot contém datas com fuso, canal, modalidade, estado, itens com IDs externos e valores inteiros em centavos. Produtos recebem IDs determinísticos por empresa e origem. Revisões maiores substituem o estado analítico, mantêm um evento de mudança e não criam novas vendas. A mesma revisão com dados diferentes é rejeitada; revisões anteriores são ignoradas. O lote é transacional. Cancelamento ou exclusão vira cancelamento analítico e não apaga o pedido operacional.

Os checkpoints avançam apenas depois do aceite e da comparação de quantidade de pedidos, unidades, receita bruta de itens e receita após descontos, entre origem e destino. Frete permanece separado. Uma divergência interrompe o avanço. Uma credencial recusada interrompe o envio automático. A função de desconexão do Gestor desativa a fila e elimina as credenciais locais; a revogação do lado Nexo continua disponível.

Os seis pedidos já existentes no Loyola estavam marcados como integração de teste. Foram preservados como status test, sem compor vendas reais. Não foram apagados nem convertidos em vendas. Custos e taxas não informados permanecem desconhecidos; não se estima lucro líquido a partir de ausência de custo.

Validações: login administrativo e prontidão HTTP 200; importação dos seis pedidos e seis eventos; conciliação da origem com o destino; reenvio do histórico sem duplicatas; credencial inválida rejeitada. Testes locais cobrem cancelamento, revisão divergente, isolamento entre empresas, lote acima de 500 e rollback de lote inválido. Próxima etapa com o proprietário: realizar um pedido na Landing e acompanhar a atualização no Gestor, no Painel e no Nexo.

Escopo automático atual: pedidos, itens, canais, modalidades, alterações de status e cancelamentos. Despesas, custos, estoque, campanhas, conversas e dados pessoais de clientes não fazem parte deste conector. Não inclui um backup externo agendado do banco do Nexo: o volume é persistência, não um backup independente.
