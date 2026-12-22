# Revisão da interface (v0.4.0, iPhone, tema escuro)

Lista acumulada de problemas de formatação. Primeira parte: prints do iPhone do Tiago, 2026-12-18. A revisão completa no Chrome a 390 px vem depois da vista de frente e do meio agachamento.

## Em todo o lado

1. **O conteúdo passa por baixo da barra de estado.** Ao fazer scroll, o texto fica por baixo da hora e da bateria (Definições, Resultados). Falta `env(safe-area-inset-top)` e uma faixa de fundo opaca (ou com blur) no topo.
2. ✅ `d25cda3` **Texto em mono com espaçamento exagerado.** Os eixos dos gráficos ("0 s  2 s"), os chips ("2 de 3", "55,0 kg", "m/s", "cm"), as unidades ("26,9 %", "51,0 cm") e a versão aparecem com letter-spacing largo, como se herdassem o das eyebrows. O zero cortado (Ø) lê-se mal em "Ø,Ø" e "Ø s". Para os números, usar a fonte principal com `font-variant-numeric: tabular-nums` e reservar a mono para pouca coisa, sem letter-spacing.
3. ✅ `3495b3a` **Separador "Sprint" na barra de baixo** com o sprint adiado. Esconder, ou marcar como "Em breve" e desativar.

## Definições

4. ✅ `d25cda3` "Ver o guia" e "Como fazer uma semana de testes" estão colados um ao outro (falta gap) e têm larguras diferentes. Dois botões com o mesmo estilo e largura, ou duas linhas de lista com seta.
5. ✅ `d25cda3` O campo "Nome do novo atleta" e o botão "Acrescentar" têm alturas diferentes e os topos desalinhados.
6. ✅ `4703184` "Valores por defeito" e o rótulo "Exercício por defeito" estão colados. O campo do diâmetro ocupa 60% da largura e o select 100%. Há espaço vazio a mais no fundo do cartão Medição. **Feito (2026-12-19): o campo do diâmetro tinha `max-width:210px` e passa à largura do select; teste em `tests/e2e/uiReview.spec.ts`.** **Feito: texto curto, explicação do tracejado azul num (?) ao lado de "Confirma o disco", botões de correção lado a lado com a mesma largura e com espaço antes do diâmetro.** **Verificado (2026-12-19) com um vídeo sintético vertical de 1080×1920 (o Chromium do Playwright não lê o HEVC do supino real): leitor ≤ 55% da altura (≤ 396 px a 390×720) e "Confirmar alvo" a menos de 1300 px do topo. Falta ver no iPhone com o supino real.** **Causa: `.page-head.compact{align-items:center}` vencia o `flex-start` do telemóvel e, com um título curto, centrava o bloco. Agora alinhado à esquerda (teste: o título a < 24 px da margem).** **Feito: o logo a rodar tem 8 px de folga abaixo do vídeo (teste). O aviso de "Perdi o alvo" já tinha sido tratado antes; não voltei a medir o título.** **Revisto ecrã a ecrã: cartões com padding, "Testes · dezembro 2026" numa linha com cabeçalhos, eixos do gráfico sem sobreposição, "Selecionar" à direita dos separadores, selects com seta e a VMP nas tentativas estavam feitos. Corrigido agora: as linhas separadoras não chegavam ao "Apagar" (passaram para o `.row-wrap`) e o diálogo de apagar mostrava o teste de queda com data ISO. O detalhe da semana mantém-se aberto ao apagar (`openWeeks`).**
7. ✅ `d25cda3` "Armazenamento persistente: sim…" está colado aos botões de cópia (falta margem em cima). O texto da cópia de segurança é longo para o telemóvel: encurtar ou pôr um "Saber mais".

## Resultados

