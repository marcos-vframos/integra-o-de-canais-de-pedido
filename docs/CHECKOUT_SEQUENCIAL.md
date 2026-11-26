# Compra e comanda em quatro etapas

1. Pedido: revisar, editar e remover produtos.
2. Dados e endereço: identificação, entrega/retirada e taxa automática existente.
3. Pagamento: método, troco/função do cartão e cupom público; desconto operacional no balcão.
4. Revisão: itens e personalizações, dados, endereço, pagamento e totais. Somente esta etapa permite finalizar.

Voltar não reinicia estados. Fechar/reabrir mantém a etapa e os dados na sessão; esvaziar o carrinho retorna à primeira etapa. O carrinho continua com a persistência anterior. Não se promete persistir dados pessoais após recarregar a página. A confirmação de recebimento existente aparece após o envio, sem exigir outra etapa de preenchimento.

No celular, Revisar pedido abre a comanda do Gestor em tela cheia. A loja usa o painel lateral/tela cheia existente. Campos de cupom ficam abertos na etapa de pagamento. A escolha de retirada dispensa endereço.

## Busca e imagens

`productSearch.ts` mantém códigos numéricos fixos para o catálogo original (Americano 002, X-Tudo 012); não dependem da ordem de exibição. Itens futuros preservam seu código cadastrado ou ID até receberem um atalho exclusivo. Não renumerar entradas. Busca normaliza acentos, espaços e hífens, aceita código e termos associados (xis, ovo/egg, frango, hamburger/burger). Não altera IDs, receitas, estoque nem pedidos históricos.

Gestor e loja compartilham ProductImage, com prioridade para galeria cadastrada e catálogo aprovado. Modal do Gestor agora tem imagem. Cards do Gestor desativam os controles internos do carrossel para evitar botões aninhados.

## Verificação

Testes de busca: unicidade/estabilidade dos códigos e sinônimos. Playwright: quatro etapas em desktop/celular, dados/cupom/troco preservados ao voltar, botão final restrito à revisão, cálculo automático de taxa, resposta atrasada não sobrescreve endereço, comanda e imagem do Gestor em harness sem escritas. Testes existentes de acesso anônimo e privacidade permanecem.

Base de rollback: 52c4a5e90648d0bfe13f4029c9b775995a611368. Sem migração de banco ou limpeza de dados. Para reverter, publicar essa revisão anterior nos projetos de loja e Gestor.
