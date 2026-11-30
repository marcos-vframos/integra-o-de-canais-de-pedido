# Download do código completo — 30/11/2026

## Correção

O Gestor em produção estava sem SOURCE_EXPORT_KEY: a configuração anterior existia somente para prévias da branch ativa. O build gerava source-code.json com available:false. A chave de produção agora é própria, criptografada na configuração Vercel e registrada na tabela privada control_source_keys pelo identificador SHA-256. Chaves anteriores são preservadas para rollback. Nenhuma chave é versionada, enviada em variáveis VITE ou embutida em JavaScript público.

O build de produção do Gestor agora falha explicitamente se a chave faltar, impedindo nova publicação com um botão de download sem arquivo. Builds locais/CI sem chave continuam possíveis e indicam indisponibilidade do artefato de forma explícita.

## Conteúdo

O ZIP é montado a partir do checkout completo usado pela Vercel: aplicações, recursos estáticos, scripts, documentação, migrações e estrutura SQL versionadas, testes unitários/e2e, workflows e arquivos de instalação/configuração de exemplo. Foram incluídos e2e, .github, playwright.config.ts e templates .env.example/.env.supabase.example, antes omitidos.

Arquivos .env reais, diretórios de credenciais, chaves privadas, dumps/bancos, históricos Git, builds, caches, relatórios de testes, pacotes ZIP/ENC antigos e links simbólicos são excluídos. Exemplos .env devem conter somente placeholders. O ZIP não contém registros de clientes nem representa backup operacional do banco.

## Autorização e integridade

O conteúdo publicado em /downloads/source-code.enc está criptografado com AES-256-GCM. O manifesto público contém apenas IV, hashes, versão e quantidade de arquivos. A chave é liberada pela RPC control_source_key exclusivamente a um proprietário com PIN desbloqueado; a ação é auditada no servidor.

O cliente valida o manifesto, compara o hash do pacote e o identificador da chave, autentica/descriptografa o AES-GCM e inicia um download ZIP normal do navegador. O ZIP entregue ao proprietário não exige senha adicional. A interface informa previamente se o pacote existe e orienta a desbloquear o painel quando necessário.

Caminho: painel do proprietário → Configurações → Código-fonte. A sessão e o PIN continuam necessários. Compartilhar o ZIP com outra pessoa compartilha o código privado.

## Verificação

Testes cobrem conteúdo de instalação/CI/e2e, exclusão de segredos/artefatos e symlinks, leitura/descriptografia pelo WebCrypto, erro com chave incorreta, alteração do arquivo, manifesto malformado e falha obrigatória de build de produção sem chave. O ZIP real da publicação também deve ser conferido antes da entrega direta no chat.

Backup: backup/pre-source-download-20261130, commit 7d9362c165b2f196f431f53306e3eaf90b5cb1a3. Branch de implementação: fix/complete-source-download-20261130. Rollback de interface pode usar a publicação anterior; manter as chaves privadas existentes para que pacotes anteriores continuem reconhecíveis. Não apagar chaves ou histórico de pedidos durante rollback.
