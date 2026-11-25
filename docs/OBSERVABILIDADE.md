# Saúde e conversão — 25/11/2026

Painel: `/painel-de-controle?area=health`, somente proprietário.

## Entrega
- Pedidos registrados e concluídos, filtrados por janela e flag de integração.
- Tentativas de finalização e consultas de rota autenticadas: sucessos, falhas, média e gráfico por dia de São Paulo.
- RPC privada com verificação de vínculo, expiração e proprietário; sem leitura de eventos individuais no cliente.
- Coleta não bloqueia pedidos; sem reenvios automáticos de métricas. Limite de 300 eventos por operador/hora; retenção automática de 90 dias.
- Apenas operação, resultado, duração e código HTTP são enviados; não há campos de cliente, mensagem de erro, URL ou conteúdo do pedido.
- SDK Sentry instalado, desativado até `VITE_SENTRY_DSN` ser configurado no build. Somente erros globais; sem replay, breadcrumbs, requests ou identificação de usuários. Antes de ativar, enviar erro de homologação e verificar privacidade na conta.
- Playwright: navegação pública, bloqueio do painel sem login e formulário de acesso em desktop/mobile. Workflow com relatório HTML. Não comprova compra, estoque, impressão ou despacho completos.

## Não medido ainda
Visitantes, abandono e conversão da loja; validações locais antes do envio; operações offline sem sincronização; disponibilidade externa contínua. Reenvios idempotentes contam como novas tentativas, nunca como novas vendas. Adblock, queda de rede e limite de eventos podem reduzir a amostra. Erros de rota podem ser recusa comercial válida, não defeito.

Clarity não foi ativado: depende de projeto real, política de consentimento e teste de mascaramento. Não capturar Gestor, login, proprietário, endereços ou pagamentos. Não instalar Activepieces, Kuma ou filas paralelas antes de necessidade e orçamento de infraestrutura confirmados.

## Configuração externa
Sentry: criar projeto React e configurar somente DSN público como `VITE_SENTRY_DSN` no projeto Vercel; republicar e validar um erro sem dados pessoais. Token de API privado não pertence ao frontend. Clarity: fornecer ID de projeto para implementação de consentimento e integração restrita às telas públicas. O painel informa pendência, não inventa dados externos.

## Aplicação e recuperação
SQL idempotente em `docs/sql/observability.sql`, aplicado pelo conector, sem modificar pedidos ou estoque. Não executa reset. Testes de coleta/leitura executados em transação com rollback. Fonte anterior preservada no commit c7d32046d516ee9c8741ea34a2060e4b41878112; alterações na branch exclusiva feat/owner-observability-20261125.
Para recuar frontend, publicar o commit anterior. O schema aditivo pode permanecer sem coleta; não apagar telemetria como parte de rollback. Nenhum segredo precisa ser alterado. Dados de observabilidade não foram acrescentados ao backup operacional: são descartáveis e têm retenção de 90 dias.
