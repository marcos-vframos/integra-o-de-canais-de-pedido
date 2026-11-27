# Oito modelos de gráfico do turno

Adicionados Pizza, Rosca e Horizontal aos cinco existentes. Pizza/Rosca representam a contagem de pedidos de balcão e online somada uma única vez por faixa horária, nunca misturam reais com pedidos. A legenda traz quantidade e percentual e permite destacar um canal por clique ou teclado. Turno vazio exibe estado sem dados, sem fatias fictícias. Canal desconhecido continua sinalizado na descrição principal.

Horizontal preserva horas, canais, valor monetário acumulado e meta: horários no eixo vertical, contagem embaixo e reais em cima. Os cinco modelos anteriores e a persistência da preferência visual permanecem. Transições usam a mesma altura fixa e o mesmo crossfade, com movimento reduzido respeitado. Camada anterior tem inert/aria-hidden; a região atual permite acesso à legenda interativa.

Indicadores de orçamento, lucro esperado, resultado estimado e meta permanecem fora das fatias. Nenhuma mudança no cálculo financeiro, no banco ou no fechamento. A prévia /previa-turno demonstra os oito modelos com dados fictícios.

Validação: build de Gestão, TypeScript e suíte completa; testes adicionais conferem canais/percentuais, independência de valores monetários, turno vazio e canal único. Inspeção visual permanece limitada pela autenticação manual do navegador pendente; não declarar homologação visual completa.

Backup: backup/pre-eight-chart-models-20261127, base 20ba602027db56211c858a38180ee70f74a83ec9. Rollback: restaurar a publicação anterior, sem alterar dados de pedidos ou orçamento.