8. ✅ `d25cda3` **Cartão da potência com a legenda errada:** "690 W" com "Força na barra, não no chão". Deve dizer potência ("Potência na barra, não no chão").
9. ✅ `d25cda3` O ícone (?) da "Perda de velocidade" fica por cima do título.
10. ✅ `d25cda3` **Gráfico da velocidade:** o rótulo "tirar da barra" sobrepõe-se ao "2,0" do eixo e ao rótulo "1". Os rótulos das subidas têm de evitar o eixo e uns aos outros (encurtar para "tirar", pôr na vertical ou dentro da faixa). Na legenda, a segunda linha de "Não contadas: toca numa subida…" não fica indentada com o texto.
11. ✅ `d25cda3` **Trajetória:** o rótulo "tirar da barra" passa por cima da curva. "Deslocamento vertical: 51,0 cm" e "Desvio horizontal: 3,4 cm" partem a meio, com o "cm" sozinho na linha seguinte. Pôr um por linha, ou em dois mini-cartões.
12. ✅ `d25cda3` **Subidas detetadas:** os botões Incluir/Excluir não estão centrados na vertical com a linha (o texto fica em cima, o botão mais abaixo).
13. ✅ `d25cda3` **Tabela "Métricas por repetição" cortada a 390 px:** a coluna "Força…" fica a meio ("Fo", "57") e passa da borda do cartão sem indicação de que há mais para o lado. Opções: scroll horizontal com sombra/fade e a coluna "Rep." fixa; ou um cartão por repetição; ou só VM, VMP, Pico e Desloc., com "Ver tudo".
14. ✅ `d25cda3` A nota do fim mistura informação para o atleta com dados técnicos (ms por frame, ler o vídeo, seguir). Deixar à vista "Seguimento: 498 frames, 0 com confiança baixa" e o aviso de validação; os tempos vão para um "Detalhes técnicos" que abre ao tocar.

## Fluxo

15. ✅ `d25cda3` Sair dos Resultados sem guardar não avisa. O Tiago analisou vários vídeos da Petra e ficou com "0 análises". Ao sair por outro separador ou por "Nova análise" sem ter guardado, perguntar "Guardar esta análise?" (Guardar / Sair sem guardar). O rascunho só recupera a última e não aparece no Histórico.

---

## Revisão no Chrome a 390 px (develop depois do meio agachamento, da vista de frente e de apagar análises), 2026-12-18

Feita com a app em `npm run preview`, numa moldura de 390×720 (iPhone sem a barra do Safari), nos temas claro e escuro. Dados de teste no Chrome do Mac: "Atleta UI", 3 agachamentos (2 na semana "Testes · dezembro 2026") e 1 supino.

### Bugs de funcionamento (primeiro)

16. ✅ `ada0bfb` **Vista de frente dá "✓" num vídeo de lado.** Com o vídeo do agachamento de lado e "De frente", a calibração marcou dois "discos" de 28 px em máquinas ao fundo (1 px = 16 mm), com ✓ verde e "Discos detetados". Precisa de testes de plausibilidade antes de aceitar: os dois à mesma altura (±10% da altura), alturas parecidas, afastados uma distância compatível com a barra, cada um com pelo menos ~8% da altura do vídeo, e a barra/atleta entre eles. Se falhar, nada de ✓: pedir para tocar nos discos.
17. ✅ `5164b72` **O disco de trás pode ser a camisola.** Numa cópia comprimida do agachamento (720p, CRF 27), o tracejado azul do "disco de trás" ficou na camisola vermelha da Petra, por baixo do disco da frente. O disco de trás verdadeiro estava ao lado, à direita. A seguir o seguimento perdeu o alvo aos 1,8 s e aos 3,1 s e desceu para a camisola. Com a cópia boa (1080p, CRF 20) não apareceu par e a análise correu bem (VMP 0,52, 6 frames com confiança baixa). Verificar: (a) no vídeo original, onde está o par que o teste de integração dá como "visto" (desenhar o círculo num PNG); (b) exigir que o disco de trás tenha um rebordo de disco (anel, miolo) e não só uma mancha da mesma cor; (c) acrescentar ao teste de integração uma cópia comprimida (ffmpeg CRF 27–28), porque é o que acontece quando um vídeo passa por apps de mensagens. **Feito (2026-12-18/19): o seguimento já não se perde em vídeo comprimido (limiar de arestas do frame inteiro, `5164b72`) e o disco de trás só vale com ≥3 frames concordantes (`d11a5bf`). A causa não era a camisola: ver `docs/PLANO.md`. A cópia CRF 27 está nos testes de integração.** **Corrigido a 2026-12-22: era mesmo a camisola em cópias mais comprimidas, e 3 frames não chegavam porque a barra estava parada. Ver o ponto 68.**
18. ✅ `1a07918` **Uma análise guardada não se pode abrir.** No Histórico (Treino) cada linha mostra só a data em ISO ("2026-12-18") e "Apagar": não diz carga, repetições nem VMP, e tocar não faz nada. É preciso: linha com data em PT ("18 dez, 16:20"), carga, n.º de repetições e melhor VMP; tocar abre os Resultados dessa análise (só leitura, com Incluir/Excluir se se quiser reavaliar).
19. ✅ `1a07918` **Velocidade mínima pessoal impossível.** Com a semana de testes de exemplo, a "velocidade mínima pessoal" ficou 0,52 m/s (a repetição máxima foi a 0,52). Uma repetição a 0,52 m/s no agachamento não é um 1RM. Não usar como MVT pessoal uma repetição máxima com VMP acima de ~0,45 m/s (agachamento e meio agachamento) ou ~0,35 m/s (supino). Mostrar "A repetição máxima desta semana foi rápida demais para ser um 1RM real (0,52 m/s): não entra na velocidade mínima pessoal".
20. ✅ `1a07918` **Início, "As últimas análises":** a ordem não parece ser da mais recente para a mais antiga (o supino, o último guardado, aparece no meio). Não mostra data, carga nem VMP, e tocar deve abrir a análise (como no 18).

