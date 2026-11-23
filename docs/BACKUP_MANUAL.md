# Backup manual operacional

Configurações → Backup manual → Baixar backup dos dados. Exclusivo do proprietário ativo; autorização também no servidor. A geração usa uma única instrução SQL com snapshot consistente e filtro de tenant em todas as tabelas. Não usa paginação nem corta os registros no limite padrão do REST.

O JSON contém payload original, versão, data, tenant, contagens e SHA-256. O botão Conferir arquivo faz a conferência local sem enviar o conteúdo ao servidor. SHA-256 detecta corrupção acidental; não é uma assinatura contra adulteração intencional. A data exibida registra a solicitação de download neste navegador, não comprova salvamento nem cópia externa.

Inclui 17 tabelas operacionais. Configurações são limitadas à lista de chaves não secretas da função. Não inclui auth, memberships, credenciais/chaves privadas, estado de sincronização, estrutura SQL, arquivos binários de mídia ou o banco separado do Nexo. Referências à mídia permanecem nos registros. Não é um dump integral do Supabase.

Guardar o arquivo em local privado, com segunda cópia em outro dispositivo ou armazenamento. Fazer após o fechamento diário. Sem agendamento nem nova contratação.

## Recuperação assistida

Não carregar JSON diretamente em produção. Conferir checksum/tenant/versão; preparar base isolada com as migrações do mesmo commit, reconstituir tenant e identidades autorizadas e importar cada tabela via jsonb_populate_recordset com o tipo da tabela correspondente. Importar dependências antes dos registros dependentes: categories/menu/inventários/customers/motoboys/delivery_fees/campaigns/closures antes de orders. Reconciliar referências de autenticação (auth_user_id, created_by, operator_id) com as identidades do destino; jamais importar sessões ou credenciais antigas. Conferir contagens, valores e vínculos, reajustar sequências, testar uma operação completa e só então planejar a troca. Fotos, integrações e Nexo exigem recuperação separada.

Validação desta entrega: exportação real das 17 tabelas reinserida em tabelas temporárias tipadas e contagens conferidas, com rollback integral; acesso anônimo negado. Isso testa serialização e tipos, não equivale à recuperação integral de uma instalação com autenticação, mídia e integrações.
