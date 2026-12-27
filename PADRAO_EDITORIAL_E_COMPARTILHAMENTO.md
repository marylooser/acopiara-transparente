# Padrão editorial, visual e técnico do Acopiara Transparente

**Escopo:** todas as notícias, casos e artes de compartilhamento, atuais e futuras. Este documento consolida as decisões editoriais de 15/12/2026 sobre apresentação e distribuição. Complementa as demais diretrizes institucionais, documentais, de anonimato, conciliação financeira e direito de resposta; não as substitui.

## 1. Redação e estrutura do portal

- Notícias são narrativas jornalísticas autônomas sobre fato ou desdobramento; casos são dossiês permanentes. Manter os vínculos recíprocos, sem duplicar textos ou valores.
- Título direto, factual e específico, com verbo, recorte temporal e dado relevante quando confirmados. Não criar imputações nem converter suspeitas em certezas. Linha fina em uma ou duas frases, com achado e relevância.
- Lide com o que aconteceu, quando, onde e de que modo se documentou. Organizar corpo por relevância, cronologia ou tema, conforme gênero. Subtítulos curtos e informativos, parágrafos legíveis, quadros quando úteis.
- Apresentar valores com natureza (previsto, homologado, contratado, empenhado, liquidado, pago etc.), período, origem e limite da prova. Identificar responsabilidades documentadas, versões, fase de processos e lacunas.
- Manter na matéria integral a explicação específica da regra e de sua finalidade, bem como documentos, fontes próximas das alegações e direito de resposta. Dispensar explicações legais genéricas nas artes, não eliminar a fundamentação do site.
- Não alterar URLs, títulos históricos, datas, provas ou conteúdo material em lote só para adequar a aparência. Revisão substantiva exige confronto documental e, quando cabível, registro de atualização e regeneração dos PDFs editoriais. Preservar originais probatórios.

## 2. Curadoria das sequências

- Gerar por padrão sequência para notícia e caso, com opção de imagem única. Máximo de **10 cards no total** em Stories (9:16) e Feed (4:5), já incluídos capa e encerramento; não preencher até dez artificialmente.
- Capa ilustrada, identidade oficial, manchete e subtítulo/achado curto; numeração desde 1/N. A sequência específica aprovada dos efetivos e Messias mantém sua manchete e recorte.
- Cards intermediários: priorizar achados específicos, pessoas e funções documentadas, datas, valores qualificados, atos, cronologia, impactos, providências e questões abertas. Preferir títulos temáticos, uma ideia central e trechos completos. Consolidar conteúdo sem separar ressalvas que mudem o sentido.
- Quando houver caso relacionado à notícia, reservar espaço para seu núcleo factual quando sustentado pelos dados, com link próprio; outras referências pertinentes entram na legenda. Não confundir correlação com causalidade. Não duplicar o dossiê integral.
- Excluir primeiro fundamentos constitucionais genéricos, explicações introdutórias e repetições; usar regra diretamente pertinente apenas quando esclarece o fato. Preservar qualificadores, limitações de cobertura, fase processual e contrapontos.
- Último card obrigatório: **Compartilhe esta postagem**. Convidar a conhecer os fatos, ler a publicação completa e conferir documentos e fontes no site Acopiara Transparente, **pelo link na bio do Instagram**.
- Legenda editorial: título, achado, fatos concretos e ressalvas relevantes, convite ao compartilhamento e leitura completa, link na bio e URLs pertinentes. Máximo de 2.200 caracteres, inclusive links. Não cortar uma ressalva no meio para preencher o limite.

## 3. Identidade visual

