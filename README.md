# Acopiara Transparente

Portal estático publicado no GitHub Pages, no domínio `acopiaratransparente.com.br`. Não depende de Vercel para a hospedagem ou para o contador de audiência em uso.

## Conteúdo e redação

Os dados ficam em `data/`. A redação deve seguir `DIRETRIZES_EDITORIAIS.md`: linguagem clara, crítica forte, análise fundamentada e distinção entre fatos, inferências e lacunas de prova. Valores previstos, contratados, recebidos, empenhados e pagos não são equivalentes. A nota sobre automação e limites de precisão está em Sobre e correções e tem referência no rodapé.

**Fechamento obrigatório de publicação financeira:** revisar e conciliar, na mesma entrega, os indicadores da página inicial, o balanço geral e a seção O dinheiro, inclusive em atualizações substanciais de matérias já publicadas. Deduplicar notas e separar fases de execução e fontes de financiamento; registrar período, cobertura e data de conferência. Seguir a lista de verificação em `DIRETRIZES_EDITORIAIS.md` e registrar pendências em `HANDOFF.md`.

## Compartilhamento e movimento

O portal compartilha páginas, perfis e trechos, com links para as seções, artes e legendas. Os trechos preservam a classificação do caso. Stories oferecem link; feed oferece legenda. Há cópia, WhatsApp e compartilhamento nativo quando suportado.

Cada caso e notícia tem um endereço próprio com título, nome do portal, descrição e imagem para a prévia. Os dados vêm de `data/casos.json` e `data/noticias.json`. Ao criar, editar ou reordenar as páginas do site antes do envio para o GitHub Pages, execute `npm run atualizar-previas` e confira com `npm run conferir-previas`. Os endereços antigos com `#` continuam abrindo as publicações.

`assets/reading-motion.js` aplica entradas de leitura, barras de gráficos e contagem progressiva de valores. A preferência de movimento reduzido e a navegação por teclado finalizam ou dispensam esses efeitos.

## Google Notícias e outros serviços de notícias

`npm run atualizar-previas` também grava o texto de cada publicação no HTML, os dados `NewsArticle`, as páginas `/noticias/`, `/casos/`, `/sobre/` e `/editorial/`, `robots.txt`, `sitemap.xml`, `sitemap-noticias.xml` e `feed.xml`. A assinatura é institucional: Redação Acopiara Transparente. A data de publicação vem de `data/historico-publicacoes.json`, que precisa ter registro para toda matéria nova.

O resumo usa a linha fina quando ela tem de 90 a 200 caracteres. Fora dessa faixa, escreva um resumo em `data/resumos-busca.json`, com a chave `caso/id` ou `noticia/id` e somente fatos já presentes na publicação. As imagens 16:9, 4:3 e 1:1 saem de `scripts/gerar-imagens-busca.py`, a partir das ilustrações do catálogo.

A automação `.github/workflows/servicos-de-noticias.yml` executa os dois geradores a cada publicação e uma vez por dia.

## Audiência: Stats4U

O serviço ativo é Stats4U. O código público do contador fica em `data/services.json` e `contador.html`. O endereço de administração e o acesso aos relatórios privados são credenciais e não pertencem aos arquivos publicados.

O carregador `assets/audience.js` só cria o componente no domínio oficial, respeitando Do Not Track e Global Privacy Control. Navegadores automatizados e prévias locais não registram acessos. Os testes usam respostas locais de demonstração e bloqueiam a contagem real do provedor.

O código fornecido pelo serviço é carregado em `contador.html`, dentro de um iframe isolado. O componente só conhece seu endereço fixo, e não a rota da matéria, os nomes dos perfis ou os formulários do portal. O conteúdo do iframe não pode acessar o documento principal. A política de conteúdo limita script, imagens e conexões ao próprio provedor.

O widget apresenta total de acessos e estimativa de presença recente segundo os critérios do Stats4U. Os números visíveis correspondem à consulta feita ao abrir o portal; a atualização automática da imagem não foi liberada pelo provedor. O painel privado permite acompanhar o histórico. Não há preenchimento fictício de visitas anteriores.

O serviço não usa cookies de rastreamento no contador. Segundo sua política, o IP participa de um hash diário com salt, retido por dois dias, e pode permanecer no log operacional por 14 dias; agregados ficam 400 dias. Os relatórios detalhados deste portal são privados. A descrição pública e a política do provedor estão referenciadas em Sobre e correções.

