# Métricas agregadas da landing — 27/11/2026

A autorização desta atualização substitui Microsoft Clarity por contagens próprias. O gravador, seu carregador e o aviso de confirmação foram removidos. O Clarity está desativado no banco e a API legada rejeita sua reativação para empresas migradas. Não excluímos o histórico que já está na Microsoft.

## Dados e limites

O navegador envia somente página enumerada (landing/menu), evento enumerado (page_view/menu_view/menu_click/order_start) e o tenant técnico da loja. O banco mantém uma linha por empresa/dia/página/evento com um contador. Não há tabela de eventos individuais, identificador de pessoa/sessão, IP, agente do navegador, texto de formulário, URL, parâmetros, localização, conteúdo do pedido ou gravação de navegação nessas métricas. A infraestrutura de hospedagem continua com seus próprios registros técnicos normais.

Sem cookies ou armazenamento persistente para a nova medição. A deduplicação fica somente na memória da página: cada tipo de evento no máximo uma vez por carregamento. Recarregar pode somar outro acesso; não mede pessoas únicas nem sessões e não permite correlacionar eventos para calcular conversão individual. Preferências DNT/GPC, páginas ocultas e áreas privadas suprimem a emissão. Checkout, portal do cliente e Gestor são excluídos; abrir uma área privada encerra a contagem daquele documento.

Visualização de cardápio exige sua presença na tela, ou acesso direto à loja. Clique no cardápio abrange links públicos para a seção/cardápio. Início de pedido exige adicionar item em carrinho vazio no catálogo público; recompra na área privada fica excluída. A falha da medição não bloqueia nem repete uma compra. Contadores públicos não autenticados podem incluir robôs ou requisições fabricadas: a origem permitida é uma barreira do uso normal do navegador, não prova criptográfica de visita humana. Não usar esses números para liquidações financeiras.

## Consulta e controle

Painel do proprietário → Saúde e conversão → Visitas e interações da landing. Filtros: hoje, últimos 7 ou 30 dias de calendário em Brasília. Pausar/retomar exige proprietário com PIN e revisão atual. Pausar mantém o histórico e o servidor imediatamente rejeita novos incrementos. As contagens começam nesta atualização; não são reconstruídas a partir do Clarity.

Configurações → Visitas da landing encaminha para a mesma área protegida. O rodapé público contém uma explicação recolhida da medição, sem janela flutuante.

## Banco e autorização

Migration: docs/sql/public_aggregate_metrics.sql. Tabelas privadas public_metric_config e public_metric_daily com RLS deny-all e nenhum acesso direto do navegador. RPCs públicas de status e incremento têm parâmetros limitados; incremento valida loja ativa, habilitação e origem configurada. Limite de contador: 1.000.000 por combinação diária. Não protege contra toda forma de tráfego automatizado. Relatório e alterações de configuração exigem is_control_owner (sessão Auth + PIN + tenant).

O adaptador força identidade anônima e credentials:omit/referrerPolicy:no-referrer para envio público, e elimina campos extras. A chave publicável e o tenant já são públicos no aplicativo; não se envia token de operador ou cliente. Cookies antigos _clck/_clsk e preferência antiga são removidos no carregamento novo, sem criar identificador substituto.

## Validação e rollback

Testes unitários cobrem exclusões, payload, deduplicação, falha sem repetição, pausa, DNT/GPC, ausência de identificação no transporte e soma dos relatórios. Teste SQL test_public_aggregate_metrics.sql usa fixtures isoladas e ROLLBACK, com autorização, revisão, origem, pausa, esquema mínimo e bloqueio da reativação do Clarity. Cenário de navegação em e2e/public-metrics.spec.ts.

Backup: backup/pre-aggregate-metrics-20261127, commit 097e09c75030b29a15c5e81374269ebc96151889. Branch de trabalho feat/aggregate-public-metrics-20261127. Rollback de interface pode usar a publicação anterior; manter Clarity desativado e pausar contadores no painel se necessário. Preservar contagens e pedidos. Não reativar gravações automaticamente em rollback.