- Preservar paleta, tipografia, logotipo, ilustrações oficiais, faixa superior, margens, cabeçalho, rodapé e numeração. As imagens seguem o tema ativo do leitor no momento do compartilhamento: claro com paleta e ilustração diurnas; escuro com paleta escura, logotipo escuro e ilustração noturna (regra de 15/12/2026, a pedido do editor).
- Título e texto constituem um único bloco alinhado horizontalmente à esquerda e centralizado verticalmente na área útil. Cabeçalho e rodapé permanecem fixos; na capa, a ilustração mantém sua faixa. A regra vale também no último card.
- Ajustar tamanho e espaçamento à quantidade de texto. Usar bem a área central sem reduzir a legibilidade, sobrepor elementos ou truncar dados essenciais. Conferir os dois formatos no celular.
- Resolução atualmente adotada: 2160 × 3840 px em Stories e 2160 × 2700 px no Feed.

## 4. Comportamento técnico

- O gerador compartilhado em `assets/app.js` define a curadoria, a numeração, os links por card e a legenda. `assets/cards.js` controla a composição visual. Não criar implementações divergentes por página.
- Preparar arquivos JPEG e miniaturas antes do clique. O botão Compartilhar deve chamar o menu nativo do dispositivo diretamente durante o gesto, sem conversão antes da chamada. No mesmo toque, a legenda é copiada automaticamente para a área de transferência, em Stories e Feed, por chamada disparada sem await logo antes do menu nativo; se o navegador negar, o botão Copiar legenda continua como alternativa (regra de 15/12/2026, a pedido do editor). Não publicar automaticamente em rede social.
- Disponibilizar compartilhamento de toda a sequência, imagem selecionada, download numerado independente e cópia da legenda/link. Caso o dispositivo recuse a seleção, mostrar motivo e oferecer lotes menores, nunca baixar automaticamente nem descartar cards. O limite editorial de dez permanece; não confundir com capacidade de cada aplicativo.
- Alterações no gerador devem atualizar versões/cache e regenerar todas as páginas estáticas de notícia e caso pelo padrão de `scripts/gerar-previas.mjs`.

## 5. Critérios de aceite

- Antes de cada entrega, executar `node scripts/conferir-compartilhamento.mjs`, `node scripts/gerar-previas.mjs --check` e, quando houver revisão substantiva de matéria, `node scripts/conferir-atualizacoes.mjs`.
- Conferir título, conteúdo, ordem, fontes, ressalvas, links, numeração, máximo de dez e encerramento obrigatório. Legenda até 2.200 caracteres.
- O teste textual não substitui a curadoria humana. Revisar editorialmente as sequências de matérias prioritárias, principalmente acusações, valores, situações processuais e casos extensos. Ajustar recortes específicos quando necessário.
- Verificar renderização no Feed e Stories, menu nativo no Android, download e domínio público. Se qualquer etapa estiver indisponível, registrar o que não foi validado em HANDOFF.md. Não declarar implantação concluída sem confirmação.

## Linguagem investigativa acessível e identificação nominal (15/12/2026)

- Escrever para quem nunca viu a pauta. O título deve dizer o que aconteceu, com verbo e consequência concreta; não usar cargo, contagem ou sigla isolada como manchete. Exemplo: “Matrícula antiga reaparece; professora é cedida a Cascavel”, não “113 competências • professora”.
- Evitar os sinais decorativos “•” e “·” como separadores de títulos, subtítulos, cabeçalhos, legendas e artes. Preferir uma frase completa, dois-pontos, ponto, ponto e vírgula ou quebra de parágrafo; preservar transcrições e documentos originais.
- Nomear agentes públicos, servidores, autoridades, empresas e demais envolvidos quando a identificação for pertinente ao interesse público e estiver documentada. Identificar função e ato; não divulgar dados pessoais desnecessários, nem associar uma pessoa a irregularidade sem prova. Preservar direito de resposta e anonimato do projeto e denunciantes.
- Traduzir jargões no primeiro uso: competência da folha significa mês de referência; matrícula é o número de identificação do vínculo; cessão é a designação para trabalhar em outro órgão. Explicar as siglas essenciais e a diferença entre ausência de registro e ausência de trabalho. Usar datas, valores, fontes e consequências com contexto, não como uma lista de códigos.
- Em cada bloco, responder em linguagem cotidiana: o que aconteceu, com quem, quando, como se sabe, por que importa e o que falta esclarecer. Separar em parágrafos curtos fatos documentados e pontos ainda em apuração. Não cortar ressalvas essenciais. Priorizar os fatos mais relevantes e a leitura autônoma de cada card; manter até dez imagens e encerramento com compartilhamento e link na bio.
- Aplicar a todas as novas publicações e às revisões do acervo. O gerador comum deve respeitar os critérios visuais; curadoria substantiva deve ser feita matéria por matéria, confrontando fontes, sem reescrita cega de registros históricos.