O total de compartilhamentos do rodapé usa o histórico consolidado dos contadores por página e soma as ações registradas a partir da instalação do contador geral. Inclui cópias de link e downloads de artes de compartilhamento. O texto indica quando só o último consolidado está disponível.

## Funções legadas

A pasta `api/` contém funções para outras possibilidades de backend. O GitHub Pages não as executa. A opção `audience: null` mantém desativado o backend Redis preparado anteriormente. Ele não é utilizado pelo contador Stats4U e não deve ser confundido com um serviço já implantado.

## Matérias em PDF

As matérias de casos e notícias do portal possuem versões completas em `publicacoes/`. O diálogo Compartilhar oferece download do documento e preparação para envio como arquivo PDF nos dispositivos compatíveis. A preparação ocorre sob demanda, sem transferir PDFs quando o visitante escolhe compartilhar somente uma imagem ou link. Onde o envio nativo não é suportado, o download continua disponível.

O manifesto `data/publicacoes.json` relaciona tipo, identificador, data da exportação, páginas, tamanho e SHA-256. O parâmetro de versão deriva do hash para impedir que um PDF antigo seja reutilizado depois de uma atualização. As versões contêm os textos das seções, tabelas, recortes e referências; tabelas largas usam páginas em paisagem. Arquivos não são pré-carregados pelo aplicativo.

Ao alterar o conteúdo de uma publicação, regenere e confira o PDF correspondente e atualize seu registro no manifesto antes da publicação. O exportador e os registros privados de preparação permanecem fora do repositório público. O código `assets/publications.js` integra as ações à interface.

Os pacotes de matéria com documentos só são oferecidos quando houver uma URL de download no Internet Archive efetivamente publicada e verificada. Documentos de prova, backups, chaves de acesso e arquivos privados de revisão não são incluídos automaticamente na publicação do site.

## Datas e histórico das publicações

`data/historico-publicacoes.json` registra a primeira versão preservada e as revisões de conteúdo de cada caso e notícia. A data de registro usa a primeira ocorrência verificável do item no histórico; não é inferida da data de elaboração do dossiê, da notícia original, do ato público ou da geração do PDF. Datas e horários aparecem no fuso America/Fortaleza (UTC−3).

O hash de conteúdo se refere ao objeto editorial da publicação, com chaves ordenadas. A cada revisão editorial, confira esse hash, mantenha a data de registro e acrescente o evento e o horário real de revisão. Alterações somente de interface não mudam a data editorial. Regerar um PDF também não deve, isoladamente, alterar o histórico da matéria.

No mapa de vínculos familiares, cargos e formas de ingresso são conferidos separadamente do parentesco. Informações fornecidas ao portal são identificadas como tal quando não houver comprovação documental independente anexada. Não se equiparam mandato, concurso, contrato temporário e cargo comissionado.

## Indicadores da página inicial

A abertura e o balanço são calculados no navegador a partir dos dados publicados. As contagens vêm dos catálogos de casos, notícias e processos. As transferências federais usam o universo informado em `data/site.json`, e a diferença dos programas comparados é a soma dos repasses menos a soma dos pagamentos do mesmo recorte. Ao publicar um recorte atualizado, confira o resumo federal com o CSV respectivo e informe o período da comparação.

A execução financeira dos casos usa `data/execucao-dos-casos.json`. Cada chave combina exercício, órgão, unidade, data de emissão e número do empenho, nessa ordem, separados por barras. Registre os valores de bruto, anulado e pago em centavos e relacione os identificadores dos casos publicados. Um empenho em vários casos continua com uma só chave. O líquido é calculado do bruto menos as anulações. Inclua os pagamentos válidos e exclua notas integralmente anuladas. Atualize o corte da base apenas para um recorte reconciliado. Os campos de texto das matérias podem apresentar outros períodos e projeções com identificação própria.

A página O dinheiro mostra os valores exatos, a data de corte, a fonte e a base por empenho. Os totais da página inicial decorrem dessas mesmas fontes e dispensam edição manual do quadro.

## Consulta de diárias

A seção Pessoas dá acesso a `#/diarias`. A base `data/diarias-pagas.json` registra pagamentos validados por data, beneficiário e poder, com valor em centavos. Atualize os registros efetivamente pagos, seus links oficiais e os limites de cobertura na mesma edição. Preserve a referência a empenho, nota de pagamento e ato. Exclua duplicações e estornos identificados. A totalização anual e o CSV filtrado são gerados da mesma base. Indique separadamente a finalidade declarada, a ocorrência do evento e a comprovação da presença individual.
