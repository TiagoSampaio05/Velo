# Velo

App web (PWA) que mede a velocidade, a força e a potência da barra em levantamentos (agachamento, meio agachamento, supino, arranque, metida, arremesso) e a velocidade no sprint, só a partir de vídeos filmados no telemóvel. É para uma equipa de atletismo: cada atleta usa no seu telemóvel e o treinador vê o grupo. O dono do projeto é o Tiago (atleta e estudante de engenharia informática).

## Ler antes de começar

1. `docs/PLANO.md`: o plano completo. Decisões, métricas, protocolo de filmagem, validação, resultados dos testes, fases, riscos.
2. `docs/ARQUITETURA.md`: a arquitetura proposta, com diagramas, modelo de dados e o mapa da demo para os módulos novos.
3. `reference/README.md`: a demo v1 que já funciona e o gerador de vídeos sintéticos.
4. `docs/design/REVISAO-UI.md`: a lista de problemas de interface encontrados no iPhone e no Chrome a 390 px. Marca cada ponto quando o corrigires (✅ e o commit) e não apagues a lista.
5. `docs/dados/`: resultados reais de testes sem vídeo (CSV) e `LEIA-ME.md` com o significado de cada coluna e o que fica de fora.

Os prompts do Tiago são tarefas, não regras. Sempre que um prompt trouxer uma **decisão** (uma regra do domínio, um limite, um valor de referência, uma coisa que a app nunca deve fazer), escreve-a aqui ou no `docs/PLANO.md` no mesmo commit, com a data. O que é só a lista de passos da tarefa fica no CHANGELOG.

## Estado atual