### Formatação

21. ✅ `d25cda3` **Corte da série (Calibração, passo 2) sai do cartão:** o puxador da direita, "Fim aqui" e "Usar o vídeo inteiro" passam da borda direita, nos dois temas e nas duas vistas.
22. ✅ `d25cda3` **Cabeçalho do vídeo colado:** "Agachamento · 70,0 kg00:00.00 / 00:05.32" fica sem espaço entre a carga e o tempo. Pôr o tempo numa linha própria ou com `gap`.
23. ✅ `4703184` **Calibração:** o texto de "Confirma o disco" tem 6 linhas quando há dois discos. Encurtar e passar a explicação do tracejado azul para um (?). "Diâmetro real do disco" fica colado aos botões "Não é este"/"Trocar…". Na vista de frente, "Não é o da esquerda" e "Não é o da direita" têm larguras diferentes; pô-los lado a lado com a mesma largura.
24. ✅ `4703184` **Vídeo na vertical** (supino filmado ao alto): o leitor fica com mais de 500 px de altura e empurra a confirmação do disco para muito abaixo. Limitar a altura do leitor (~55vh) e centrar.
25. ✅ `4703184` **Teste de queda, Calibração:** o cabeçalho ("Passo 2 de 4", "Define o alvo.") fica recuado ~70 px em relação aos outros ecrãs.
26. ✅ `4703184` **Processamento:** o aviso "Perdi o alvo aos 1,8 s" tem o título mais pequeno do que o texto (hierarquia ao contrário), e o vídeo onde é preciso tocar fica fora do ecrã, lá em cima. Ao perder o alvo, fazer scroll até ao vídeo ou pôr o aviso por cima do vídeo. O logo "V." a rodar fica sobreposto à borda do cartão do vídeo.
27. ✅ `d25cda3` **Resultados:** "É um teste" tem a etiqueta verde partida em duas linhas ("É um / teste") ao lado da explicação. Pôr a explicação por baixo, a toda a largura (o mesmo para "Tentativa falhada"). As opções da semana de testes aparecem por baixo do "Guardar análise": devem vir antes. "Guardado ✓" deve mudar de aspeto (botão secundário ou desativado). "Repetições 01" com zero à esquerda: usar "1". O mês aparece em inglês no Chrome ("December 2026", campo `type=month` nativo): usar um select de mês em PT.
28. ✅ `4703184` **Histórico:**
    - Os cartões "Semana a semana", "Fiabilidade da estimativa", "Tentativas de cada semana" e a lista de análises perderam o padding da esquerda (o texto encosta à borda do cartão).
    - Na tabela "Semana a semana", "Testes · dezembro 2026" parte em duas linhas e as colunas ficam sem cabeçalho visível.
    - Gráfico "Evolução": as etiquetas dos eixos sobrepõem-se ("kg" em cima de "80", "m/s" em cima de "0,6"), os valores "0,52" e "70,0" ficam em cima do ponto, e o chip "kg · m/s" parte em duas linhas.
    - "Selecionar" a toda a largura no topo, sozinho no separador "Semanas de testes", parece a ação principal.
    - Os selects "Atleta" e "Exercício" não têm seta e parecem caixas de texto.
    - Nas "Tentativas de cada semana" cada série mostra só a carga: acrescentar a VMP. As linhas separadoras não chegam ao fim.
    - Depois de apagar, o detalhe da semana fecha-se sozinho.
    - No diálogo "Apagar esta análise?" a data está em ISO ("2026-12-18").
