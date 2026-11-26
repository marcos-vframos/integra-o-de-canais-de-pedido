# Endereço, mapa e taxa automáticos — 26/11/2026

## Diagnóstico reproduzido
O CEP 12426-090 retorna pela ViaCEP Rua Junércio Ferreira Paiva, Residencial Arco-Íris, Pindamonhangaba-SP. A via no Photon/OSM está como Rua Junercio Pereira Paiva, Resdiencial Arco Íris, CEP 12426-050, centro aproximado -22.9528467,-45.4997486. Busca estrita por nome/CEP falhava. A loja exigia clique manual; o balcão mostrava o ponto inicial mesmo após obter coordenadas.

Consulta real de leitura à função delivery-routing com o centro dessa via retornou HTTP 200, R$3, Araretama, trajeto de 0,5183 km. Não alteramos tarifas, polígonos, estoque, pedidos ou origem da loja. A seleção de perímetro e o preço final permanecem no servidor.

## Fluxo
Hook compartilhado por loja pública e balcão. Após 650ms sem alterações, busca endereço e calcula a taxa, sem confirmar endereço manualmente. Prioriza busca estruturada por rua/número/CEP/cidade; usa busca textual quando necessário. O número vai ao lado da rua, não após a cidade.

Nome/CEP divergentes no mapa só são aceitos quando há forte concordância de nomes da rua (dois termos distintivos, pelo menos dois terços das palavras e distância de edição limitada) MAIS bairro correspondente e cidade/estado corretos. Resultado conflitante sem essa corroboração é descartado. Não há mapa fixo por CEP nem tarifa especial hardcoded para esse CEP. Mais de um local plausível exige escolha explícita, sem cobrar pela primeira opção arbitrária.

CEP sozinho calcula estimativa e move o pino para a rua. Rua e número são necessários para concluir a entrega. O mapa aberto informa quando não confirmou o número: não prometemos coordenada exata de uma casa inexistente no cadastro público. Arrastar/clicar no mapa define um novo ponto e recalcula automaticamente.

Ao alterar rua, CEP, número ou ponto, a cotação anterior deixa de valer imediatamente. Respostas antigas não substituem o novo resultado. Complemento não dispara localização/cobrança nova. O pino não aparece no centro padrão como se fosse um endereço confirmado. A mudança manual da rua limpa o CEP anterior para evitar conflito de dados.

Pedidos continuam com validação de endereço e rota/cobrança do servidor; nenhuma cobrança usa zero como fallback em erro de consulta. Retirada não acrescenta frete. Timeout de localização informa falha e permite repetir, sem travar a compra silenciosamente.

## Validação e recuperação
Testes de busca cobrem a divergência observada, número/cidade/rua incompatíveis e resultados ambíguos. Playwright testa CEP→estimativa→número→taxa, pino sincronizado, complemento sem recalcular e resposta atrasada ignorada em desktop/mobile, com fornecedores e catálogo simulados. Esses testes não criam pedidos reais. O teste real de preço foi consulta sem gravação à função existente.

Fonte anterior preservada em 31f8b7fd6bf3d1bd3ca407d094c60dec3f62bfdf, branch fix/automatic-delivery-address-20261126. Rollback por republicação dessa fonte; não requer restauração ou limpeza do banco. Nenhuma biblioteca, conta ou assinatura paga foi adicionada.
