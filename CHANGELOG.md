# Changelog

Todas as alterações relevantes deste projeto ficam registadas aqui.
O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-PT/1.1.0/) e o projeto usa [versionamento semântico](https://semver.org/lang/pt-BR/) (0.x enquanto não estiver validado com vídeos reais).

## [Por lançar]

## [0.7.1] - 2026-12-29

Resumo: o vídeo já abre no iPhone com a poupança de energia ligada, os fps leem-se do próprio ficheiro, o 1RM estimado mostra a margem, a data é a da filmagem e há um lembrete para guardar cópia. Continua em pré-lançamento. A correção do vídeo preto foi verificada em Chromium a imitar o iPhone; falta confirmá-la num iPhone com a poupança de energia ligada.

**O que muda para quem usa:**
- **As velocidades não mudam** nos vídeos em que os fps já eram bem lidos. Uma análise feita com a poupança de energia ligada numa versão anterior pode ter usado 30 fps sem avisar: na dúvida, analisa esse vídeo outra vez.
- **O CSV da semana tem uma coluna nova no fim, `1rm_estimado`.**

### Adicionado
- **Margem no 1RM estimado:** aparece como "88 kg ± 6" em todo o Histórico e na última coluna (nova) do CSV da semana, `1rm_estimado`. Acima de 10% diz "Pouco fiável" e o que fazer; se a margem for metade do valor ou mais, não mostra número. O valor estimado não muda, mas passa a mostrar-se arredondado ao quilo. Tocar em "1RM estimado" explica a margem.
- **Data da filmagem:** lê-se do vídeo e confirma-se na Nova análise, com a indicação de onde veio. É ela que manda no dia da sessão, na ordem do Histórico e do Início, no CSV e no mês proposto para a semana de testes. Muda-se nos Resultados, também nas análises antigas, que ficam como estão se não se mexer. Vai na cópia de segurança e no rascunho.
- **Lembrete de cópia de segurança:** um cartão no Início quando há alterações por copiar e nunca houve cópia (a partir de 3 análises), passaram 30 dias, ou se guardou uma semana de testes. "Agora não" volta daí a 7 dias. As Definições mostram a data da última cópia.

### Alterado
- **"Guardar cópia" abre a folha de partilha do telemóvel**, quando existe; senão descarrega o ficheiro. Cancelar não conta como cópia feita. Nada sai do telemóvel sem um toque.

### Corrigido
- **Vídeo preto no iPhone com a poupança de energia ligada:** a calibração ficava em "A procurar o disco…" sem fim e cada toque deixava mais um círculo no ecrã. O toque em "Continuar" passa a autorizar o vídeo. Se mesmo assim não houver imagem, aparece "Carregar vídeo" com o que fazer, e até lá não se procura o disco, não se aceitam toques e não se analisa. O mesmo no corte automático, no teste de queda e a meio de uma análise, que continua onde estava.
- **Os fps já não se assumem:** leem-se do próprio ficheiro (MP4 ou MOV) e só se medem a reproduzir quando o ficheiro não os diz. Se não se souberem, a app avisa em vez de usar 30.
- **Com o disco detetado sozinho, um toque no vídeo já não muda o alvo nem o início do corte.** Para mudar há "Não é este" e "Repor alvo".
- **O dia passa a ser o local:** no horário de verão, uma análise entre a meia-noite e a 1h ficava com o dia anterior.

## [0.7.0] - 2026-12-23

Resumo: filtro corrigido, descida ao lado do deslocamento, atualizações e cópias de segurança mais seguras, e a interface revista (ecrãs estreitos, acessibilidade, retoques). Continua em pré-lançamento: só foi validada com poucos vídeos reais, sem encoder nem fita métrica.

**O que muda para quem usa:**
- **Os valores mudam um pouco**, porque o filtro foi corrigido. Guarda primeiro uma cópia de segurança (Definições › Guardar cópia) e depois usa Definições › Recalcular análises antigas. As repetições incluídas ou excluídas à mão mantêm-se.
- **O CSV tem uma coluna nova, `descida_m`**, logo a seguir a `deslocamento_m`: as colunas seguintes avançam uma. Folhas de cálculo que leem por posição têm de ser ajustadas.
- **Guardar uma análise nova já não escreve por cima de uma antiga** que se tinha aberto antes.

**Para passar da 0.6.0:** a 0.6.0 não tem o botão "Atualizar". Abre a app com internet, espera uns segundos, fecha-a por completo e abre-a outra vez. As Definições têm de mostrar v0.7.0.

### Alterado
- **Calibração:** o botão que arranca a análise fica depois do corte e chama-se "Analisar série". Ao pedir para tocar no disco, o vídeo inteiro vem para o ecrã.
- **Nova análise:** "Continuar" está sempre ativo e diz o que falta. Os erros aparecem junto ao campo, que recebe o foco.
- **Tema:** sem escolha guardada, segue o do sistema.
- **Disco de trás:** só aparece depois de acompanhar a barra em movimento. No supino real deixa de aparecer (o que lá aparecia era um disco arrumado no suporte). As medidas não mudam.
- **Filtro (`ALGORITHM_VERSION` 2): o corte real passa a ser o nominal** (6, 8 e 10 Hz; era ~20% mais baixo). Nos vídeos reais a VM e a VMP ficam quase iguais, o pico sobe até 1,7% e a potência de pico até 3,6%. Nos sintéticos de lado o viés negativo da VM desaparece em média (supino −1,4% → +0,4%); de frente a VM sai um pouco mais alta e um caso passa o critério de 5% (falha conhecida, em `docs/RESULTADOS.md`).

### Adicionado
- **Acessibilidade:** contraste do verde e do vermelho, nomes completos nas linhas e em cada "Apagar", corte e linha do tempo com o teclado, estado e progresso anunciados, foco e título em cada ecrã, alvos de 44 px, texto mínimo de 13 px, "reduzir movimento". Testes automáticos com axe nos seis ecrãs e dois temas. Falta ouvir com o VoiceOver.
- **Descida nos Resultados**, ao lado do deslocamento (cartão e tabela), e no CSV (coluna nova `descida_m`, logo depois de `deslocamento_m`: as colunas seguintes avançam uma). Vai do ponto mais alto antes da repetição até ao fundo, e é o valor a comparar com a fita métrica. Não há nos olímpicos. As análises antigas ganham-na ao recalcular. Tocar em "Deslocamento" ou "Descida" explica a diferença.
- **Recalcular análises antigas** (Definições): refaz as análises e os testes de queda guardados com uma versão anterior do cálculo, a partir das trajetórias. As repetições incluídas ou excluídas à mão mantêm-se. Diz quantas mudaram de número de repetições e quantas não deram. Uma análise antiga aberta mostra já os valores novos e deixa guardá-los.

### Corrigido
- **Retoques visuais:** cartões seguidos sempre com 14 px entre eles (Definições, Resultados, Histórico) e o aviso de análise antiga afastado da VMP; "Tentativa falhada" alinhada com "É um teste"; "Treino" já não toca na borda do separador a 320 px; o aviso para deslizar a tabela fala também do deslocamento e da descida, e a seta não fica sozinha.
- **Guardar uma análise nova já não escreve por cima de uma guardada** que se tinha aberto antes.
- **Disco de trás em cima da camisola:** a confirmação fazia-se com a barra parada, e aí qualquer círculo do fundo concorda.
- **Histórico, Treino:** uma série falhada sem repetições deixava "Melhor velocidade" em "—", e a carga máxima contava tentativas falhadas.
- "Voltar" numa análise guardada volta ao ecrã de onde se veio, e não sempre ao Histórico.
- **Ecrãs estreitos e deitados:** Definições e Nova análise cabem a 320 px; os botões do guia ficam sempre à vista; as cargas de referência mostram o mês e a diferença sem scroll lateral; "a verificar" já não tapa "Apagar", nem "tirar"/"pousar" a trajetória.
- **Atualização da app:** a primeira análise depois de uma release podia dar 404, porque a versão nova entrava com a app aberta e apagava os ficheiros da versão em uso. Agora fica à espera: entra ao tocar em **"Nova versão disponível · Atualizar"** (Início, Histórico e Definições, nunca a meio de uma análise) ou ao reabrir a app.
- **"Atualizar análise guardada" já não apaga os avisos "a verificar":** o estado de cada frame, o achatamento do disco e, de frente, a diferença entre os dois discos guardam-se com a análise. Nas análises antigas, que não têm esses dados, ficam os avisos que já tinham, e os Resultados dizem que não há registo dos frames incertos em vez de mostrar 0.
- **Restaurar uma cópia:**
  - Uma cópia com um exercício que a app não conhece é recusada com uma mensagem que diz qual é e o que fazer (antes entrava e rebentava o Início e o Histórico).
  - Entra tudo ou não entra nada (uma só transação).
  - Com o mesmo id fica a versão alterada mais recentemente (antes ganhava sempre a da cópia). A confirmação diz quantas ficam como estão. Os registos passam a ter data de alteração (`alteradaEm`).
- O Início e o Histórico já não rebentam com um registo estranho: não o mostram, dizem quantos são e não os apagam. A cópia de segurança também diz se deixou algum de fora.

### Documentação
- `CLAUDE.md` reescrito (86 linhas): só o que serve em todas as tarefas, com regras de trabalho novas (ir até ao fim num pedido claro, causa antes da correção, subir `ALGORITHM_VERSION`, preferir simplificar).
- `docs/PLANO.md` dividido: as decisões ficam lá, as medições e experiências passam para `docs/RESULTADOS.md`. Medições novas de 2026-12-22: a hipótese do erro de escala não se confirma e o filtro corta mais abaixo do que o nominal.
- `docs/ARQUITETURA.md` descreve a app como está, em vez da proposta inicial.
- Guia das métricas: o que é o deslocamento, e a regra dos 80% de amplitude (dizia metade).

## [0.6.0] - 2026-12-19

Resumo: 1RM sem vídeo e importação de CSV (testes de out–dez); vista de frente nos olímpicos (experimental); robustez a vídeos comprimidos (limiar de arestas do frame inteiro); escala com perspetiva na vista de frente; disco de trás só com vários frames concordantes; restos da revisão da interface e tema escuro.

### Adicionado
- **Vista de frente nos olímpicos (arranque, metida, arremesso), EXPERIMENTAL** (só validada com vídeos sintéticos, nenhum real; de lado continua a ser a vista recomendada):
  - Nova análise: "De frente" com a etiqueta "Experimental" e a linha "de frente não há trajetória da barra; de lado é a vista recomendada nos olímpicos". Câmara lenta obrigatória (120 ou 240 fps): a 60 fps mostra um aviso antes de continuar.
  - Seguimento dos dois discos a alta velocidade: janela de procura proporcional à velocidade esperada (até 3,5 m/s) e aos fps reais; com arrasto usa o centro do borrão e nunca a altura do disco nesse frame para a escala (vem só da calibração); se um disco se perde, segue pelo outro mais o desnível.
  - Resultados: pico, altura máxima da barra (desde o início do puxão), altura da receção, descida para baixo da barra, tempo até ao pico e inclinação no puxão e na receção. Sem trajetória nem desvio horizontal; o cartão da trajetória diz porquê.
  - Guia "Filmar de frente" com a secção dos olímpicos (câmara a 4 m, centrada, à altura da anca, discos inteiros do chão até acima da cabeça, 120 fps).
  - O Histórico avisa se o mesmo exercício tem séries de lado e de frente (nos olímpicos: não se comparam).
  - Testes sintéticos (`tests/synthetic/frontOly.test.ts`): puxão com pico de 2,2 m/s a 120 fps (fator 4), arrasto, aproximação de ±15 cm a 4 m, receção 20 cm abaixo e inclinação de 2 cm: pico +2,5%, altura máxima +2,3%, descida 20,5 cm, inclinação 2,2 cm.
- **1RM sem vídeo** (semanas de testes que não foram filmadas):
  - **Acrescentar resultado sem vídeo** no Histórico › Semanas de testes (atleta, exercício incl. meio agachamento, semana, mês, carga, falhada), com atalho nos Resultados ao marcar "É um teste". Guarda-se como uma análise marcada `semVideo`, sem trajetória nem repetições.
  - **Conta para:** carga máxima e 1RM real da semana, gráfico de evolução (barra tracejada e losango, legenda "sem vídeo"), CSV (nova coluna `sem_video`), cópia de segurança, importação do treinador e comparação com o mês anterior ("novembro: sem vídeo, só carga"). **Não conta para:** perfil carga–velocidade, 1RM estimado, velocidade da repetição máxima, velocidade mínima pessoal, cargas de referência.
  - No Histórico e no Início a linha diz "sem vídeo" em vez da VMP, com o mês; tocar abre um formulário pequeno para corrigir ou apagar (com Apagar/Desfazer), não os Resultados.
  - **Importar CSV** em Definições › Resultados sem vídeo (`atleta;exercicio;semana;mes;carga_kg;falhada`, separador ";", vírgula ou ponto decimal, UTF-8 ou Windows-1252). Aceita os nomes da folha (Agachamento; Meio agachamento ou 1/2 Agachamento; Supino; Arranque; Arremesso; Metida ou Metida ao peito, sem maiúsculas nem acentos); Peso Morto, 1/4 Agachamento e Pull Over ficam ignorados. Cria os atletas e as semanas que faltam, pergunta o mês das semanas sem mês, mostra o resumo e os erros por linha e, com erros, não importa nada. Importar duas vezes não duplica.
  - Testes: `tests/noVideo.test.ts` (o ficheiro real de `docs/dados` dá 16 resultados e 0 erros) e `tests/e2e/noVideo.spec.ts` (importar, evolução out–dez, acrescentar, corrigir, apagar e desfazer, 390×720). Guia "Como fazer uma semana de testes" atualizado.

### Corrigido
- **Revisão da interface (pontos 6, 23–26 e 28 de `docs/design/REVISAO-UI.md`) e tema escuro a 390×720:** o título da calibração do teste de queda deixa de ficar recuado; o (?) ao lado de "Confirma o disco" explica o tracejado azul e o texto encurta; "Não é o da esquerda/direita" lado a lado; o logo a rodar tem folga do vídeo; o campo do diâmetro nas Definições tem a largura do select; os separadores do Histórico chegam ao "Apagar"; o diálogo de apagar mostra a data do teste de queda como o resto; "Saltar" do guia da primeira utilização cabe no ecrã. O e2e guarda uma captura de cada ecrã nos dois temas em `tests/e2e/.tmp/shots`.
- **Disco de trás só com ≥3 frames concordantes:** na calibração o par tem de se confirmar em 5 frames até 0,5 s (vetor e razão estáveis, < 10%); se o disco de trás só aparece mais tarde, aprende-se durante o seguimento (≥3 observações concordantes, com a frente a ter-se movido) e só depois serve para recuperar. Um só frame aceitava círculos do fundo. Ver `docs/PLANO.md`.
- **Perspetiva na vista de frente:** com a barra a aproximar-se da câmara (±15 cm a 4 m) o pico dos olímpicos sintéticos saía +7% acima. A escala passa a variar no tempo a partir da altura dos discos nos frames nítidos (nunca nos com arrasto), suavizada e interpolada; pico +3,3%, altura máxima +3%, descida e inclinação certas. Aplica-se também ao agachamento, meio agachamento e supino de frente (só sintéticos). Ver `docs/PLANO.md`.
- **Seguimento em vídeo comprimido:** o limiar de arestas vinha do recorte à volta do disco (percentil 92, ~280) e não do frame inteiro (~190), e deitava fora o rebordo mole de um vídeo comprimido: 17,6% (cópia 2 Mb/s) e 22,9% (CRF 27) de frames sem confiança no agachamento real passam a 0% e 1,3%; no original, de 4,4% para 0%. Agora o limiar vem do frame inteiro da calibração. Ver `docs/PLANO.md`.
- **A inclinação da vista de frente desalinhava da trajetória** quando o vídeo era cortado no início ou filmado em câmara lenta (usava o tempo do ficheiro em vez do tempo da trajetória). Também na vista de frente de agachamento, meio agachamento e supino.
- Os dois discos de frente passam a usar a mesma escala (a média) quando as alturas medidas diferem menos de 6%: a deteção tem ±2 px de ruído e uma escala diferente em cada disco dava inclinação que não existia.
- O CSV da semana desalinhava uma coluna nas tentativas sem repetições (a_verificar, versão e vista ficavam uma casa à direita).

## [0.5.0] - 2026-12-18

Resumo: meio agachamento como exercício separado, vista de frente (só validada com sintéticos), apagar análises com Desfazer, abrir análises guardadas, revisão da interface a 390 px e a Velo a comportar-se como app no iPhone (modo instalado, toques, lupa, ecrã sempre ligado). Pré-lançamento: nada foi testado no iPhone real nem comparado com encoder.

### Adicionado
- **A Velo comporta-se como uma app no iPhone** (sobretudo instalada no ecrã principal):
  - **Toques:** `touch-action: manipulation` em toda a app (acaba o zoom do duplo toque; o scroll fica) e `none` no vídeo da calibração; sem seleção de texto, lupa nem menu do iOS ao manter premido (`user-select`, `-webkit-touch-callout`, `contextmenu` cancelado no vídeo); sem o realce azul do toque, com feedback `:active` nos botões; estilos `:hover` só com rato (`@media (hover: hover)`); campos com 16 px (o iOS não faz zoom ao focar); `overscroll-behavior: none` (sem elástico nem puxar para recarregar).
  - **Setas de frame:** cada toque avança 1 frame, por mais rápidos (dois toques = 2 frames); manter premido repete aos 400 ms e acelera até 15 frames/s (`src/ui/hold.ts`).
  - **Escolher o disco à mão:** lupa ×2,5 por cima do dedo (vira para baixo junto ao topo) com uma cruz; o ponto fica onde se larga.
  - **Instalada:** manifest `standalone` com cores e ícones, `apple-touch-icon` de 180 px, `apple-mobile-web-app-capable` e barra de estado `black-translucent`, `theme-color` dos dois temas; safe-area em cima e em baixo.
  - **Voltar sem a barra do Safari:** seta no topo nos ecrãs que não são separadores (calibração, análise, resultados) e histórico do browser: o gesto de voltar do iOS leva ao ecrã anterior da app, nunca para fora; a meio da análise pergunta primeiro ("Parar a análise?") e nos Resultados por guardar pergunta "Guardar esta análise?".
  - **Ecrã sempre ligado durante a análise** (Screen Wake Lock, Safari 16.4+): liberta no fim, se der erro, ao sair do ecrã ou ao passar a segundo plano (volta a pedir ao regressar); sem suporte, nada muda.
  - **Guia "Instalar no ecrã principal"** (Definições › Guias), com os passos do iPhone e do Android (`docs/guia/instalar.md`).
  - Testes e2e a 390×844 com toque (`tests/e2e/touch.spec.ts`): dois toques rápidos = +2 frames e `visualViewport.scale` fica 1; manter premido repete e pára ao largar; manter premido no vídeo não cria seleção; manifest standalone; seta de voltar.
- Segunda volta da revisão da interface (pontos 34 a 39 de `docs/design/REVISAO-UI.md`): "Guardada ✓" discreto numa análise aberta, que deixa realçado o separador de onde se veio; "Selecionar" na linha dos separadores do Histórico; intervalo do corte à direita, na linha do título, e o chip "Proposto automaticamente" com espaço; margem do bloco "Fiabilidade da estimativa"; teste e2e de que o Desfazer mantém a ordem e as datas do Início.

### Corrigido
- **Vista de frente já não dá ✓ num vídeo de lado** (revisão da interface, ponto 16): a deteção dos dois discos só aceita um par plausível (mesma altura ±10% do disco, alturas parecidas até 15%, afastados 2 a 5 alturas, cada um com pelo menos 8% da altura do vídeo, com conteúdo entre eles); sem par, pede para tocar nos discos. Testado nos dois vídeos reais (de lado) e nos sintéticos de lado. O limite das alturas (15%) foi apertado depois de o primeiro vídeo real dar um par falso (alturas 58 e 73 px).
- **Velocidade mínima pessoal impossível** (ponto 19): uma repetição máxima com VMP acima de 0,45 m/s (agachamento, meio agachamento) ou 0,35 m/s (supino) não entra na velocidade mínima pessoal; o Histórico explica-o. Os limites são palpites.
- "Desfazer" ao apagar passa de 6 para 8 s.

### Alterado
- **Revisão da interface a 390 px** (`docs/design/REVISAO-UI.md`; estado no fim desse ficheiro): números na fonte principal com algarismos tabulares (sem a DM Mono, que tinha o zero cortado e o espaçamento largo); barra do topo fixa por baixo da barra de estado do iPhone (`env(safe-area-inset-top)`); padding dos cartões do Histórico; as linhas do Início e do Histórico mostram data, carga, VMP e repetições; tabela de métricas com "Rep." fixa, sombra e dica de scroll; corte da série dentro do cartão; rótulos dos gráficos sem sobreposição (rótulos curtos: "tirar"); Definições com os guias em lista e campos alinhados; Resultados com as opções do teste antes do botão Guardar, mês em PT (select) e "Guardado ✓" a secundário; guias sem o "Saltar" fora do ecrã e a abrir no topo; Nova análise com −5 kg, resolução do ficheiro e a vista na "Próxima série".
- **Sair dos Resultados sem guardar pergunta** "Guardar esta análise?" (Guardar / Sair sem guardar; Esc ou fora = ficar).
- O separador **Sprint** deixa de aparecer na navegação até haver sprint.
- O Histórico mantém os detalhes das semanas abertos depois de apagar.
- Testes e2e a 390×720 (claro e escuro) sem scroll horizontal nos ecrãs principais (`tests/e2e/mobile.spec.ts`); `VELO_E2E_PORT` muda a porta do servidor de teste.

### Adicionado
- **Abrir uma análise guardada** (pontos 18 e 20): tocar numa linha do Início ou do Histórico (Treino e tentativas das semanas) abre os Resultados dessa análise, recalculados das amostras guardadas, com Incluir/Excluir e "Atualizar análise guardada" (mantém a semana de testes). As linhas mostram data PT com hora ("18 dez, 16:20"), carga, repetições e melhor VMP; o Início ordena do mais recente. As análises passam a guardar a hora (`guardadaEm`); as antigas mostram só o dia e ordenam por ele.
- Testes de integração do agachamento e do supino também numa cópia comprimida (720p, H.264 a ~2 Mb/s) e, no agachamento, na cópia CRF 27 da revisão.
- **Apagar análises e testes de queda, um a um ou vários** (Histórico: "Apagar" em cada linha e "Selecionar"). A confirmação resume o que se apaga (exercício, carga, data, melhor VMP) e avisa se faz parte de uma semana de testes (o perfil, o 1RM estimado e a velocidade mínima pessoal recalculam-se, porque nunca se guardam: calculam-se das séries); se a semana ficar vazia, pergunta se a apaga também. "Análise apagada · Desfazer" durante 8 s: só depois sai do IndexedDB (se a app fechar antes, a análise fica; sair do ecrã conclui o apagamento). Apaga também a sessão que ficar sem nada. O CSV e a cópia de segurança leem das mesmas lojas, por isso não ficam com referências. O rascunho não guarda ids de análises.
- **Vista de frente** (agachamento, meio agachamento e supino; os olímpicos ficam de lado): escolha "Vista: De lado / De frente" na Nova análise (guardada na série e no CSV, que ganha as colunas `vista` e `inclinacao_max_cm`). A calibração deteta os dois discos de perfil (retângulos altos e estreitos, com o corpo do atleta entre eles) e mostra dois retângulos verdes, com "Não é o da esquerda" e "Não é o da direita"; aviso se as alturas diferem mais de 10%. Cada disco é seguido em separado no worker (NCC + arestas de cima e de baixo), na sua escala (45 cm ÷ altura); a barra é a média dos dois, e se um se perde segue pelo outro mais o desnível medido antes. Resultados sem trajetória nem desvio horizontal, com a **inclinação da barra** (esquerda − direita, em cm, relativa ao início) e o máximo por repetição. Guia "Filmar de frente". **Só validado com sintéticos** (inclinação de ±3 cm, aproximação de ±2%, um disco tapado, compressão forte); sem vídeo real de frente, não se afirma precisão. Limites: modelo retangular (um disco visto quase de lado marca-se à mão), sem ajuda manual no seguimento.
- **Meio agachamento** (`meioAgach`), exercício separado do agachamento em tudo: perfil carga–velocidade, 1RM estimado, velocidade mínima pessoal (referência 0,33 m/s, Conceição et al. 2016; aproximada), semanas de testes, histórico, filtros e CSV. Filtro de 6 Hz, subida mínima 10 cm e 0,3 s (palpites), limite de plausibilidade 55 cm, mesmas regras de tirar/pousar a barra e passos de saída do agachamento. Guia "Meio agachamento: que profundidade" (descer até ~90° de joelho, sempre a mesma), aberto na Nova análise. Testado só com sintéticos (subidas de 35 cm) e e2e; sem vídeo real.

## [0.4.0] - 2026-12-18

### Corrigido
- **Disco vermelho sobre fundo castanho** (primeiro vídeo de ginásio, agachamento de 70 kg): a app não detetava o disco, tomava o miolo escuro por disco (escala 2,4× e 134 cm de deslocamento) e perdia o seguimento. As arestas usam agora também a cor; o disco é o círculo com mais rebordo visível, sem um círculo concêntrico maior à volta; o seguimento fica no disco da frente (o mais perto da previsão), e a previsão usa o tempo. Resultado neste vídeo: disco de 113 px, seguimento sem pedir ajuda, 1 repetição de 65,2 cm, VM 0,51, VMP 0,52 m/s. Ver `docs/PLANO.md`.
- O seguimento pára e pede ajuda depois de 20 frames seguidos sem confiança, em vez de procurar em todos os frames (a análise chegou a 13 s por segundo de vídeo).

### Adicionado
- **Rascunho automático da análise:** os Resultados guardam no IndexedDB (loja `drafts`, base de dados v4) a calibração, as amostras do seguimento e as subidas que incluíste ou excluíste, ao abrir e a cada decisão. Se a página recarregar (HMR do Vite, Safari a descartar o separador), o Início mostra "Recuperar a última análise" e os Resultados abrem com os mesmos números. Apaga-se ao guardar, em "Nova análise"/"Próxima série" e em "Descartar". Limites: só lifts (o teste de queda não tem rascunho), não guarda o vídeo (a análise recuperada não deixa "Rever a calibração") nem os campos de semana de testes, e uma subida mudada depois de guardar não gera rascunho.
- **Calibração:** o círculo verde mostra o que foi detetado, com a indicação de que tem de ser o disco inteiro. **"Não é este"** deixa tocar no rebordo certo (fica o círculo mais forte que passa por aí). Ao marcar o disco à mão, se à volta do centro há um círculo forte e maior (tocou-se no miolo), a app ajusta-se a ele.
- **Dois discos da mesma barra:** ver o disco do outro lado é normal, não há aviso. A calibração deteta os dois (o da frente, o maior e o que tapa o outro, é o alvo e a escala; o de trás só conta pelo arco que fica fora do da frente), guarda o vetor entre os centros e a razão dos raios, e mostra o de trás a tracejado azul, com "Trocar pelo disco de trás". No seguimento, um círculo em cima da posição do de trás nunca é aceite como o da frente; se o da frente está tapado ou com confiança baixa e o de trás se vê, a posição é a dele menos o vetor (estado "recuperada", contada nos Resultados como "recuperados pelo disco de trás"). Com um só disco visível nada muda. O par vê-se nos dois vídeos reais (o de trás a ~50–55% do tamanho da frente). Limites: deteção num só frame, com critérios estritos (na dúvida não há par); o caminho "recuperada pelo disco de trás" só foi exercitado com sintéticos (0 frames nos vídeos reais).
- **Achatamento do disco:** ignora o rebordo do disco de trás e o ajuste da elipse é robusto a pontos soltos (bordo exterior, relevo); no supino real dava um falso "Disco achatado 18%", agora 1,5%.
- Testes de integração com os vídeos reais: agachamento (deslocamento 56–68 cm, VMP 0,42–0,60, par visto) e supino (`tests/integration/supinoReal.test.ts`: 2 repetições, 44–53 cm, sem aviso de achatamento). Saltam sem os vídeos.
- Guia de filmagem: "O mais de lado possível. Não faz mal se vires o disco do outro lado da barra." e "Fica a 2,5–3 m: o disco deve ocupar 1/5 a 1/4 da altura do vídeo".
- Teste de integração com o vídeo real (`tests/integration/agachamentoReal.test.ts`; salta sem o vídeo): a referência do deslocamento passou a ~61 cm (centro do disco seguido à parte), o critério é 56–68 cm e o resultado é 64,8 cm.

### Limitações conhecidas
- Só dois vídeos reais de ginásio (um agachamento com discos vermelhos e um supino com discos amarelos, um atleta cada, câmara quase de lado). Agachamento: 64,8 cm contra uma referência de ~61 cm; supino: 51,1 e 49,7 cm contra ~48 ± 2 cm. A deteção sem ajuda falha em alguns frames com muito movimento.
- O disco de trás deteta-se num só frame, com critérios estritos escolhidos sobre esses dois vídeos; o caminho "recuperada pelo disco de trás" só foi exercitado com sintéticos.
- O rascunho automático só cobre levantamentos (não o teste de queda) e não testa o comportamento do Safari ao descartar o separador.
- Sem comparação com encoder ou células fotoelétricas; sem teste no Safari do iPhone.

## [0.3.0] - 2026-12-18

**Pré-lançamento.** Só validado com vídeos sintéticos e com os dois vídeos reais da 0.2.0; nada com levantamentos reais no ginásio.

### Adicionado
- **1RM real contra estimado** por semana de testes: 1RM real e a velocidade dessa repetição, perfil carga–velocidade dos aquecimentos (só as séries abaixo do 1RM), 1RM estimado, diferença em kg e % e a sua evolução de mês para mês. O guia manda filmar todas as séries da subida de cargas.
- **Semanas de testes:** ao guardar, "É um teste" associa a análise a uma semana (mês e nome propostos, editáveis) e "Tentativa falhada" guarda-a sem contar como máximo. A repetição máxima da semana é a melhor repetição da carga mais alta conseguida.
- **Histórico, vista principal:** evolução entre semanas de testes por atleta e exercício (carga máxima e velocidade da repetição máxima por mês, cargas de referência repetidas entre meses com a diferença, 1RM estimado, tentativas de cada semana). As análises de treino ficam no separador "Treino".
- **Velocidade mínima pessoal:** a da repetição máxima das semanas anteriores substitui a de referência no 1RM estimado; a tabela mostra qual foi usada.
- **Treinador:** a importação junta os atletas pelo id (dois "João" de telemóveis diferentes não se misturam e distinguem-se por uma referência), junta semanas de testes com o mesmo nome e mostra um resumo do que entra por atleta. CSV por semana de testes. Cópia de segurança v2 (as v1 abrem-se na mesma); IndexedDB v3.
- Guia "Como fazer uma semana de testes" (`docs/guia/semana-de-testes.md`, em Definições).
- **Supino com pausa** (até ~3 s parado no peito) conta; **repetição falhada ou parcial** (abaixo de 80% da amplitude das outras) fica "falhada": aparece no gráfico, mas fora da VMP, da perda de velocidade e do perfil carga-velocidade.
- **Câmara na diagonal:** mede o achatamento do disco (ajuste de elipse); acima de 10% os Resultados avisam "filma mais de lado: a escala pode estar errada".
- **"A verificar":** limites por exercício (deslocamento, pico, frames incertos) marcam a análise com o motivo, nos Resultados, no Histórico e no Início.
- **Vídeos 4K:** aviso ao carregar e nota no guia de filmagem (1080p a 60 fps). Medido com um 4K sintético: 1,9 s por segundo de vídeo contra 1,1 s a 640×480.
- **Próxima série** nos Resultados; **carga** com botões −2,5 / +2,5 / +5 kg e a última carga por atleta e exercício como valor inicial.
- Teste e2e **sem rede** (service worker ativo, build servido).
- **Tirar, pousar e ajustar a barra não contam como repetições** (supino e agachamento): uma subida só conta com uma descida mesmo antes (≥ 60%), sobretudo vertical e com amplitude ≥ 50% da mediana. As outras ficam a cinzento nos gráficos, com o motivo e o rótulo ("tirar da barra", "pousar", "ajuste"); tocar numa subida (gráfico ou lista) inclui ou exclui, as métricas e a perda de velocidade recalculam e a escolha guarda-se com a análise. Só testado com vídeos sintéticos; os olímpicos não mudam.
- **Corte automático por defeito** ("Proposto automaticamente"), com o botão "Usar o vídeo inteiro"; se mexeres no corte, nunca mais muda sozinho.
- **Definições:** atletas (acrescentar, renomear, apagar com confirmação e o número de análises que leva), exercício e diâmetro do disco por defeito, estado do armazenamento persistente.
- **Cópia de segurança:** guardar e restaurar um ficheiro JSON com atletas, análises e testes de queda (valida o ficheiro, mostra o que acrescenta e substitui, nunca apaga).
- **Corte automático** do início e do fim da série na calibração (movimento à volta do disco, 0,5 s de margem).
- Os Resultados mostram quanto demorou a análise, por segundo de vídeo, e onde foi o tempo.
- **Testes de robustez:** banco de vídeos sintéticos difíceis (8 variantes em agachamento e supino) e testes ponta a ponta com Playwright, por localhost e por http num IP da rede (contexto não seguro), com job `e2e` no CI.
- **Histórico:** análises guardadas agrupadas por atleta e exercício (filtros por atleta e exercício; testes de queda quando não há filtro), cartões com nº de análises, melhor velocidade e carga máxima, e o gráfico carga–velocidade (melhor VMP por carga, ou pico nos olímpicos) com reta de mínimos quadrados, R² e contagem de inversões. O R² só aparece com 3 cargas diferentes. **Copiar CSV** copia as análises filtradas (se a área de transferência não estiver disponível, mostra o texto para copiar à mão).
- **Guia de filmagem** em 4 ecrãs curtos, mostrado na primeira utilização e que se pode rever em "Mais". O texto está em `docs/guia/*.md` (a mesma fonte servirá ao README da 1.0.0).
- **Explicação das métricas:** tocar em VM, VMP, pico, perda de velocidade, força ou potência nos Resultados abre uma explicação curta (de `docs/guia/metricas.md`).

### Alterado
- Análise mais rápida: o frame seguinte é lido enquanto o worker segue o atual (vídeo real 1080p no Chrome do Mac: 16,6 s → 10,1 s, mesmos resultados).

### Corrigido
- A deteção automática do disco falhava com luz a piscar (faixas de brilho): o limiar de arestas tem agora um piso relativo ao p99,5.
- Marcas do eixo das velocidades com 2 casas quando o passo é 0,25 (0,75 já não aparece como 0,8).

### Limitações conhecidas

- **Sem discos reais no ginásio:** nada foi testado com levantamentos reais, com discos verdadeiros.
- **Limites que são palpites:** os das regras de repetição (tirar/pousar, falhada: 60%, 80%, 50%, 3 cm) e dos avisos ("a verificar", disco achatado: 10%) foram validados só com vídeos sintéticos.
- **VM 1–4% abaixo do valor real** (sintéticos e barra falsa).
- **O pico é sensível ao ruído do seguimento** em vídeo real.
- **Sem comparação com encoder nem com células fotoelétricas.**
- Safari do iPhone, offline instalado, importação de cópias reais de vários telemóveis e o 1RM estimado (velocidade mínima pessoal) por validar.

## [0.2.0] - 2026-12-17

**Pré-lançamento.** O tempo e a escala foram verificados com um teste de queda livre real em câmara lenta (g = 10,06 m/s², +2,6%, num só vídeo), e o seguimento com um vídeo real de uma "barra falsa" (sinal de 70 cm). **Ainda não há testes com levantamentos reais, no ginásio, com discos verdadeiros.**

### Corrigido
- No iPhone, através do servidor de desenvolvimento em http (contexto não seguro), o "Continuar" da Nova análise não fazia nada: `crypto.randomUUID` não existe aí. Os ids vêm agora de `newId()` (`src/storage/id.ts`), que usa `getRandomValues` quando não há `randomUUID`. O acesso a `localStorage` também já não pode partir a app, e `navigator.storage` falha para `false`.
- Erros que escapavam de um botão passam a aparecer no ecrã (aviso global com "Fechar"), e o "Continuar" mostra a mensagem em vez de falhar em silêncio.
- Seguimento do disco invariante à rotação: o disco é seguido pelo contorno circular em cada frame, só perto da posição prevista (`DiscTracker`), com um anel do rebordo como apoio quando o disco está tapado. A confiança baixa quando a posição salta mais do que é plausível (acima de 0,05 raios do disco; acima de 0,25 raios é rejeitada). Com o vídeo real da "barra falsa" (sinal de 70 cm, 60 fps) o seguimento por modelo dava repetições falsas e velocidades de ±3 m/s; agora dá 2 subidas, 68 e 73 cm, VM 0,74 e 0,85 m/s (referência 0,79 e 0,89).
- Segmentação das repetições: duração mínima por subida (por exercício) e junção de subidas separadas por quebras de velocidade com menos de 0,2 s, para que o ruído do seguimento não conte como repetição.
- Calibração: a pega direita do corte já não sai do cartão "Intervalo da série", "Início aqui" e "Fim aqui" ficam dentro do cartão, há espaço em baixo para a barra de navegação (`env(safe-area-inset-bottom)`) e "Mais" deixa de usar o emoji da roda dentada.
- Teste de queda: o modelo de seguimento da bola usa 6 px de raio (o de 12 px recuperava para a mão e dava g ≈ 1 m/s² no vídeo real).

### Adicionado
- Scripts `dev:https` e `preview:https` (`@vitejs/plugin-basic-ssl`, só em desenvolvimento) para testar no iPhone em HTTPS, com certificado autoassinado.
- Teste de queda (validação) na Nova análise: calibração por dois pontos com distância real (por defeito 1,00 m), bola escolhida à mão, resultado com a gravidade medida, o erro face a 9,81 m/s² e o fator de câmara lenta sugerido (1, 2, 4 ou 8). Fica guardado no histórico como teste de queda e aparece no Início.
- Nova análise: pergunta única "Gravado em câmara lenta?" (Não / 120 fps / 240 fps), com a lembrança de que no iPhone a câmara lenta chega a ~30 fps com o tempo esticado (fator 4 ou 8). Por defeito é "Não": não se tenta adivinhar pelos metadados do `.mov`, porque `full-frame-rate-playback-intent = 0` também aparece em vídeos normais de 60 fps do iPhone.
- Teste de integração com o vídeo real da barra falsa (2 subidas, 65–85 cm, VM a menos de 15% da referência) e testes com discos sintéticos a rodar. Salta sem o vídeo ou sem OpenCV.
- Teste de integração com o vídeo real de queda em câmara lenta (g = 10,06 m/s², +2,6%, com fator 8 e 0,891 m). Salta sozinho sem o vídeo (`test-videos/` não está no repositório) ou sem Python com OpenCV.
- Base de dados local passa à versão 2 (loja `drops`); as bases antigas migram sem perder dados.

### Limitações conhecidas

- **Levantamentos reais não validados:** nada foi testado em agachamento, supino ou olímpicos reais, no ginásio, com discos verdadeiros de 45 cm. O seguimento do disco só foi visto com o sinal de 70 cm, e a duração mínima das subidas (`minDur`) e o limiar para juntar subidas são valores por afinar.
- **Sem referência independente:** não há comparação com um encoder linear nem com células fotoelétricas (estas só para o sprint, no próximo mês). A velocidade média do vídeo da barra falsa ficou 4–6% abaixo da referência da demo v1, e a escala é fixa no frame inicial, por isso a aproximação à câmara dá erro.
- **Teste de queda:** só um vídeo real em câmara lenta; com o modelo de 6 px dá +2,6%, mas o erro cresce com o raio do modelo. A câmara lenta é sempre escolhida à mão (Não / 120 / 240 fps).
- **iPhone e Safari:** nada foi verificado no Safari do iPhone. Faltam o layout a 390 px, os tempos de processamento (no Mac, 333 frames de 1080p demoram cerca de 19 s), o offline e o service worker em HTTPS.
- **Por fazer:** Sprint, Histórico, Definições, vista de frente e ícones definitivos.

## [0.1.1] - 2026-12-17

Continua a ser um **pré-lançamento: ainda não foi validada com vídeos reais do iPhone.**

### Alterado

- **Tempo real de cada frame:** depois de cada seek usa-se o `mediaTime` do `requestVideoFrameCallback` em vez do instante nominal k/fps. Vídeos de fps variável (iPhone) deixam de dar velocidades erradas; um frame repetido é ignorado. Teste com um troço a 40 fps no meio de um vídeo a 60.
- **Escala do disco mais exata:** o centro e o raio do disco passam a ser ajustados por um ajuste geométrico (Gauss-Newton) só com contorno forte e radial. No vídeo sintético o diâmetro medido passou de 152 para 151 px (o disco desenhado tem ~151 px na meia intensidade do rebordo) e a VM de 0,50/0,42 para 0,51/0,43 m/s.

## [0.1.0] - 2026-12-17

Primeira versão. **Pré-lançamento: ainda não foi validada com vídeos reais do iPhone.**

### Adicionado

- Fluxo **Nova análise → Calibração → A analisar → Resultados** para agachamento, supino, arranque, metida e arremesso, só a partir de vídeo.
- **Deteção do disco** com autocalibração (diâmetro de 45 cm por defeito) e alvo manual com lupa quando a deteção falha.
- **Seguimento da barra** num Web Worker: previsão do movimento, comparação com o modelo original e o atualizado, frames duvidosos aceites quando batem com a previsão, recuperação numa área maior e confiança registada frame a frame.
- **Métricas por repetição:** VM, VMP, pico de velocidade, deslocamento, força e potência (média e de pico) e perda de velocidade na série. Gráficos da velocidade e da trajetória com dados reais.
- **Histórico local** em IndexedDB (Guardar análise) e lista das últimas análises no Início. Exportação CSV pronta na camada de dados, sem ecrã ainda.
- **Teste de queda livre** (validação do fator de câmara lenta) na camada de análise, sem ecrã ainda.
- App instalável (PWA) e **a funcionar sem rede**, com as fontes incluídas no build.
- Tema claro e escuro; versão da app visível no fundo do Início.
- CI no GitHub (tipos, testes e build) e deploy automático no GitHub Pages.

### Limitações conhecidas

- **Não validada com vídeo real:** os limiares do seguimento e da deteção do disco foram afinados com frames e vídeos sintéticos. O layout em ecrã de telemóvel e os tempos de processamento no iPhone ainda não foram vistos.
- **VM cerca de 5% abaixo do valor real** no pipeline completo com o vídeo sintético (picos certos). A escala pelo disco tem cerca de 1,3% de erro.
- **Os tempos dos frames são nominais** (1/fps); vídeos de fps variável podem dar tempos errados.
- **Câmara lenta do iPhone:** o fator é escolhido à mão e ainda não foi validado com o teste de queda.
- **Por fazer:** Sprint (adiado até o ginásio estar validado), Histórico, Definições, vista de frente e teste de queda na interface.

[Por lançar]: https://github.com/TiagoSampaio05/Velo/compare/v0.7.1...HEAD
[0.7.1]: https://github.com/TiagoSampaio05/Velo/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/TiagoSampaio05/Velo/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/TiagoSampaio05/Velo/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/TiagoSampaio05/Velo/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/TiagoSampaio05/Velo/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/TiagoSampaio05/Velo/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/TiagoSampaio05/Velo/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/TiagoSampaio05/Velo/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/TiagoSampaio05/Velo/releases/tag/v0.1.0