## Manchetes de impacto e texto corrido nos cards (15/12/2026)

- Regra geral de todas as notícias, casos, capas, cards, chamadas e legendas: usar manchetes de impacto, no estilo clickbait investigativo fundamentado. Antecipar o problema, a contradição, a falha documentada, a consequência negativa ou o risco concreto para a população e para o dinheiro público. Não se limitar a anunciar o fato e deixar o problema para o corpo. Usar linguagem dramática quando proporcional à evidência, sem inventar fatos, omitir ressalvas que alterem o sentido, imputar culpa não demonstrada ou confundir falta de documentação localizada com inexistência do ato. Quando não comprovado, formular a suspeita como risco ou questão concreta.
- Priorizar a descoberta mais relevante e, se útil, nome, valor, período ou contraste verificável. Evitar títulos burocráticos, genéricos, neutros por automatismo, ou que apenas prometam revelar algo sem informar o problema. A linha fina e o texto devem cumprir a promessa da manchete. Aplicar a novas publicações e à revisão editorial individual das antigas; não inventar problemas em notícias de serviço.
- Em todos os slides, tanto Stories quanto Feed, apresentar o corpo em um único bloco de texto corrido, sem quebras manuais de linha ou linhas vazias entre frases. A quebra automática de linha conforme a largura permanece. Não confundir com o espaçamento entre título e corpo, nem com cabeçalho, rodapé ou listas necessárias. No site e nas legendas, preservar parágrafos legíveis. A regra prevalece sobre orientações anteriores de separar parágrafos nos cards.
- Exemplo: em vez de “Quatro servidores efetivos reaparecem na folha”, usar “Servidores efetivos voltam à folha da gestão Vilmar após até 9 anos e 5 meses sem registro, mas faltam documentos para esclarecer a legalidade dos vínculos”. Explicar no texto que ausência de registro não prova afastamento ou abandono.

## Correspondência entre publicação e compartilhamento e faixa de ilustração (15/12/2026)

- Cada notícia e caso tem carrossel próprio, capa com manchete e ilustração da página, legenda com a mesma manchete e cards vinculados à URL da publicação. Não reutilizar sequências de outras matérias. Referências relacionadas ficam na legenda, em bloco separado. Priorizar os fatos da publicação selecionada.
- Ilustrações das capas e imagens únicas ocupam faixa fixa de aproximadamente 25% da altura do formato, independentemente da matéria, da proporção original da imagem ou do modo de compartilhamento: 480 de 1920 unidades em Stories e 338 de 1350 no Feed (960 e 676 px na exportação). Recorte proporcional centralizado, sem distorção. Cards internos textuais continuam sem ilustração. Manter a área de texto, a centralização e o rodapé, sem inserir imagens onde não estão previstas.
- Testar correspondência de manchete, legenda, URL e conteúdo da sequência em toda a base a cada alteração. A revisão automática não substitui a conferência editorial de fatos, títulos e renderização real.

## Compartilhamento institucional, guias e trechos

