# Landing canônica e áreas recolhidas

Endereço público único: https://loyolaslanchespinda.vercel.app/ . O botão Ver Landing usa src/lib/publicLanding.ts; ignora VITE_LANDING_URL obsoleto. Não há links para os antigos hosts no código de navegação. A seta do ADM retorna ao Gestor quando não existe retorno explícito às configurações.

ADM: Textos e conteúdo, Imagens e uploads, Temas e campanhas, Stories e Funcionamento da loja. Todos começam recolhidos; somente um ambiente abre por vez, e Recolher tudo fecha todos. AdmLandingPanel carrega os componentes internos na primeira expansão e os mantém montados ao recolher, preservando rascunhos. Expansões não marcam o formulário como editado nem bloqueiam a chegada do conteúdo inicial. Funções de salvamento, uploads, autorização e integração existentes são preservadas. Interface não exibe a antiga etiqueta PocketBase.

Prévia /previa-adm-landing reutiliza o mesmo componente de recolhimento, com dados fictícios e sem gravações. O ADM operacional continua em /adm-landing, com autenticação.

## Endereços alternativos

Projeto público prj_D2deGjje9I86S4Qp8FRKBQnzoUJf; Gestor separado e preservado. Regra de projeto (não regra global de equipe): host diferente de loyolaslanchespinda.vercel.app retorna HTTP 410 sem servir a landing. ID 325d9aca-9b76-4399-8eef-a75300da361e; versão aa902404-547a-45e6-9de9-759d19bebf27. Ela cobre hosts antigos, futuros aliases e deploys atendidos pelo roteamento do projeto; Deployment Protection pode exigir login antes de executar a regra. Inventário inicial: 33 aliases, um canônico e 32 alternativos.

Verificação HTTP inicial: canônico 200; antigo git-feat-su-4e4eaa 410; antigo domínio padrão redireciona ao login Vercel, sem servir a landing. Exclusão dos registros de alias ainda exige autenticação na interface Vercel, pois o conector disponível não oferece a operação DELETE. Não declarar os aliases excluídos enquanto existirem no inventário.

## Privacidade

Clarity e consentimento não foram alterados. O usuário pediu análise obrigatória e depois perguntou qual opção é melhor. Foi recomendada a manutenção do Clarity com controle discreto; decisão final pendente. Não substituir consentimento registrado nem apresentar contagem agregada como equivalente a gravações de navegação.

## Rollback

Backup Git backup/pre-canonical-landing-20261127, base cb0f000d7576c514ced16c3b240ea4f312ec26c2. Restaurar o deploy anterior do Gestor reverte a organização. A desativação de hosts é uma versão de roteamento independente e pode ser desabilitada/restaurada sem tocar em dados, usuários ou pedidos. Preservar o domínio original durante qualquer alteração.
