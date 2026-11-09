# Homologação: Gestor → Painel Mestre de Analytics

Escopo: **Gestor → Configurações → Integrações → Painel Mestre de Analytics**, em banco separado, com duas empresas fictícias. A loja, a Landing, o checkout e as tabelas de pedidos não são modificados. O botão de teste gera um pedido fictício e um evento; não lê pedidos reais. A flag de interface é desativada por padrão.

## Contrato confirmado no Analytics

- O identificador permanente é o ID interno da empresa no Gestor. O código `NEXO1-` contém 32 bytes aleatórios, é exibido uma vez, é resgatável uma única vez e expira 15 minutos **após** a autorização no Analytics.
- A sessão do Gestor nunca recebe o token `NXW1-`. O servidor guarda código pendente e credencial em caixas AES-256-GCM distintas, vinculadas criptograficamente à empresa. A tabela tem RLS e nenhuma permissão para navegador ou operadores. O backend só prossegue após validar a sessão e confirmar uma associação ativa com papel `owner` no tenant selecionado.
- O Analytics usa IDs de empresa, produto e conexão como texto, normalmente 32 caracteres hexadecimais sem hífens. O campo de frete é `freight_cents`. Os produtos precisam existir na empresa de destino. O endpoint de resgate não devolve a empresa de destino; o teste envia explicitamente o ID esperado para que o Analytics rejeite uma autorização feita na empresa errada.
- A identidade de origem no Analytics depende do nome dado à conexão. Use o mesmo nome fixo para aquela empresa ao reconectar, para preservar a deduplicação. Retirar o vínculo do Gestor exclui a credencial local; revogue a conexão do lado do Analytics para invalidar o token remoto. Uma ação em curso termina antes de a desconexão adquirir a reserva; não são iniciados envios depois de confirmada a desconexão.
- `orders` e `events` aceitam até 500 registros por lote. O teste manda um registro por lote, envia o pedido antes do evento e vincula o evento por `order_external_id`. O status `test` separa os pedidos fictícios das vendas. Um lote recusado não atualiza o horário da última sincronização aceita. O painel do Gestor não envia nomes, telefones nem endereços.

## Preparar uma homologação navegável

1. Suba o Analytics em uma instalação operacional **isolada**, com HTTPS e banco descartável. A opção demo do Analytics bloqueia a API de conexões. Crie duas empresas de teste e um produto em cada uma; obtenha seus IDs no ambiente de teste.
2. Em um Supabase **separado da produção**, aplique as migrações do Gestor, inclusive `20261109161951_analytics_connector.sql`. Crie os dois tenants fictícios e contas próprias, com associação ativa `owner` para cada empresa; inclua uma conta sem essa permissão para validação.
3. Configure como variáveis privadas da função: `ANALYTICS_ORIGIN` (origem HTTPS exata, sem barra final), `ANALYTICS_GESTOR_ORIGINS` (origens do Gestor permitidas, separadas por vírgula), `ANALYTICS_TEST_TENANTS` (os dois UUIDs do Gestor, separados por vírgula) e `ANALYTICS_CONNECTOR_KEY` (32 bytes, Base64 URL-safe sem preenchimento). Use um gerador criptográfico e grave a chave diretamente na configuração protegida. Não reutilize a chave de produção. A chave não entra em `VITE_*`.
4. Implante a função `analytics-connector` no projeto de teste. Ela valida a sessão usando o serviço Auth a cada chamada. Se o gateway do projeto usa chaves de assinatura incompatíveis com sua verificação JWT legada, configure a função para validar por conta própria; não desative a autenticação dentro da função.
5. No build de teste do Gestor, defina `VITE_ANALYTICS_HOMOLOGATION=true` e configure `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` e `VITE_SUPABASE_TENANT_ID` apontando para o ambiente fictício. O Gestor atual escolhe o tenant no deploy. Rode uma configuração de prévia por tenant para verificar as duas contas, sem acrescentar um seletor que alteraria o restante do Gestor. Abra `/config` no Gestor e a tela de Integrações no Analytics.
6. Gere o código no Gestor, autorize no Analytics e conclua no Gestor. Envie o pedido e evento e reenvie usando os mesmos IDs; confira 1 pedido e 1 evento por empresa, sem duplicação. Revogue no Analytics, tente reenviar, depois desconecte no Gestor.

## Testes reproduzíveis

- `pnpm test`: suíte do Gestor, incluindo validação de acesso, isolamento, criptografia por empresa, ordenação dos lotes e falhas.
- `bash scripts/test-analytics-connector.sh /caminho/metric-analytics`: executa o servidor HTTP real do Analytics com SQLite novo e duas empresas fictícias. Verifica autorização administrativa, código inválido, não autorizado, expirado e usado, token revogado, divergência, deduplicação, lote acima de 500 e conciliação no banco. A camada de persistência e autenticação do Gestor usa fixtures nesse teste; ele não depende do banco de produção.
- Referência do contrato validada: Analytics commit `128a1331bd36b5751a76a1fadc4b6c8321ac487d`.

## Evidência local

- Builds da Landing e do Gestor: 149 testes aprovados, sem falhas; o teste HTTP foi executado à parte, com o Analytics de referência.
- Conector com servidor HTTP do Analytics e base SQLite descartável: três testes aprovados. Cada empresa fictícia ficou com 1 pedido, 1 evento e 2.500 centavos em itens; o reenvio idêntico não gravou cópias.
- Chromium em viewport móvel (390 px): seção oculta para caixa; proprietário gerou e copiou o código, recarregou, concluiu, enviou o teste e desconectou. Auth e transporte externos simulados nesse teste de interface.
- Migração executada em PostgreSQL local: acesso negado para `anon` e `authenticated`, restrição de consistência da credencial aplicada e remoção da credencial validada.
- A prévia automática do projeto existente foi cancelada pela regra de branches do Vercel. A integração não está ativa na loja ou no Gestor publicado. Falta executar a homologação em um Supabase separado e em um Analytics de testes com HTTPS.

## Depois da homologação hospedada

A carga histórica deve operar com mapeamento de produtos revisado por empresa, snapshot imutável de cada pedido elegível e checkpoint de leitura estável. Avance o checkpoint apenas após o Analytics aceitar o lote de até 500; depois publique seus eventos. Para o envio automático, grave o trabalho em uma fila persistente, execute de forma assíncrona, preserve as mesmas chaves e pause quando houver recusa de autorização ou divergência de conteúdo. Mantenha a execução desligada até a homologação.

A reconciliação precisa comparar, por empresa, canal e período, pedidos, itens e valores em centavos, separando vendas, frete, descontos, estornos e testes. A credencial de envio atual não autoriza consultar totais no destino: a reconciliação automatizada dos dois lados requer um endpoint de leitura restrito ou um relatório exportado no Analytics.

Mudanças em pedidos já recebidos (status final, cancelamento, estorno, troca de item ou de valor) precisam de um contrato versionado de atualização ou de eventos de correção que alimentem os relatórios. Eventos de operação podem ser enviados no contrato atual, mas não alteram o snapshot do pedido. Estoque, custos e receitas de produtos, despesas e caixa, conciliação de pagamentos, clientes/CRM, campanhas, WhatsApp, vouchers e entregadores exigem autorização e mapeamentos próprios antes de automatizar a coleta.