- Todo botão de compartilhamento deve respeitar a página ou o trecho acionado. Páginas institucionais e de consulta usam uma sequência temática própria, com capa, conteúdo substantivo não repetitivo e encerramento. A Linha Editorial completa cobre propósito, princípios, didaticidade, critérios de transparência, compromisso público, formatos, rigor e metas. O botão de trecho usa somente o conteúdo daquele trecho; não inclui seções vizinhas, formulários, dados digitados ou resultados sensíveis. Guias completos apresentam temas e tutoriais individuais incluem passos, dicas e fonte oficial. Não selecionar amostras espaçadas que descartem informações sem aviso. Se exceder o limite, explicitar o recorte e remeter à página ou ao trecho integral. Legenda até 2.200 caracteres, link correto, tema do leitor, texto corrido, até dez imagens, ilustração fixa e encerramento obrigatório. A sequência é a opção inicial, com imagem única disponível. Não inventar problema em página de serviço ou institucional.

## Edição documental integral — padrão aprovado em 26/12/2026

- Aplicar a mesma identidade oficial a todas as notícias, investigações e PDFs: fundo #FBFAF6, texto #17211C, verde #0E5A3A, azul #123B6E, superfícies suaves #E3EFE8 e #E2E9F3, Fraunces nos títulos e Inter no corpo. Marca institucional com faixa verde, branca e azul; destaque #FFD84D reservado a passagens documentais. Não misturar identidades de outros projetos.
- Desenvolver reportagens complexas de forma extensa, com capítulos temáticos, cronologia, documentos e recortes lado a lado quando úteis, tabelas legíveis, contextualização, fundamentos legais específicos e contrapontos. A extensão é determinada pela evidência e pela relevância, não por uma meta artificial de páginas. A diagramação deve crescer com o texto; não reduzir, cortar ou esconder parágrafo para caber. Os carrosséis são sínteses, não substituem a reportagem completa.
- Gerar o PDF editorial com `scripts/exportar-pdf-editorial.py`, a partir do catálogo vigente. Paginação fluida, títulos e campos completos; tabelas largas transformadas em registros rotulados em vez de reduzir a largura de forma ilegível. Manter os recortes existentes junto aos fatos e os links das fontes. A conferência de texto e limites é obrigatória; revisar visualmente as páginas e os recortes antes de publicação. Nunca tratar exportação automatizada como nova verificação factual.
- Preservar PDFs anteriores, edições com anexos e documentos oficiais. Uma edição nova tem caminho próprio, contagem, tamanho e SHA-256 no manifesto. A edição anterior continua acessível em "Edições anteriores (históricas)". Não alterar PDFs probatórios para uniformizar aparência, nem usar relato editorial como substituto de documento oficial.
- Quando houver um dado antigo efetivamente corrigido, registrar atualização factual no histórico e destacar a correção, não ocultá-la numa mera nova diagramação. Revisar o acervo individualmente, com fontes primárias e a regra editorial já estabelecida; não inventar acréscimos para alongar.

## Fundamentação jurídica e alinhamento dos PDFs — orientação editorial de 27/12/2026

- Em toda matéria e caso, desenvolver os fundamentos legais, doutrinários e jurisprudenciais pertinentes ao fato, com explicação acessível da finalidade da norma, requisitos, exceções e aplicação concreta aos documentos; distinguir irregularidade, responsabilidade administrativa, civil e patrimonial, improbidade e crime; explicar consequências práticas ao cidadão e alternativas de controle. Não presumir ilicitude, dolo ou dano, nem usar precedentes decorativos.
- Consultar obras efetivamente disponíveis e verificadas, com autor, título, edição, ano e página ou seção; parafrasear sem publicar cópias do acervo ou links privados. Precedentes: tribunal, processo/acórdão, órgão julgador, datas e relator quando disponíveis, fonte oficial, contexto e regime jurídico aplicável. Separar decisões no caso local de referências interpretativas. Verificar legislação vigente na data dos fatos.
- PDFs editoriais: alinhar **todos os parágrafos do corpo de texto de forma justificada**, mantendo títulos, legendas, tabelas e referências com seus estilos próprios. Conferir margens, espaçamento, paginação fluida, integridade, fontes e links. Preservar PDFs oficiais e edições históricas.
