# WhatsApp dos motoboys — 16/11/2026

No Gestor, abra Motoboys → editar cadastro. Informe o WhatsApp com DDD, use Ativar/Desativar avisos de despacho e salve. O telefone de contato continua separado. Cadastros existentes começam com os avisos desativados; nenhum número é presumido como WhatsApp.

O despacho confirmado no servidor gera uma mensagem ao motoboy ativo selecionado. Inclui nome do motoboy, comanda, cliente, contato, endereço, itens/personalizações, forma de pagamento e total/frete. Troco solicitado, quando registrado, acompanha a forma de pagamento. O sistema não presume confirmação de recebimento de Pix/cartão. Textos muito extensos são sinalizados como resumidos.

O envio real requer Configurações → WhatsApp: conexão oficial ativa e modelo de utilidade aprovado em pt_BR. No campo Modelo de despacho ao motoboy aprovado, informe o nome do modelo. Suas oito variáveis de corpo devem ser, nesta ordem:

1. Nome do motoboy.
2. Número da comanda.
3. Nome do cliente.
4. Contato do cliente.
5. Endereço.
6. Itens e personalizações.
7. Forma de pagamento e troco solicitado.
8. Valor do pedido e frete.

Texto sugerido para cadastrar na Meta: “Olá {{1}}, despacho da comanda {{2}}. Cliente: {{3}}. Contato: {{4}}. Endereço: {{5}}. Itens: {{6}}. Pagamento: {{7}}. Valores: {{8}}.” A aprovação e classificação final dependem da Meta. Guarde credenciais apenas no formulário protegido; não em arquivos públicos ou no chat.

O controle do perfil e a conexão da loja precisam estar ativos. Enquanto a loja estiver desconectada, o perfil mostra a pendência e não acumula despachos antigos para envio futuro. Habilitar um motoboy não envia pedidos retroativamente.

A fila privada reaproveita autenticação, Vault, webhook e worker existentes. Revisões por despacho distinguem trocas de motoboy; cliques repetidos não duplicam mensagens. A troca ou remoção do motoboy, conclusão do pedido, desativação do perfil e mudança de WhatsApp cancelam mensagens ainda pendentes. Uma mensagem já enviada não pode ser retirada do aparelho do destinatário. Um envio já em processamento pode terminar durante uma alteração concorrente. Timeout ambíguo não causa repetição automática. Enviar SAIR também desativa os avisos no perfil correspondente. O painel de WhatsApp lista os estados courier/pending/sent/delivered/read/failed/uncertain/cancelled; aceitação pela API não equivale a leitura.

Migração: 20261116123456_courier_whatsapp_dispatch.sql. Teste de banco: supabase/tests/courier_whatsapp.sql, em transação com rollback e sem envio externo. Testes de mensagem: tests/courier-whatsapp.test.mjs. Validado: destino correto, dados da entrega, deduplicação, A→B→A, isolamento entre empresas, desativação, troca de número, timeout e contabilidade. Conexão Meta estava desativada nesta entrega; recebimento em aparelho real permanece pendente.

Rollback do frontend: versão anterior 3e4ad54d979e3205d87905c8ca71a5b84f986e72. As novas colunas são aditivas e não exigem apagar dados para voltar à interface anterior. Para suspender envios, desative a conexão ou os perfis; não apague o histórico da fila.


## Envio manual e relatório de fechamento

Após Confirmar despacho, o Gestor abre a mensagem Enviar via WhatsApp usando o pedido confirmado pelo servidor e o WhatsApp cadastrado do motoboy. Falha ao salvar não abre a mensagem. O envio manual abre a conversa com texto para conferência e envio pelo operador; não registra recebimento como confirmado. Os avisos automáticos existentes continuam separados e o diálogo identifica perfis com avisos ativados.

Motoboys → Histórico de taxas → Enviar relatório de fechamento permite escolher Diário, Semanal (segunda a domingo) ou Mensal, data e motoboy. A prévia contém todas as entregas do período, locais, taxas individuais, quantidade e soma. Usa a data do despacho em São Paulo e as mesmas regras de vínculo/status do histórico. Taxas ausentes são identificadas e deixam o total como parcial. Diárias não integram o total de fretes. O relatório pode ser copiado ou aberto no WhatsApp do motoboy. Acima de 12.000 caracteres, o texto completo permanece na prévia para copiar e colar; o link abre somente a conversa para evitar URL excessiva.
