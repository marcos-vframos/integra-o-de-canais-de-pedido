# Microsoft Clarity — Loyola

Projeto público fornecido pelo proprietário: zjor4kqw2z.

## Escopo e controle
O módulo é montado somente em App.tsx (build público), nunca em GestaoApp. Só habilita nas rotas / e /loja, sem querystring e com fragmentos públicos conhecidos. Visitantes com sessão de cliente já salva não são gravados. Não carrega script antes da escolha explícita de visitante adulto. Recusar não interfere na compra.

Configurações → Análise de navegação, e Painel → Saúde e conversão: proprietário pode desativar/ativar no servidor. O controle público é verificado a cada 15s. Abas em segundo plano, rede e requisições em trânsito impedem promessa de efeito instantâneo. Falha na consulta interrompe a coleta desta página.

Antes de inserir a tag, todo o documento recebe data-clarity-mask=true, inclusive portais. Os setters de abertura da cesta/checkout e área do cliente interrompem a coleta antes da renderização. Não enviamos identify nem dados de clientes via eventos customizados. Após entrar em área privada, recusar ou desativar a coleta iniciada, não a retomamos no mesmo documento. Para voltar a permitir, aceitar e recarregar. APIs usadas: consentv2 (analytics_Storage granted, ad_Storage denied) e stop.

Não representa auditoria jurídica nem garantia contra toda identificação inferida pelo provedor. Não acrescentar parâmetros pessoais às URLs, atributos, eventos ou identificadores. O consentimento é opcional; todos os recursos comerciais continuam disponíveis sem ele.

## Dados e relatórios
Relatórios, mapas e gravações permanecem no painel Microsoft. O painel proprietário mostra configuração, não inventa métricas recebidas pelo Clarity. Instalação local bem sucedida não prova processamento/recebimento pela Microsoft, que precisa ser verificado na conta.

Desativar no Gestor interrompe novas coletas conforme verificação acima; não apaga gravações anteriores. Para apagar o histórico, usar a exclusão do projeto no Clarity. Não há dependência para checkout, taxas, estoque ou pedidos.

## Banco e recuperação
Schema/configuração aditivos em docs/sql/clarity_configuration.sql. Apenas enabled, ID público, data e autor da alteração; tabela privada sem acesso direto, leitura pública via RPC apenas desses campos públicos (sem autor), gravação restrita ao proprietário ativo, com controle de alteração concorrente. Teste de desativação usa transação e rollback. Nenhum pedido/estoque foi modificado.

A configuração opcional não está no backup operacional de 17 tabelas. Pode ser recriada a partir deste documento; ausência da configuração mantém coleta desativada. Fonte anterior: 60c33830e02311a47cd4f2e3f3cca38fd2e9ba17. Rollback: publicar fonte anterior, manter tabela opcional, desativar pelo proprietário. Não excluir pedidos ou histórico operacional para desfazer análise.

## Validação
Testes de política verificam isolamento de rotas e IDs. Playwright intercepta e substitui a tag nos testes: comprova consentimento, máscara, interrupção e recusa em desktop/mobile sem enviar visitas artificiais à Microsoft. Isso não comprova recebimento real. Testar uma visita pública consentida depois da publicação e conferir o projeto real.