29. ✅ `d25cda3` **Guia "Como filmar":**
    - O passo 1 só fala de filmar de lado; falta "ou de frente, ver Filmar de frente".
    - O passo 2 ainda diz "sem ficar tapado… por outro disco", o que contradiz a regra dos dois discos.
    - No passo 3 o "Saltar" fica fora do ecrã (a folha passa da altura).
    - "Anterior" está ativo no passo 1.
    - Mistura aspas retas ("Gravado em câmara lenta?") com aspas curvas.
30. ✅ `d25cda3` **Guia "Filmar de frente"** abre a meio (scroll no fim) em vez de no topo.
31. ✅ `d25cda3` **Nova análise:**
    - O cartão "Uma boa medição começa aqui" diz "perpendicular ao plano de movimento" (errado para a vista de frente) e "câmara lenta… no sprint" (adiado). Em telemóvel fica por baixo do "Continuar" e ninguém o lê: tirar no telemóvel ou pôr no topo, curto.
    - O resumo de "Próxima série" não diz a vista (lado/frente).
    - "Mudar" parece texto solto.
    - O vídeo mostra a resolução de trabalho ("720×405") e não a do ficheiro.
    - Os botões de carga são −2,5 / +2,5 / +5: falta −5.
32. ✅ `d25cda3` **Definições:** agora há 4 botões de guia empilhados, com larguras diferentes e sem espaço entre eles. Pôr uma lista de linhas com seta.
33. ✅ `3495b3a` **Sprint:** o ecrã diz "Este ecrã ainda não está feito. O fluxo Nova análise → … já funciona", que é texto para programadores. Esconder o separador até haver sprint (decisão do Tiago: sprint adiado).

---

## Estado (2026-12-18, depois da primeira passagem)

**Bugs de funcionamento:** 16 feito (plausibilidade do par de frente; testado com os dois vídeos reais de lado e sintéticos); 17 só em parte (pares desenhados e explicados em `docs/PLANO.md`; teste com cópia comprimida criado, mas **o caso da camisola não se reproduziu** e a exigência de miolo no disco de trás rejeitava o par real, por isso não entrou); 18, 19 e 20 feitos.

**Formatação, feito (verificado só em Chrome 390×720, claro e escuro):** 2, 4, 5, 6 (parte), 7, 8, 9, 10, 11 (rótulo curto; "um por linha" no rodapé), 12, 13, 14, 15, 21, 22, 23 (texto encurtado; botões de frente com a mesma largura), 24 (leitor centrado; o limite de 55svh já existia), 27, 28 (exceto "linhas separadoras até ao fim"), 29, 30, 31 (exceto o cartão de dica, que só se esconde no telemóvel), 32, 33 (separador escondido).

**Por fazer ou por confirmar:** 1 (a barra fica fixa com a safe-area, mas o Chrome sem entalhe não mostra o inset: **confirmar no iPhone**); 3 feito (separador escondido, ecrã mantém-se no código); 6 (espaço a mais no fundo do cartão Medição: não confirmado); 25 (cabeçalho do teste de queda recuado: não investigado); 26 (logo "V." a rodar sobre a borda do vídeo e hierarquia do aviso: só mudei os tamanhos e o scroll até ao vídeo; o logo não); 23 (explicação do tracejado azul num "?": só encurtei o texto); 24 com vídeo na vertical (não verificado); 28 (linhas separadoras das tentativas); pontos do tema escuro não revistos um a um.

