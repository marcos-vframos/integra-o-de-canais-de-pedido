# Período do turno e sessão do proprietário — 27/11/2026

O cabeçalho alinha custos, seletor de pedidos e atualização pela borda inferior dos controles. A galeria de sete interfaces foi excluída; o endereço antigo encaminha ao painel autenticado. Os oito tipos de gráfico continuam disponíveis.

## Definir período

Na visão geral, “Definir período” abre início e encerramento com precisão de minutos, no horário de Brasília. A configuração é da empresa, não do navegador. A alteração vale para o próximo turno ainda não iniciado; depois de iniciado, seu horário permanece preservado. O início deve ser futuro e não pode sobrepor o turno anterior. Horários iguais são rejeitados. Encerramento anterior ao início significa dia seguinte.

Versões em app_private.owner_shift_periods, revisão otimista por empresa e RPC owner_shift_period com proprietário/PIN. O cron usa a versão de cada dia e registra o horário no snapshot versão 3, junto dos pedidos e planejamento financeiro. Arquivos anteriores continuam legíveis. O orçamento usa a mesma definição de dia operacional. Nenhuma venda ou fechamento financeiro é apagado.

Na prévia /previa-turno os horários só mudam exemplos em memória; escolha “11h · antes da abertura” para testar uma mudança no próprio dia. O painel real salva na empresa autenticada.

## PIN

O PIN não é salvo no navegador. Um marcador de usuário/empresa em sessionStorage permite tentar restauração apenas numa atualização da mesma aba. O servidor confirma vínculo owner, session_id existente, revisão de credencial e desbloqueio. Retorno por navegação, nova aba e restauração de histórico exigem o PIN novamente. Navegar para fora, bloquear ou sair remove o marcador; o bloqueio é enviado ao servidor. As ações de PIN são serializadas para um bloqueio lento não revogar um desbloqueio posterior.

A validade acompanha a sessão autenticada, sem a antiga expiração fixa de 15 minutos. A proteção contra cinco tentativas incorretas continua com espera de 15 minutos. Revogar a sessão Auth ou alterar o PIN invalida o acesso.

## Migrações e verificação

Aplicar, após as migrações de PIN, turno e orçamento anteriores: docs/sql/owner_shift_period.sql e docs/sql/owner_pin_refresh_session.sql. Foram aplicadas no Supabase. Testes transacionais test_owner_shift_period.sql e test_owner_daily_budget.sql encerram com ROLLBACK e não deixam dados fictícios na empresa.

Build Gestor inclui testes unitários de horários, transições, orçamentos, marcadores de sessão e ordem de bloqueio/desbloqueio. O cenário Playwright inclui atualização e saída/retorno, mas não foi executado nesta rodada. Conferência visual no navegador pendente.

Backup de código: backup/owner-period-session-20261127 no commit 448e30b8f9ddba9d03451f9923816968ad704890. Para rollback da interface, restaurar a publicação anterior; preservar versões e arquivos diários. Se também reverter a política de sessão, reaplicar a definição owner_pin_action de docs/sql/owner_pin.sql. Não excluir períodos salvos nem snapshots.
