# Painel do proprietário e troco no balcão

## Entrega

Troco aparece ao selecionar Dinheiro na etapa 3 da comanda. Valor exato dispensa preenchimento. O valor recebido precisa cobrir o total após desconto e taxa. Servidor recalcula o troco a partir do total autorizado, ignora troco em outros métodos e retorna paymentDetails no pedido e nas repetições idempotentes. Cupom/recibo e despacho reutilizam esses detalhes.

Navegação do proprietário: menu lateral recolhido em todos os tamanhos, seta para a aba visitada anteriormente, casinha para Visão geral (lobby do painel), ícone de loja para Gestor, ações de acesso/senha e bloqueio. As áreas existentes permanecem disponíveis no menu.

`/modelos-proprietario` é uma galeria pública de sete alternativas navegáveis, sem acesso a dados reais: Essencial, Financeiro, Operação, Central de alertas, Relatórios, Celular primeiro e Visão executiva. Valores fictícios são identificados como tal. O visitante pode comparar temas e abrir o menu demonstrativo. Não modifica o layout de operação automaticamente.

## PIN

Somente o painel do proprietário exige PIN adicional de quatro dígitos. A senha normal do Gestor permanece. Por solicitação do usuário, a conta proprietária atual recebeu um PIN inicial; o valor não está incluído no código do cliente nem no provisionamento reutilizável.

Armazenamento privado com bcrypt, credencial por tenant e usuário, RLS sem acesso direto às tabelas. Verificação exige sessão Auth existente e associação owner ativa/não expirada. Cinco erros bloqueiam por 15 minutos. Desbloqueio vinculado ao session_id até sair do painel ou revogar a sessão Auth. Atualizações da página recuperam o acesso somente na mesma aba, consultando a autorização no servidor. Um marcador sem PIN ou token em sessionStorage permite distinguir a atualização; navegar para fora ou sair da conta remove o marcador e bloqueia a sessão. Trocar PIN exige PIN atual, incrementa revisão e invalida todos os desbloqueios desse usuário/empresa. O cliente não grava PIN em localStorage. Gate impede montar/carregar o painel antes da confirmação. Após publicação, is_control_owner também exige a sessão desbloqueada, protegendo RPCs e dados exclusivos do proprietário no servidor; dados operacionais compartilhados do Gestor conservam suas permissões anteriores.

Recuperação exige JWT assinado de recuperação do Supabase, método AMR recovery emitido há menos de 10 minutos, sessão existente e usuário owner. A prova não pode ser reutilizada após alterar a credencial. Senhas de login mantêm mínimo de 8 caracteres e troca exige confirmar a senha atual; nenhuma mudança para login com quatro dígitos foi feita.

## E-mail: dependência explícita

No projeto gratuito atual, o painel do Supabase informa que personalizar o corpo do e-mail exige SMTP próprio ou plano Pro. Não há SMTP configurado. Por isso o envio atual de recuperação por link foi preservado e a opção de verificar código numérico está preparada, identificada como dependente da configuração de envio. Recebimento de código não foi confirmado. Não apresentar isso como uma automação de e-mail já ativada.

O link /reset-password permite redefinir a senha de login ou recuperar somente o PIN do proprietário. Configurações → Terminal e Acesso contém troca da senha e recuperação para o Gestor; painel → Acesso e senha contém também troca do PIN. Não foi enviado e-mail de teste nem alterada senha de login durante a implementação.

## Reutilização por outras empresas

PIN é por tenant/usuário; futuras empresas precisam de provisionamento próprio e não recebem PIN global. Não copiar pedidos, contatos, históricos, credenciais ou integrações da Loyola para novos clientes. A galeria e a navegação são reutilizáveis. Identidade visual e catálogo continuam configurados por empresa; isso não significa que o provisionamento SaaS completo foi auditado nesta entrega.

## Validação e rollback

Banco: bloqueio, PIN correto, troca/revogação, recusa sem recuperação e proibição de acesso direto às credenciais; testes em transação revertida. Troco: servidor recalcula valores adulterados, rejeita recebimento insuficiente e remove valores de outros métodos, sem criar pedidos. Navegação: testes desktop/celular de galeria, PIN e troco, além das regressões existentes.

Base anterior: 5ac05e87926aac2ca233f24b9c49c088f7410853. Se reverter aplicativo, restaurar is_control_owner à verificação de associação owner anterior antes de publicar a versão sem OwnerPinGate. Não apagar as credenciais ou dados de pedidos para rollback. Scripts SQL em docs/sql/owner_pin.sql, owner_pin_enforce.sql e cash_payment_details.sql.