---

## Segunda volta no Chrome a 390 px (até 1ab3d4b), 2026-12-18

Quase tudo da primeira volta está resolvido: o topo, os números, a tabela com scroll e o aviso, os gráficos, o corte da série, o padding do Histórico, as linhas com carga e VMP, a análise guardada que abre, o Sprint escondido e a MVT pessoal com a explicação. Ficam coisas pequenas:

34. ✅ `987b876` **Análise guardada aberta:**
    - "Guardada" é um botão verde grande, igual a uma ação, mas não faz nada. Usar uma etiqueta ("Guardada ✓", discreta) ou um botão secundário desativado.
    - Na barra de baixo fica realçado "Analisar" quando se abre uma análise a partir do Início ou do Histórico. Deve ficar realçado o separador de onde se veio.
35. ✅ `987b876` **Subidas detetadas:** "Incluir"/"Excluir" continuam um pouco abaixo da linha do texto ("2,3 s · 51 cm"). Centrar na vertical com a primeira linha.
36. ✅ `987b876` **Corte da série:** o intervalo "00:00.00 — 00:05.32" fica a meio do cartão, desalinhado do título. Pô-lo à direita, na linha do título. O chip "Proposto automaticamente" fica colado por baixo dos puxadores.
37. ✅ `987b876` **Histórico:** "Selecionar" ficou como texto solto entre o subtítulo e os filtros. Pô-lo à direita, na linha dos separadores "Semanas de testes / Treino", ou junto à lista.
38. ✅ `987b876` **Fiabilidade da estimativa:** o bloco "Testes · dezembro 2026" com 1RM real, estimado, diferença e mês anterior tem menos margem à esquerda do que o parágrafo por baixo.
39. ✅ `987b876` **Desfazer parece mudar a ordem:** depois de apagar e desfazer, a análise de 60 kg passou para o topo do Início, como se fosse a mais recente. Confirmar que o Desfazer mantém a data original.

## Revisão do tema escuro a 390×720 (2026-12-19)

Capturas de cada ecrã nos dois temas em `tests/e2e/.tmp/shots/` (fora do git; `npx playwright test tests/e2e/mobile.spec.ts`): Início, Nova análise, Calibração de lado e de frente, teste de queda, Processamento, Resultados, Histórico (Semanas de testes e Treino, e seleção), Definições e os cinco guias. Nenhum ecrã tem scroll horizontal.

40. ✅ `4703184` **Guia da primeira utilização:** "Saltar" ficava 18 px fora do ecrã (a área de texto era alta demais para os 88% de altura do modal). A altura máxima do texto desce (`100dvh − 430px`); teste: "Seguinte" e "Saltar" dentro de 720 px.
41. ✅ `4703184` **Calibração de frente:** "Não é o da esquerda/direita" empilhados com larguras diferentes (ver 23). Agora lado a lado.
42. ✅ `4703184` **Histórico, Treino:** as linhas separadoras da lista de análises paravam antes do "Apagar" (ver 28).
43. ✅ `4703184` **Teste de queda, calibração:** cabeçalho centrado em vez de à esquerda (ver 25), e o chip "Ponto 1 de 2" também.
44. Nada mais a corrigir no escuro: contraste dos botões, chips, gráficos e cartões está bem. Nota para quem vir as capturas: o botão verde de "Nova análise" aparece esbatido se a imagem for tirada durante a animação de entrada do ecrã; o teste espera 450 ms antes de fotografar.

## Interface e acessibilidade da 0.6.0 (2026-12-22)

Problemas encontrados em Chromium a 390×844, 320 a 375 px e deitado, nos dois temas. Os 24 pontos do pedido são aqui o 45 a 68. Todos feitos; nenhum visto num iPhone nem com o VoiceOver.

### Bugs