- **Versão 0.6.0 (pré-lançamento, 2026-12-19).** Projeto: Vite + TS strict + Vitest + vite-plugin-pwa (stack confirmada a 2026-12-17). Repo: `TiagoSampaio05/Velo` (público); trabalho na `develop`, `main` é o que vai para o Pages (https://tiagosampaio05.github.io/Velo/).
- **Lógica pura, com testes de resposta conhecida:**
  - `src/analysis`: `signal`, `trajectory`, `lift` (VM, VMP, pico, F, P, perda de velocidade; subidas com duração mínima `minDur` por exercício e junção de subidas separadas por menos de 0,2 s), `dropTest`, `sprint`, `profiles` (carga-velocidade e 1RM).
  - `src/tracking`: `discTracker` (contorno circular local perto da previsão, invariante à rotação, anel do rebordo em `ring` como apoio, confiança que baixa com saltos) é o seguidor dos levantamentos; `manager` (`Tracker` por modelo NCC) segue a bola do teste de queda (modelo de 6 px, o de 12 px falha); `disc` (deteção do disco, `trackDisc` local, autocalibração); `ncc`, `frame`.
  - `src/video` (`timebase`, `source`) e `src/storage` (modelo, CSV, IndexedDB v2 com a loja `drops`, `newId` sem depender de contexto seguro).
- **Interface:** fluxo Nova análise → Calibração → A analisar → Resultados, mais o Início (últimas análises, levantamentos e testes de queda) e Guardar no IndexedDB. Seguimento e deteção do disco num Web Worker; vídeo lido frame a frame por seek. **Teste de queda** na Nova análise: dois pontos com distância real (por defeito 1,00 m), bola à mão, resultado com g, erro face a 9,81 e fator sugerido. A câmara lenta pergunta-se (Não / 120 / 240 fps, por defeito "Não": os metadados do .mov não servem para a detetar, ver `docs/PLANO.md`). Erros de botões aparecem num aviso no ecrã. **Histórico** (por atleta e exercício, gráfico carga-velocidade com reta e R², Copiar CSV), **guia de filmagem** na primeira utilização (revisível em "Mais") e **explicação das métricas** ao tocar nelas nos Resultados (texto em `docs/guia/*.md`, partilhado com o futuro README). **Definições** (atletas, valores por defeito, cópia de segurança JSON) e **corte automático** na calibração (corre sozinho ao detetar o disco; "Proposto automaticamente"). **Apagar análises** (Histórico: por linha e seleção múltipla, "Desfazer" 8 s antes de sair do IndexedDB; `src/storage/remove.ts`; perfis e 1RM calculam-se das séries, não se guardam). **Semanas de testes** (uso principal do Histórico: `src/analysis/testWeeks.ts`, regras em `docs/PLANO.md`; importação do treinador pelo id; guia `docs/guia/semana-de-testes.md`). **Supino e agachamento:** subidas que não são repetições (tirar, passos de saída, ajustes, pousar) ficam "não contadas" (`src/analysis/validity.ts`, regras em `docs/PLANO.md`), o utilizador inclui ou exclui nos Resultados; só validado com sintéticos, olímpicos fora; só o Sprint é marcador "em desenvolvimento".
- **Validado só em condições limitadas** (testes de integração com vídeos reais em `test-videos/`, git-ignored; precisam de `python3` com OpenCV e saltam sem eles):
  - Queda em câmara lenta (iPhone 12, fator 8, 0,891 m): g = 10,06 m/s², +2,6%, fator sugerido 7,9. Um só vídeo.
  - Barra falsa (sinal de 70 cm, 60 fps): 2 subidas, 68 e 73 cm, VM 0,74 e 0,85 m/s (referência 0,79 e 0,89), pico 1,31 e 1,49.
  - Vídeos sintéticos (agachamento e queda).
  - **Um vídeo real de ginásio (2026-12-18):** agachamento de 70 kg, 60 fps, discos vermelhos de 45 cm (`tests/integration/agachamentoReal.test.ts`). Disco de 113 px, seguimento sem pedir ajuda, 1 repetição de 65,2 cm, VM 0,51, VMP 0,52 m/s; a referência medida à parte (±15%) é ~55 cm e VM 0,45–0,5. Deslocamento 64,8 cm contra uma referência de ~61 cm (critério 56–68 cm), VMP 0,52. Só um atleta, uma cor de disco, câmara quase de lado. O disco vermelho sobre fundo castanho exigiu arestas na cor (ver `docs/PLANO.md`).
  - **Nada comparado com encoder ou células fotoelétricas**, nem com mais levantamentos reais.
- **Falta:** mais vídeos reais de ginásio (outras cores de disco, supino, olímpicos; os limites das regras de repetição e dos avisos são palpites, só com sintéticos; VM 1–4% abaixo; pico sensível ao ruído); teste no Safari do iPhone (layout a 390 px, tempos, offline e service worker em HTTPS: `npm run dev:https` / `preview:https`);  vista de frente; ícones definitivos; afinar `minDur`; **vista de frente só validada com sintéticos** (sem vídeo real; ver `docs/PLANO.md`). Sprint adiado até o ginásio estar validado (ver `docs/PLANO.md`).
- Fase atual: entre a 0 e a 1 (ver `docs/PLANO.md`, secção Fases).

### Problemas e pendentes

- **Pouco validado com vídeo real:** limiares do `Tracker` e do `DiscTracker` (0,45 aceitar; salto plausível 0,05 raios, rejeitado a 0,25), deteção do disco (só com discos sintéticos e o sinal de 70 cm), layout a 390 px (o Chrome de teste não deixou mudar a viewport) e tempos de processamento (no Mac, 333 frames de 1080p a 60 fps demoram ~19 s no ecrã e ~13 ms/frame no seguimento; no iPhone vão ser maiores).
- **VM e o cruzamento por zero:** repetido a 2026-12-17 com interpolação e com VM = deslocamento ÷ duração entre cruzamentos: piora (−6% a −10%); ver `docs/PLANO.md`. Não voltar a tentar sem um motivo novo.
- **VM ainda ~3% abaixo no pipeline completo** com o vídeo sintético (VM 0,51 e 0,43 contra 0,526 e 0,435; picos 0,83 e 0,68, certos). Com a trajetória ideal só falta ~1,6%; o resto é ruído do seguimento e 1% da escala (o disco desenhado mede ~151 px, não os 150 nominais do gerador; o detetor dá 151). Cortar a subida pelo cruzamento por zero piora (ver `docs/PLANO.md`).
- **Tempo dos frames:** usa o `mediaTime` real do `requestVideoFrameCallback` (testado com fps variável simulado). Falta confirmar com um vídeo de fps variável real do iPhone, e o Safari pode não devolver o `mediaTime` depois de um seek (nesse caso cai no instante nominal).
- **Câmara lenta do iPhone:** o fator é perguntado ao utilizador (por defeito "Não"; sem deteção automática); falta validar no Safari e com os vídeos de ginásio. O início e o fim do vídeo estão a velocidade normal, o que precisa de um vídeo real.
- **`npm audit`:** aviso moderado em `glob`, dentro do `workbox-build` (só no build). A correção forçada troca de versão do plugin PWA.

## Stack proposta

- Vite + TypeScript (strict), sem framework na interface. Se a interface crescer, discutir com o Tiago antes de introduzir um.
- Vitest para testes.
- PWA (manifest + service worker) para instalar no ecrã principal.
- IndexedDB para o histórico local. Nada de backend até à fase 3.
- Seguimento num Web Worker.

## Como trabalhar neste projeto

- **Falar com o Tiago em português de Portugal.** A interface e os documentos também são em PT-PT. Código, nomes de ficheiros e identificadores em inglês.
- **Passos pequenos e verificáveis.** Antes de uma mudança grande, explicar o plano em poucas linhas e esperar pelo ok.
- **Cada mudança num algoritmo tem um teste com resposta conhecida:** trajetórias ou vídeos sintéticos onde a velocidade certa se calcula à mão. Ver os números de referência abaixo.
- **Nunca afirmar que a app é precisa** sem o teste de validação correspondente (`docs/PLANO.md`, secção Validação). Dizer o que foi testado e em que condições.
- **Registar os resultados dos testes reais** na secção "Resultados dos primeiros testes" de `docs/PLANO.md` (data, condições, resultado). As decisões novas vão para a tabela de decisões do resumo.
- **Testar no iPhone:** `npm run dev -- --host` e abrir no Safari o endereço da rede local (Mac e iPhone na mesma Wi-Fi). Para instalar como PWA é preciso HTTPS: usar GitHub Pages ou um certificado local.

## Prioridades

1. Criar o projeto com a stack (depois de confirmada) e portar as funções da demo para `src/analysis` e `src/tracking/ncc`, com testes que reproduzam os números de referência.
2. ~~Corrigir a VM~~ Feito a 2026-12-17: a causa era a média das amostras (divide por n em vez de n−1 intervalos); a VM é agora deslocamento/tempo. Cortar pelo cruzamento por zero foi medido e **piora** (−9 a −11% no agachamento sintético), por isso mantém-se o limiar de 0,01 m/s. Resta ~1,6% na 1.ª subida sintética (fronteira ~0,02 s antes do início real, por causa do filtro).
3. ~~Robustez do seguimento~~ (lógica feita em `src/tracking/manager`, falta validar com vídeo real):
   - comparar com o modelo original e com o atualizado e ficar com o melhor;
   - aceitar frames duvidosos que batem com a previsão;
   - recuperar sozinho numa área maior antes de pedir ajuda;
   - registar a confiança frame a frame, para diagnóstico.
4. ~~**Deteção do disco**~~ (feita em `src/tracking/disc`, só testada com sintéticos) **Deteção do disco** (contorno circular, centro = ponta da barra) com autocalibração pelo diâmetro (45 cm por defeito). Não depender de autocolantes: não é viável colá-los em todos os discos.
5. Seguir a ponta metálica da manga como alternativa quando o disco estiver tapado. Evitar logótipos, que rodam com o disco.
6. Câmara lenta do iPhone: detetar ou perguntar o fator e validar com o teste de queda. O início e o fim de um vídeo em câmara lenta do iPhone estão a velocidade normal.
7. Resto da fase 1: ecrãs do plano, histórico em IndexedDB, exportação CSV (vista de frente feita a 2026-12-18, só sintético). **Sprint por cones adiado** para depois de o ginásio (supino, agachamento, olímpicos) estar validado.

## Regras do domínio (não mudar sem atualizar o plano)

- Decisões de 2026-12-17 (ver `docs/PLANO.md`): prioridade ao ginásio, sprint adiado; todos os discos do ginásio parecem ser de 45 cm (o valor por defeito da calibração serve); o clube tem células fotoelétricas, mas só no próximo mês, e são para o sprint, por isso a validação do ginásio faz-se por enquanto com o teste de queda e a fita métrica (encoder linear por confirmar).

- Unidades SI. g = 9,81 m/s². y positivo para cima. Massa = massa total da barra (barra + discos), em kg.
- Tempo real = tempo do ficheiro / fator de câmara lenta.
- Filtro: Butterworth passa-baixo de 2.ª ordem, aplicado ida e volta, depois de reamostrar a frequência constante. Corte por defeito: 6 Hz (agachamento, meio agachamento, supino), 8 Hz (olímpicos), 10 Hz (teste de queda), sempre abaixo de 0,3 × fs.
- Velocidade e aceleração por diferenças centrais da posição filtrada.
- Subida (fase concêntrica): velocidade vertical positiva, com deslocamento mínimo por exercício (12 cm agachamento, 10 cm meio agachamento, 8 cm supino, 25 cm arranque, 20 cm metida, 10 cm arremesso).
- VMP: média da velocidade desde o início da subida até ao primeiro instante, depois do pico, em que a aceleração fica abaixo de −g.
- F = m · (g + a); P = F · v. É a força na barra, não a força no chão.
- Perda de velocidade = (melhor VMP − VMP da última repetição) / melhor VMP.
- A repetição máxima de uma semana só entra na velocidade mínima pessoal se a VMP for ≤ 0,45 m/s (agachamento, meio agachamento) ou ≤ 0,35 m/s (supino); acima disso é rápida demais para ser um 1RM real (palpite de 2026-12-18; `MVT_MAX_V` em `testWeeks.ts`).
- Velocidades mínimas para estimar o 1RM (aproximadas, a afinar por atleta): 0,31 m/s agachamento, 0,33 m/s meio agachamento (Conceição et al. 2016), 0,17 m/s supino. O meio agachamento é um exercício separado do agachamento em tudo (perfil, 1RM, MVT pessoal, semanas, histórico, filtros, CSV): nunca misturar.
- **Dois discos da mesma barra (decidido a 2026-12-18):** ver o disco do outro lado da barra é normal e não é erro do utilizador. É quase impossível arranjar o ângulo exato que o esconde. Não há aviso de "câmara não perpendicular" nem texto a pedir para o esconder. O alvo e a escala vêm sempre só do disco da frente, que é o maior e tapa o outro. O de trás só serve de pista: o vetor entre os dois, medido na calibração, ajuda o seguimento quando o da frente está tapado. Tudo o que se mede no disco (raio, cobertura, achatamento) tem de ignorar o contorno do de trás.

## Números de referência para testes

| Caso | Entrada | Resultado esperado | Demo v1 dá |
| --- | --- | --- | --- |
| Agachamento sintético | Subidas de 50 cm em 0,95 s e 1,15 s, perfil cosseno, 60 fps (`reference/gen_squat_video.py`) | Pico 0,827 e 0,683 m/s; VM 0,526 e 0,435 m/s | Pico 0,83 e 0,69; VM 0,50 e 0,42 |
| Queda livre sintética | Queda de 1,2 m filmada a 240 fps e lida a 30 fps (fator 8) | g = 9,81 m/s² com fator 8; fator sugerido 8 quando analisado com fator 1 | 9,81 e 8,0 |
| Agachamento real 70 kg (`test-videos/agachamento-real-70kg-60fps.mov`) | iPhone, 60 fps, dois discos vermelhos, 1 repetição | Deslocamento ~61 cm (centro do disco seguido à parte, ±5%), VMP 0,45–0,55 m/s | — |
| Supino real 55 kg (`test-videos/supino-real-55kg-60fps.mov`) | iPhone, 60 fps, dois discos amarelos sobrepostos, 2 repetições | Deslocamento ~48 cm (±2) por repetição, tirar e pousar não contam, sem aviso de disco achatado | — |

## Limitações do iPhone e do Safari a ter em conta

- `requestVideoFrameCallback` existe no Safari 15.4+. Manter o modo de seek frame a frame como alternativa.
- O vídeo tem de ser `muted` e `playsinline` para tocar sem gesto do utilizador.
- O formato normal do iPhone é HEVC; alguns Android não o abrem.
- Ao escolher um vídeo da galeria, o Safari pode comprimi-lo. Ainda não foi testado se isso afeta a precisão.
- `getImageData` só da região de procura, não do frame inteiro.

## Versões e releases

- **Tudo o que vai para a `main` é uma release:** versão semântica (0.x enquanto não estiver validado com vídeos reais; patch para correções, minor para funcionalidades novas), tag anotada `vX.Y.Z`, entrada no `CHANGELOG.md` e release no GitHub (pré-lançamento enquanto for 0.x e não validado).
- **Nunca fazer merge para a `main` sem pedido do Tiago.** O trabalho corre na `develop`; o CI (job `ci`) corre em push para a `develop` e em pull request para a `main`.
- Passos de uma release: subir a versão em `package.json` (`npm version X.Y.Z --no-git-tag-version`), atualizar o `CHANGELOG.md`, merge da `develop` na `main`, tag anotada, push da `main` e da tag, `gh release create` com as notas do changelog, acompanhar o workflow Deploy e confirmar que a app abre com a versão nova.

## Olímpicos de frente (decidido a 2026-12-18)

- Nos olímpicos (arranque, metida, arremesso) a **vista recomendada é de lado**. De frente é **experimental** até haver vídeo real: etiqueta "Experimental" na Nova análise e nos Resultados, só em câmara lenta (120 ou 240 fps; a 60 fps avisa antes de continuar) e sem trajetória nem desvio horizontal (de frente só há o movimento vertical e a inclinação). Nunca entra em comparações com séries de lado: o Histórico avisa se se misturarem as duas vistas no mesmo exercício. A escala vem só da calibração (disco parado), nunca da altura do disco num frame com arrasto. Métricas e testes: `docs/PLANO.md` (secção "Olímpicos de frente").

## Resultados sem vídeo (decidido a 2026-12-18)

- Semanas de testes sem filmagem: `Series.semVideo` (só carga, sem trajetória nem repetições). Conta para a carga máxima, o 1RM real, a evolução, o CSV, a cópia e a importação do treinador; **nunca** para o perfil carga–velocidade, o 1RM estimado, a velocidade da repetição máxima nem a MVT pessoal (ver `docs/PLANO.md`). Importação de CSV em Definições (`src/storage/noVideo.ts`).

## App no iPhone (decidido a 2026-12-18)

- É para usar **instalada no ecrã principal**: sem barra do Safari, por isso cada ecrã que não é separador tem seta de voltar e o histórico do browser (`navigate` em `src/ui/app.ts`). O gesto de voltar nunca sai da app nem deixa uma análise em curso ou por guardar sem perguntar (`beforeLeave`).
- Nada seleciona texto nem abre menus ao manter premido (exceto inputs); `touch-action: manipulation` em tudo e `none` no vídeo; `:hover` só em `@media (hover: hover)`; inputs com 16 px. As setas de frame dão 1 frame por toque e repetem ao manter premido (`src/ui/hold.ts`). O ecrã fica ligado durante a análise (`src/ui/wakeLock.ts`).
- Só testado em Chromium com toque emulado: falta o iPhone real.

## O que não fazer

- Não enviar vídeos para nenhum servidor.
- Não criar backend nem contas antes da fase 3.
- Não mudar definições de métricas sem atualizar `docs/PLANO.md` e este ficheiro.
- Não tornar o autocolante obrigatório.

## Comandos

- `npm run dev -- --host`: servidor de desenvolvimento acessível no iPhone (mesma Wi-Fi).
- `npm run build`: typecheck + build + service worker (`dist/`).
- **No ginásio testa-se com `npm run build && npm run preview -- --host`** (sem HMR: o `npm run dev` recarrega a página sozinho a cada gravação e perde a análise em curso). Mesmo assim os Resultados guardam um rascunho no IndexedDB (loja `drafts`) e o Início oferece "Recuperar a última análise"; apaga-se ao guardar ou ao descartar.
- `npm run dev:https`: igual, mas em HTTPS com certificado autoassinado (contexto seguro no iPhone: `crypto.randomUUID`, `navigator.storage`). O Safari avisa do certificado; o service worker pode não registar sem o certificado confiado. `npm run preview:https` serve o build.
- `npm test`: Vitest (`tests/**/*.test.ts`). `npm run typecheck`: só o tsc.
  - `tests/synthetic/` é o banco de vídeos sintéticos difíceis (TypeScript puro, sem vídeos nem Python, corre no CI): `render.ts` gera os frames com velocidade conhecida (variantes em `VARIANTS`), `measure.ts` corre o caminho da app (deteção do disco, `DiscTracker`, `analyseLift`), `suite.ts` aplica os critérios (repetições, VM e pico a menos de 5%, deslocamento a menos de 2 cm). Uma variante conhecida a falhar entra em `KNOWN_FAILING` (com a razão no `docs/PLANO.md`), nunca com o critério afrouxado. Para ver os números: `npx vitest run tests/synthetic --disable-console-intercept`.
- `npm run test:e2e`: Playwright (Chromium headless) sobre o build servido em `vite preview` (porta 4173); corre o fluxo completo por localhost e pelo IP da rede em http (contexto não seguro). Precisa de `npx playwright install chromium` uma vez (o ffmpeg que vem com ele gera o vídeo de teste). No CI é o job `e2e`. Os vídeos gerados ficam em `tests/e2e/.tmp/` (git-ignored).
- Deploy (GitHub Pages): `BASE=/Velo/ npm run build`. A app instalada no iPhone funciona offline, sem o PC.
- **Se um Deploy falhar, nunca voltar a correr o run inteiro** (cria um 2.º artefacto `github-pages` no mesmo run e o `deploy-pages` recusa). O `deploy.yml` tem dois jobs (`build` e `deploy`): repetem-se só os jobs falhados (`gh run rerun <id> --failed`, seguro porque só repete o deploy) ou lança-se um run novo com `gh workflow run Deploy --ref main`.
