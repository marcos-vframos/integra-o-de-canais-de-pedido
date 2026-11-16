# Pesquisa de bairros e endereços no mapa

O seletor Pesquisar por permite Bairro cadastrado, CEP, Rua/logradouro, Endereço completo, Local/estabelecimento e Latitude/longitude. A busca de bairros continua filtrando o cadastro local; as demais opções são acionadas pelo botão Buscar ou Enter, nunca a cada tecla digitada.

CEP e rua usam ViaCEP. Rua exige cidade, UF e pelo menos três caracteres. Endereço completo e local usam Photon/OpenStreetMap, com cidade e UF explícitas. A cidade inicial é Pindamonhangaba/SP e pode ser alterada. Coordenadas usam graus decimais, na ordem latitude, longitude. Resultados informam provedor, endereço e coordenadas quando disponíveis.

Um endereço postal não contém necessariamente coordenadas. Nesse caso, Buscar posição no mapa realiza uma segunda consulta; o operador escolhe o resultado. Ver no mapa centraliza e mostra um marcador laranja, sem alterar taxas ou limites. Usar no cadastro preenche nome e coordenadas e deixa o valor pendente, exigindo salvar. Se houver rascunho, a substituição precisa ser confirmada. O resultado laranja pode ser removido e também é removido ao focar outro bairro cadastrado. Posições podem ser aproximadas; os serviços não garantem a numeração exata de imóveis nem cobertura completa dos estabelecimentos.

Consultas concluídas são mantidas em cache em memória, com limite de cem consultas por sessão. Há cancelamento de consultas antigas, prazo de doze segundos e mensagens para falta de resultado, CEP inválido, indisponibilidade e limitação do provedor. A busca externa depende da disponibilidade dos serviços públicos; não há preço ou coordenada fabricados quando a consulta falha.

Documentação primária: https://viacep.com.br/ e https://github.com/komoot/photon. O servidor público Photon admite volume moderado sem garantia de disponibilidade. Atribuição ao OpenStreetMap aparece junto aos resultados. Não foi usada a API pública Nominatim.

Validação: testes unitários de coordenadas, normalização postal/GeoJSON, entradas inválidas, cache, parâmetros e falhas. Consultas reais retornaram HTTP 200 e CORS para CEP 12400-010, Rua dos Andradas em Pindamonhangaba/SP e Praça Monsenhor Marcondes no mapa. O teste da interface usa serviços isolados para CEP → endereço postal → consulta de posição → marcador no mapa; testes de circuito e filtro de área continuam cobrindo os fluxos existentes.