45. ✅ Histórico, Treino: "Melhor velocidade" ignora séries sem repetições e "Carga máxima" não conta falhadas. *(`trainingBests`, `tests/history.test.ts`)*
46. ✅ "Voltar" numa análise guardada volta ao ecrã de onde se veio. *(`openSaved.spec.ts`)*
47. ✅ Largura: Definições até 360 px e Nova análise a 320 px. *(`a11y.spec.ts`, pelo `getBoundingClientRect().right`. Abaixo de 350 px os exercícios ficam em 2 colunas)*
48. ✅ Guia deitado (844×390): botões sempre visíveis, só o texto faz scroll. *(`a11y.spec.ts`)*
49. ✅ Cargas de referência: o mês em cada valor, a diferença numa linha própria, sem scroll lateral. *(`a11y.spec.ts`)*
50. ✅ "a verificar" numa linha própria, longe do "Apagar"; "tirar"/"pousar" nas margens da trajetória, fora das linhas. *(`a11y.spec.ts` (o primeiro); o segundo visto em captura)*

### Fluxo

51. ✅ Estilo global de botão desativado. "Continuar" sempre ativo, diz o que falta. *(`nextseries.spec.ts`, `a11y.spec.ts`)*
52. ✅ Erros junto ao campo, com scroll, foco, `aria-invalid` e `aria-describedby`. *(`fieldError`; Nova análise, resultado sem vídeo, Definições e semana de testes)*
53. ✅ Calibração: "Analisar série" depois do corte (no teste de queda, "Analisar queda"). Se não dá para analisar, diz porquê. *(`uiReview.spec.ts`)*
54. ✅ Ao pedir um toque no disco, o vídeo inteiro vem para o ecrã. *(`uiReview.spec.ts`, com vídeo vertical)*
55. ✅ Calibração e A analisar: cabeçalho numa linha, sem "Dados no dispositivo". *(`a11y.spec.ts`. Também nos Resultados abaixo de 370 px)*
56. ✅ Histórico: espaços, "Semanas de testes" numa linha, seta nos detalhes, "2 rep.". *(Visto em captura)*

### Acessibilidade

57. ✅ Contraste: `--accent-text` (#527318 no claro), `--danger` #b3402e no claro e #f08c7c no escuro. *(axe)*
58. ✅ Linhas de análises com exercício, carga, velocidade e data; cada "Apagar" diz o que apaga. *(`a11y.spec.ts`)*
59. ✅ `aria-current` na navegação, `aria-pressed` nos exercícios e botões segmentados. *(`a11y.spec.ts`)*
60. ✅ Linha do tempo e pegas do corte com teclado e valores. *(`keySlider`, `a11y.spec.ts`)*
61. ✅ Estado da deteção anunciado; `progressbar` na análise, de 25 em 25%. *(`a11y.spec.ts`)*
62. ✅ Título e foco no h1 ao mudar de ecrã; foco no "Desfazer" depois de apagar. *(`a11y.spec.ts`, `delete.spec.ts`)*
63. ✅ Áreas de toque de 44 px. *(Medido nos ecrãs; no "?" só cresce a área)*
64. ✅ Texto mínimo de 13 px. *(Medido nos ecrãs)*
65. ✅ `prefers-reduced-motion`: sem animações. *(`a11y.spec.ts`)*
66. ✅ Títulos h1 → h2, `.ref-scroll` focável, SVG da velocidade como grupo. *(axe)*
67. ✅ Tema do sistema sem preferência guardada. *(`a11y.spec.ts`)*

### Disco de trás

68. ✅ O tracejado na camisola: confirmava-se com a barra parada. Agora só depois de acompanhar a barra. *(`pair.test.ts`, integração, `docs/RESULTADOS.md`)*

Encontrado pelo caminho e corrigido: com uma análise guardada aberta, analisar outro vídeo e guardar **escrevia por cima da que estava aberta** (`openSaved.spec.ts`).

Os 6 ecrãs passam no axe com 0 violações serious ou critical nos dois temas (`tests/e2e/a11y.spec.ts`). O axe não apanha tudo: a ordem de leitura e o que o VoiceOver diz têm de se ouvir.
