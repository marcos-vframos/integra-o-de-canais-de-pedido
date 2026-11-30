# Loyola’s Lanches — entrada para análise completa pelo Claude

## Acesso

Este repositório é privado. Abra este material usando sua conexão autorizada do Claude/Claude Code com o GitHub e permita a leitura do repositório `marcos-vframos/integra-o-de-canais-de-pedido`. Colar a URL em uma ferramenta sem autenticação não libera os arquivos privados. Esta branch oferece o material para análise; não cria credenciais de proprietário, Supabase ou Vercel.

Branch: `review/claude-system-20261130`.
Código de referência: `7d9362c165b2f196f431f53306e3eaf90b5cb1a3`, da branch ativa `feat-supabase-runtime-loyolas-20261019`.
Captura estrutural do banco: 30/11/2026. O código de referência foi conferido na branch ativa nesta data; isso não representa uma nova auditoria de produção.

## O que está disponível

O código integral está na raiz desta branch, preservado a partir do commit de referência: 846 arquivos, incluindo aplicações, componentes, hooks, bibliotecas, migrações versionadas, testes, workflows, scripts e recursos estáticos. O manifesto lista todos os caminhos, tamanhos e SHAs, inclusive arquivos binários que podem não ser legíveis como texto por uma IA.

- [Inventário integral do repositório](repository-manifest.json)
- [Estrutura atual do banco](database-structure.json)
- [README principal](../../README.md)
- [Código das aplicações](../../src)
- [Documentação e decisões](../../docs)
- [SQL versionado](../../docs/sql)
- [Testes unitários](../../tests)
- [Testes de navegação](../../e2e)
- [Scripts](../../scripts)
- [Dependências e comandos](../../package.json)
- [Configuração de testes de navegação](../../playwright.config.ts)

O retrato estrutural inclui esquemas public e app_private: tabelas/visões, colunas e tipos, relacionamentos e restrições, índices, políticas RLS, gatilhos, concessões de tabela para papéis da aplicação e assinaturas de funções. Não contém registros de produção, senhas, tokens, valores de configuração privada, corpos extraídos de funções do banco nem defaults de colunas potencialmente sensíveis. As implementações SQL disponíveis para revisão estão nos arquivos versionados do repositório. Não é um backup restaurável do banco; schemas gerenciados de autenticação e armazenamento permanecem sob o provedor.

## Ordem de leitura

1. Ler este guia e o README da raiz; consultar o manifesto para verificar cobertura.
2. Ler package.json, src/App.tsx, src/GestaoApp.tsx e a configuração Vite.
3. Examinar src/lib/supabase/compat.ts, os contextos de autenticação e as rotas protegidas.
4. Examinar src/pages/Index.tsx e src/pages/LojaPublica.tsx: landing, catálogo, carrinho, checkout, endereço, entrega e pedidos.
5. Examinar Gestao, ControlPanel, configurações, administração da landing e os respectivos componentes/hooks.
6. Relacionar database-structure.json aos SQLs versionados e chamadas RPC. Diferenciar função cuja assinatura existe no banco de corpo efetivamente disponível em SQL versionado.
7. Ler testes, workflows e documentação das entregas recentes antes de concluir que algo foi validado.

## Áreas e decisões relevantes

- Landing e loja públicas usam a mesma base do Gestor e do painel proprietário, em builds separados.
- A integração PocketBase-shaped em compat.ts aponta para Supabase; nomes legados não comprovam uso atual de PocketBase.
- Há isolamento por tenant e autorização por função. O proprietário usa um gate de PIN e validação no servidor. Nunca remover isso apenas para facilitar análise.
- O período do turno é configurável e versionado; orçamento e arquivos diários são preservados.
- Existem oito modelos de gráfico. A antiga galeria de sete interfaces foi retirada.
- Clarity e sua janela de consentimento foram substituídos por contagens diárias agregadas próprias; consultar docs/METRICAS_PUBLICAS_AGREGADAS.md.
- As métricas agregadas não identificam visitantes únicos e não permitem inferir conversão individual.
- Os aliases alternativos da landing foram excluídos. A proteção de host aceita somente o endereço oficial. Novas publicações podem gerar aliases técnicos automaticamente e precisam ser conferidas.
- Existem partes de WhatsApp, motoboys, estoque, mapa/rotas e integrações que devem ser avaliadas pelo código e evidências; documentação de intenção não comprova operação funcional.

## Ambientes de referência

- Landing: https://loyolaslanchespinda.vercel.app/
- Gestor: https://loyolas-gestao-independente.vercel.app/gestao
- Proprietário: https://loyolas-gestao-independente.vercel.app/painel-de-controle
- Administração da landing: https://loyolas-gestao-independente.vercel.app/adm-landing

Os endereços protegidos continuam exigindo a autenticação normal. O escopo solicitado para esta revisão é análise de código, documentação e estrutura, sem operar dados reais.

## Pedido sugerido ao Claude

Analise este repositório completo e o retrato estrutural do banco. Comece por este guia e pelo manifesto. Informe arquivos e áreas efetivamente lidos e qualquer limite de contexto/ferramenta. Produza um diagnóstico com evidências por arquivo e linha: arquitetura; funcionalidades verificáveis; inconsistências; falhas; isolamento por tenant; autorização; persistência; fluxos de pedidos/pagamento/entrega; métricas; testes; riscos de publicação; prioridades de correção. Diferencie fatos, inferências e itens ainda não validados. Não trate um nome de função, documento ou teste não executado como prova de funcionalidade. Não altere sistemas reais nem tente usar credenciais extraídas de qualquer arquivo.

## Isolamento desta entrega

Esta branch contém apenas o material de revisão adicionado e a configuração `git.deploymentEnabled: false` em vercel.json, para impedir publicação automática da branch de análise. As branches usadas pelos ambientes permanecem intactas. A branch de revisão não deve ser mesclada em produção como está. Para executar localmente uma cópia, usar variáveis próprias e dados fictícios; o guia não fornece segredos operacionais.

Para futura atualização do material, gerar outra captura e indicar novo commit-base; esta é uma fotografia da revisão acima.
