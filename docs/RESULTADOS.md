# Resultados e experiências

O caderno de laboratório da Velo: o que se mediu, em que condições, o que falhou e porquê. As decisões que saíram daqui estão no [`PLANO.md`](PLANO.md). Entradas novas no topo, com data; as antigas não se reescrevem: se uma conclusão mudar, acrescenta-se uma entrada nova e anota-se a antiga.

## Margem do 1RM estimado: simulação (2026-12-29)

1RM real de 100 kg, velocidade = 0,31 + 0,015 · (100 − carga) m/s, ruído normal de 0,04 m/s por carga, 20 000 semanas simuladas (`tests/analysis/profiles.test.ts`). **Só simulação:** o ruído de 0,04 m/s e o declive são suposições, e a velocidade mínima é a certa.

| Cargas (kg) | Margem mediana | O 1RM real cai dentro | "Pouco fiável" |
| --- | --- | --- | --- |
| 40 / 55 / 70 / 80 | ± 6,5 kg | 92% | 7% |
| 70 / 75 / 80 | ± 17,7 kg | 89% | 83% |

Nos 17% em que 70/75/80 passa por fiável, o ruído inclinou a reta e a margem saiu curta demais: três cargas juntas podem enganar também na margem.

## Vídeo preto no iPhone: a poupança de energia (2026-12-29)

**Sintoma** (iPhone, 0.7.0, supino real): calibração com o vídeo preto, "A procurar o disco…" sem fim, e cada toque deixava mais um círculo e mais lupas no ecrã.

**Causa, confirmada no iPhone a 2026-12-29:** com o modo de poupança de energia ligado o vídeo fica preto; desligado, o mesmo vídeo abre e analisa bem. Nesse modo o iOS recusa o `play()` fora de um toque, mesmo sem som, e o vídeo não chega a ter um frame descodificado. A app escondia-o em três sítios:

- `seek()` desenhava sem ver se havia frame e, ao fim de 3 s sem `seeked`, seguia como se tivesse corrido bem.
- `render()` não limpava o canvas: sem imagem por baixo, as sobreposições acumulavam-se.
- `detectFps()` assumia 30 fps se o `play()` falhasse. Num ficheiro de ~60 fps, a VM do supino passava de 0,70 para 0,73 m/s.

**Correção:** o toque em "Continuar" (ou em "Carregar vídeo") faz `play()` e `pause()` antes de qualquer `await`, o que autoriza aquele vídeo; um seek só tem sucesso com um frame mesmo desenhado (canvas opaco), senão tenta outra vez e falha com uma mensagem; os fps leem-se do ficheiro (`stts`, `ctts` e `elst` do `moov`), sem reproduzir.

**Verificado:** em Chromium, a imitar o iOS (`tests/e2e/noFrame.spec.ts`; com o código da 0.7.0 falhavam 4 dos 5 testes que então havia). Os fps lidos dos 8 ficheiros reais são os que se mediam (60, e 30 na queda em câmara lenta). Os dois vídeos de ginásio, convertidos para VP9 e analisados na app 0.7.0 e na nova, dão os mesmos valores em todas as colunas. `ALGORITHM_VERSION` não sobe. **Falta confirmar no iPhone com a poupança de energia ligada.**

**Atenção na câmara lenta do iPhone:** as durações do `stts` alternam (80, 240 e 320 em 2400 por segundo) porque a ordem no ficheiro não é a de apresentação. Só com o `ctts` saem os 30 fps certos.

## Disco de trás: confirmava-se com a barra parada (2026-12-22)

**Causa.** A calibração confirmava o par nos primeiros 0,5 s, em 5 frames, e a barra está quase sempre parada nesse intervalo. Parado, qualquer círculo do fundo mantém o vetor e a razão dos raios: concordar em 3 frames não prova nada. O seguimento já exigia que a frente se movesse 0,3 raios; a calibração não.

**Medido** nas 21 variantes do agachamento, da cópia CRF 27 e do supino (JPEG de qualidade 8 a 40, 360 a 1280 px de lado):

| O que ficava confirmado | Vetor (px) | Razão dos raios | O que é na imagem |
| --- | --- | --- | --- |
| Cerca de 5 cópias do agachamento | (−9 a −12, +69 a +72) | 0,48 a 0,51 | A camisola vermelha |
| Agachamento original | (+55, +68) | 0,49 | Um disco arrumado no suporte |
| Supino original | (+32, +91) | 0,39 | Um disco vermelho arrumado no suporte: não mexe quando a barra mexe |

Os dois testes de integração exigiam, no original, que o par fosse visto: estavam a exigir um falso positivo. Passam a exigir que não haja par. Corrige também a entrada de 2026-12-18, que lia estes pares como o disco do outro lado.

**Correção.** A mesma exigência nos dois sítios (`movedPair`): ≥3 observações concordantes **e** a frente movida ≥0,3 raios entre elas. A calibração procura até 1,2 s depois do início do corte e nada aparece a tracejado antes de confirmado.

**Depois:** nenhum par falso nos vídeos reais nem nas cópias. A medida do disco da frente não muda (r 56,4 px no agachamento e 78,1 no supino). Deslocamento de 63,7 cm no agachamento, 51,2 e 49,8 no supino, com 0 recuperações pelo disco de trás. `ALGORITHM_VERSION` não sobe: o cálculo a partir da trajetória é o mesmo.

**Limite.** O disco de trás verdadeiro do supino (−49, +69; 0,55) também não se confirma: está mais longe da câmara, anda na imagem cerca de 0,55 vezes o que anda o da frente, e o vetor entre os dois muda. O modelo de vetor constante só serve com pouca perspetiva. Nos vídeos reais a recuperação pelo disco de trás nunca foi usada: é candidata a sair.

## Descida nos Resultados (2026-12-22)

A app mostra a descida: do ponto mais alto antes da repetição (desde o fim da subida anterior, ou o início do vídeo) até ao fundo. É a mesma conta que a regra "descida antes" já fazia.

| | Deslocamento (cm) | Descida (cm) |
| --- | --- | --- |
| Agachamento 70 kg (e a cópia 2 Mb/s) | 63,8 | 58,2 |
| Agachamento, cópia CRF 27 | 63,5 | 58,2 |
| Supino 55 kg, rep. 1 / 2 | 51,2 / 49,8 | 48,7 / 51,6 |
| Supino, cópia 2 Mb/s, rep. 1 / 2 | 51,0 / 49,7 | 48,5 / 51,5 |

- **Agachamento: 58,2 e não os 56,9 da secção de baixo.** Esses eram de pé, já parado, até ao fundo; o ponto mais alto antes da descida fica 1,3 cm acima. Conta para a fita, com critério de 2 cm: medir a barra com o atleta de pé e direito, e ver o gráfico se a diferença passar 1 cm.
- **A partir da 2.ª repetição** parte do ponto mais alto da subida anterior, por isso inclui o que a barra passou acima da altura de pé. A 1.ª é a melhor para comparar com a fita. Mas se os passos de saída levantarem a barra, conta desde o topo do último: no sintético com passos de 4 cm dá 54 em vez de 50.
- **Sintéticos de lado:** nos outros casos a menos de 1 cm do valor certo (0 a 0,9; os 0,9 são os da escala com dois discos, iguais no deslocamento). A suite exige menos de 2 cm. Real: sem fita, só estes dois vídeos.

## Filtro corrigido na app: antes e depois (2026-12-22, `ALGORITHM_VERSION` 2)

O corte real das duas passagens passa a ser o nominal (6, 8 e 10 Hz). Cada passagem desenha-se com `fc ÷ 0,802`, dividindo a frequência já corrigida da transformação bilinear, `tan(π·fc/fs)`, e não os Hz: a 60 fps é quase igual, mas a 30 fps dividir os Hz dava 9,0 Hz em vez de 8 e 10,4 em vez de 9, acima do limite de 0,3 × fs. Entre as duas formas, nos vídeos reais VM, VMP e pico mudam menos de 0,2%; nos sintéticos a VM chega a mudar 2% (0,429 contra 0,437 m/s), por a fronteira da subida saltar um frame. Testado com senos em `signal.test.ts` (−3 dB no nominal a 30, 60 e 200 fps).

Medido sobre os mesmos trajetos, guardados uma vez e analisados com o filtro antigo e o novo.

**Vídeos reais** (sem referência de velocidade: mostra quanto muda, não quem tem razão):

| Vídeo | VM (m/s) | VMP (m/s) | Pico (m/s) | Potência de pico (W) |
| --- | --- | --- | --- | --- |
| Agachamento 70 kg | 0,510 → 0,510 | 0,514 → 0,514 | 1,207 → 1,227 | 1057 → 1095 |
| Agachamento, cópia 2 Mb/s | 0,496 → 0,497 | 0,500 → 0,500 | 1,175 → 1,185 | 988 → 1001 |
| Agachamento, cópia CRF 27 | 0,514 → 0,515 | 0,516 → 0,516 | 1,203 → 1,222 | 1048 → 1079 |
| Supino 55 kg, rep. 1 | 0,697 → 0,698 | 0,715 → 0,716 | 1,120 → 1,124 | 688 → 694 |
| Supino 55 kg, rep. 2 | 0,523 → 0,524 | 0,523 → 0,524 | 0,774 → 0,775 | 427 → 428 |
| Supino, cópia 2 Mb/s, rep. 1 | 0,695 → 0,696 | 0,706 → 0,707 | 1,097 → 1,098 | 672 → 675 |
| Supino, cópia 2 Mb/s, rep. 2 | 0,522 → 0,523 | 0,522 → 0,523 | 0,762 → 0,764 | 421 → 425 |
| Barra falsa, subida 1 | 0,730 → 0,718 | 0,730 → 0,718 | 1,192 → 1,194 | 263 → 270 |
| Barra falsa, subida 2 | 0,862 → 0,862 | 0,862 → 0,862 | 1,469 → 1,470 | 312 → 312 |

Deslocamento: muda 0,1 cm ou menos. Queda real: g 10,065 → 10,067 m/s² (o ajuste usa a posição por filtrar; só muda a janela).

**Sintéticos, erro face ao valor certo** (mínimo a máximo, e média; todas as variantes):

| | VM antes | VM depois | Pico antes | Pico depois | Mudança da VMP (média) |
| --- | --- | --- | --- | --- | --- |
| Agachamento, de lado (34 subidas) | −1,8 a +0,3 (−1,0) | −1,7 a +2,8 (+0,8) | −0,3 a +1,8 (+0,4) | −0,3 a +1,8 (+0,4) | +1,8% |
| Meio agachamento, de lado (34) | −3,8 a +0,1 (−1,3) | −2,0 a +1,7 (+0,5) | −0,2 a +2,3 (+0,4) | −0,2 a +2,6 (+0,4) | +1,8% |
| Supino, de lado (34) | −3,9 a +1,7 (−1,4) | −2,0 a +1,7 (+0,4) | −0,3 a +1,9 (+0,4) | −0,3 a +1,9 (+0,4) | +1,9% |
| Agachamento, de frente (10) | −0,1 a +3,5 (+1,0) | +0,1 a **+5,0** (+1,7) | +1,0 a +3,2 (+1,8) | +1,3 a +3,2 (+1,9) | +0,7% |
| Meio agachamento, de frente (10) | −0,3 a +3,3 (+0,8) | −0,3 a +5,0 (+1,2) | +0,7 a +3,3 (+1,8) | +0,8 a +3,5 (+1,8) | +0,4% |
| Supino, de frente (10) | −2,3 a +1,8 (+0,4) | −0,4 a +3,4 (+1,2) | +1,2 a +2,4 (+1,7) | +1,1 a +2,3 (+1,7) | +0,8% |
| Olímpicos, de frente (4 por exercício, o mesmo movimento) | −0,7 a +3,3 (+0,6) | −0,7 a +4,4 (+1,1) | −0,6 a +3,3 (+1,6) | −0,4 a +3,5 (+1,7) | +0,5% |

A VMP não tem valor certo calculado nos sintéticos, por isso só se mostra quanto mudou. De lado o viés negativo da VM desaparece em média e o erro máximo baixa de 3,9% para 2,8%. De frente, onde a VM já saía a mais, **piora** um pouco. Em nenhum caso mudaram as subidas detetadas nem as que contam.

**Falha conhecida:** agachamento de frente com aproximação de ±2%, 2.ª repetição: VM +5,03% (era +3,5%), fora do critério de 5%. São dois erros que já existiam e se somam: o deslocamento sai 2% acima (a escala muda com a aproximação e a correção de perspetiva não a apanha toda) e a subida dura 3% menos do que devia (o limiar de 0,01 m/s no início e no fim). O filtro antigo alongava a subida e tapava parte disto. O critério não se afrouxou: só essa verificação está em `KNOWN_FAILING` (`front.test.ts`), e o teste avisa quando deixar de falhar.

## Comparação com medições à parte: a hipótese do erro de escala não se confirma (2026-12-22)

Desde 2026-12-18 assumia-se que o deslocamento saía ~4–6% acima do real por a escala estar errada (o círculo do disco um pouco por dentro do rebordo). Verificado nos dois vídeos reais, com o código da 0.6.0:

- **O círculo está no rebordo de fora.** Desenhado sobre os frames originais (1080p), em 4 instantes de cada vídeo, coincide com a borda do disco, também no fundo do agachamento. A escala não é a causa.
- **No agachamento comparavam-se duas coisas diferentes.** O "Deslocamento" vai do fundo ao ponto mais alto da subida; a referência (~61 cm) era de pé → fundo.

| Agachamento 70 kg, mesma análise | cm |
| --- | --- |
| Fundo → ponto mais alto (o "Deslocamento" dos Resultados) | 63,7 |
| Fundo → de pé, já parado, no fim | 60,0 |
| De pé → fundo (a descida: é isto que a fita mede) | 56,9 |

- **No supino** a subida dá 51,1 e 49,8 cm e a descida 48,7 e 51,6 cm, contra ~48 ± 2 medidos à parte: a diferença cabe quase toda no erro da referência.
- **O disco muda de tamanho durante a série** (agachamento: raio 57 px de pé, 54 no fundo; supino: menos de 3%), porque se afasta da câmara. A escala é fixa, a do primeiro frame. Corrigi-la frame a frame muda a descida do agachamento em 1,4 cm e as do supino em menos de 1 cm: não explica a diferença e não é urgente.

**Conclusão:** não mexer na escala. A fita decide, comparada com a **descida**, repetição a repetição.

## Filtro: o corte real é mais baixo do que o nominal (2026-12-22)

> **Corrigido no mesmo dia:** já está na app, ver "Filtro corrigido na app", em cima.

O Butterworth passa duas vezes (ida e volta) e cada passagem atenua: com 6 Hz nominais o corte real (−3 dB) é **4,9 Hz**; com 8 Hz, 6,5; com 10 Hz, 8,3 (medido com senos em `filtfilt`). A correção habitual é desenhar o filtro com `fc ÷ 0,802`. Experiência, sem mexer na app:

| | Corte atual | Corrigido (7,48 Hz) |
| --- | --- | --- |
| VM, sintéticos de agachamento e supino (4 variantes, 2 subidas) | −3,9% a 0,0% | −2,0% a +1,6% |
| Pico, sintéticos | −0,3% a +0,1% | −0,3% a +0,2% |
| Agachamento real: VMP / pico / potência de pico | 0,514 / 1,209 / 1066 W | 0,515 / 1,229 / 1103 W |
| Supino real, rep. 1: VMP / pico / potência de pico | 0,716 / 1,120 / 687 W | 0,717 / 1,124 / 694 W |

O viés "conhecido" da VM (−1 a −4%) vem em grande parte daqui, e não só das fronteiras da subida. **Ainda não está na app** (proposta de 2026-12-22): ao entrar, sobe `ALGORITHM_VERSION`.

## Erro de escala assumido (2026-12-18)

> **Ultrapassado a 2026-12-22:** ver "a hipótese do erro de escala não se confirma", em cima.

Nos dois vídeos reais o deslocamento da app sai **~4–6% acima** da referência medida à parte: agachamento 64,8 cm contra ~61 cm, supino 51,1 e 49,7 cm contra ~48 cm. Sai sempre a mais, por isso aponta para a escala: o círculo do disco ficaria um pouco por dentro do rebordo de fora. Se for isso, as velocidades e a potência também estão ~5% altas. As referências são estimativas (±5%), por isso **ainda não é um bug confirmado**: fica assumido e não se mexe na escala até haver medição com fita.

**Validação marcada para terça, 2026-12-22:** fita na altura da barra (agachamento de pé e no fundo; supino nos suportes, braços esticados e no peito) e a mesma série gravada. Se confirmar, corrige-se a escala e apertam-se os intervalos dos testes de integração.

## Vídeo comprimido: porque se perdia o seguimento (2026-12-18, parte 1 da robustez)

**Sintoma:** agachamento real com 17,6% de frames sem confiança na cópia 720p H.264 (~2 Mb/s), 22,9% na cópia CRF 27 da revisão (`test-videos/agachamento-real-70kg-crf27-720p.mp4`, ~0,4 Mb/s) e 4,4% no original. Tiras de PNG dos frames sem confiança (fora do git) com o círculo previsto e o encontrado: **a previsão estava sempre em cima do disco** (a azul, a 2–4 px do centro certo); o seguimento não se perdeu para a camisola vermelha, perdeu a *confiança*. Os frames eram "duvidosos" com cobertura de 16/36 = 0,444, mesmo abaixo do 0,45 de aceitação, e seis duvidosos seguidos esgotam `maxDoubtful` e dão "sem medida".

**Causa (medida):** com o círculo certo (centro do original) a cobertura do contorno dava ~0,9 no original e ~0,8 na CRF 27, mas o seguimento só a via a 0,4–0,5. O `edgeField` do seguimento corre **sobre um recorte** à volta da previsão, e o limiar de arestas é o percentil 92 do recorte: num recorte dominado pelo disco, a pessoa e a estante o limiar sobe para ~280, contra ~190 no frame inteiro (~177 na CRF 27). O rebordo vermelho sobre castanho, já mole, ficava abaixo de 0,8 × limiar. Não era falta de contorno nem a camisola.

**O que não era a causa (testado):** desfocar o frame antes das arestas (1 e 2 passagens 3×3) fazia aparecer o par nas cópias mas o seguimento pedia ajuda aos ~1,8 s (97–108) em todos os vídeos, original incluído; afinar o círculo ajustado por busca local de cobertura máxima (±3 px) dava 14→5 no original mas não mexia nas cópias (4 px de centro eram o limiar, não o círculo). O anel do rebordo, tirado do frame 0, dá NCC 0,0–0,2 no centro certo mesmo no original (o disco entra na sombra): não serve de apoio nestes vídeos.

**Correção:** o limiar vem do **frame inteiro da calibração** (`DiscTracker.start` calcula-o uma vez; `edgeField(f, thrRef)` e `trackPair`), mantendo o piso de 8 e 12% do p99,5 do recorte. Acompanha o desfoque e a compressão do próprio vídeo. Resultado no agachamento real: frames sem confiança **0 / 0 / 4 (1,3%)** no original / cópia 2 Mb/s / cópia CRF 27 (antes 14 / 56 / 73 de 319); deslocamento 63,7 / 63,7 / 63,5 cm, VMP 0,51 / 0,50 / 0,52 m/s (antes 64,8 / 64,9 cm, VMP 0,52). Supino real e queda real sem diferenças (0 sem confiança, 51,1 e 49,7 cm). Sintéticos e testes unitários iguais. Não toquei nos limiares do `DiscTracker` (0,45; 0,3; 0,25).

**Ainda por ver:** um só atleta, discos vermelhos, câmara de lado; nunca um vídeo real com a pessoa de camisola vermelha a roubar o seguimento (a cópia da revisão não reproduz o caso do disco de trás na camisola) nem outras cores de disco.

## Cópia comprimida dos vídeos reais (2026-12-18)

Os testes de integração do agachamento e do supino correm também numa cópia comprimida (720p, H.264 a ~2 Mb/s, pelo codificador do macOS; `scripts/compress_copy.py`; o ffmpeg do Playwright só escreve VP9 e não lê HEVC). **Supino:** igual ao original (par visto, 0 frames sem confiança, 50,9 e 49,6 cm). **Agachamento:** VMP 0,53 e 64,9 cm (como no original), sem pedir ajuda, mas **17,6% de frames sem confiança** (21 sem medida) contra 4,4% no original, e o par de discos já não se vê no frame 0. O critério de 10% manteve-se e estava marcado como "conhecido a falhar" na cópia comprimida; **já não está** (ver a secção acima: 0 frames sem confiança). A cópia CRF 27 da revisão está agora nos testes e o seguimento não se perde (o disco de trás na camisola não se reproduziu: o seguimento nunca saiu do disco).
**Pares nos originais (frame 0):** agachamento, disco da frente r 56 px e "disco de trás" r 28 px (50%) a (+55, +68) px, sobre o que parece o disco do lado de lá da barra, parcialmente tapado, junto à estante da direita; supino, o disco amarelo de trás (r 43, 55%) por baixo do da frente, meio tapado pelo braço. Tentei exigir um miolo (anel concêntrico a 20–60% do raio) no de trás: rejeitava o par real do agachamento e os sintéticos, por isso não ficou; sem o caso falhado reproduzido não há como validar outro critério.

## Disco de trás confirmado em vários frames (2026-12-18, parte 3 da robustez)

**Problema:** o par (disco do outro lado da barra) vinha de **um só frame** da calibração e o seguimento recuperava para ele quando o da frente estava tapado. Nos vídeos reais um só frame dá "discos de trás" que não são consistentes: no agachamento real a procura perto do disco da frente devolve, frame a frame, círculos de raio ~0,5 em (+55,+68), (−65,+60), (+66,−65), (+31,−68): ao longo do vídeo mudam de lado (há discos arrumados ao fundo e o rebordo da estante); no supino, o par do frame 0 (−49,+69; 0,55) não é o que se vê a seguir (+32,+91; 0,39). Ou seja, **o par do frame 0 dos dois vídeos reais pode ser um círculo do fundo** e não temos o terreno para o saber.

**Regra** (`src/tracking/pair.ts`): o par só se aceita se **≥3 observações** concordarem no vetor (desvio < 10% do comprimento, piso de 3 px) e na razão dos raios (< 10%), pela mediana delas.
- **Calibração:** o par do frame escolhido tem de se confirmar em 5 frames seguidos (0,1 a 0,5 s; `pairAt` no worker, o disco da frente reajustado em cada um). O par do 1.º frame fica à vista (a tracejado) enquanto confirma, e desaparece se não se confirmar. Sem par num frame, não se procura nos outros.
- **A seguir:** sem par, o `DiscTracker` procura o de trás perto do da frente (procura leve num recorte, 1 em cada 6 frames bons, no máximo 20 tentativas, ~0,1 s cada no Mac) e só o adota com ≥3 observações concordantes e **com a frente movida ≥0,3 raios entre elas** (um círculo parado do fundo concordaria sempre). Só depois disso serve para recuperar.

**Resultado:** sintéticos: todos os com `twin` veem o par com vetor <4 px e razão <0,04; novo "o de trás só aparece a meio da série" (a partir de 1,2 s) → sem par na calibração e par aprendido a seguir com vetor/razão certos; nenhum sintético sem segundo disco passa a ter par, nem na calibração nem a seguir. Real: agachamento original e supino (original e cópia) **confirmam** o par nos 5 frames; as cópias do agachamento nunca o viram num frame e continuam sem par (nem aprendem nenhum a seguir). Nos vídeos reais a aprendizagem a seguir **nunca adotou nada** (os círculos do fundo não concordam), o que é o desejado mas **não foi validada com um disco de trás real que apareça tarde**: só com sintéticos. Custo: a suite sintética do agachamento passou de ~165 s para ~260 s (procura do par a seguir em clipes sem segundo disco).

## Perspetiva na vista de frente (2026-12-18, parte 2 da robustez)

**Problema:** com a barra a aproximar-se da câmara (±15 cm a 4 m: discos ±3,75% maiores) as posições em px crescem com eles e a escala da calibração (disco parado) dava um pico +7% acima nos olímpicos sintéticos (e erro na altura máxima de 5 cm).

**Modelo** (`src/tracking/perspective.ts`): câmara estenopeica nivelada, eixo ótico a meio do frame. Altura real `Y = Yc + (yc − y)·0,45/h(t)`, logo `z = s·((yc − y)/k(t) − (yc − y0))` com `k(t) = h(t)/h0`. `k` vem da altura dos discos medida pelas arestas **só em frames nítidos** (sem arrasto, bem seguidos; `hl`/`hr` do `TrackSample`, médios dos dois discos), com a altura de referência medida da mesma maneira no 1.º frame; ajusta-se uma reta aos frames nítidos a ±8 frames (uma média simples enviesava as pontas) e interpola-se linearmente nos frames com arrasto, onde a altura nunca se usa (um teste confirma que esses frames não têm altura). Limitado a [0,85; 1,18]; sem frames nítidos, k = 1. Aplica-se no fim do seguimento a todas as vistas de frente (`processing.ts`), incluindo agachamento, meio agachamento e supino.

**Resultado nos sintéticos:** o puxão com perspetiva a sério dá pico 2,27 (esperado 2,20, **+3,3%**, antes +7,2%), altura máxima 113,3 cm (110), descida 20,5 cm, inclinação 2,1 e 2,35 cm; já cumpre o critério de 5% e deixou de estar em `test.fails`. Os sintéticos sem aproximação mudaram pouco (supino de frente, 2.ª repetição: VM 0,408 → 0,401, −1,7%; pico 0,641 → 0,639; o resto a menos de 1%), dentro dos mesmos critérios. A variante "aproximação ±2%" (só o tamanho dos discos, sem mudar as posições: fisicamente incoerente) também passa.

**Limites:** o erro que fica (+1,9% já na variante base) é o viés da altura do disco (~2 px, contorno escuro do rebordo) e não da perspetiva. Só validado com sintéticos; num vídeo real a hipótese do eixo ótico a meio e da câmara nivelada não foi testada.

## Dois discos da mesma barra: implementação e resultados (2026-12-18)

- **Calibração:** `findDisc` devolve o da frente (alvo e escala) e, se se vir, o de trás em `back`. O de trás só conta pelo arco que fica fora do da frente (o da frente tapa-o onde se sobrepõem): raio 40–105% do da frente, centro a menos de 1,8 raios, pelo menos 18 dos 36 setores fora e 45% deles (mínimo 8) com contorno; entre vários, a maior fração, e um anel interior do mesmo disco perde para o círculo maior concêntrico. Nos vídeos reais o de trás é **muito mais pequeno** que o da frente (≈50% na agachada, ≈55% no supino: câmara perto e fora do eixo), não os 3–10% que se supunha; o intervalo 85–105% inicial não via nenhum. Guarda-se o vetor entre centros e a razão (`flow.pair`). O ecrã mostra o de trás a tracejado azul, com "Trocar pelo disco de trás".
- **Seguimento:** um círculo em cima de (previsão + vetor) nunca é aceite como o da frente; com o da frente tapado ou com confiança baixa e o de trás com cobertura ≥0,6 fora do da frente, a medida é a posição dele menos o vetor (estado `recovered`, `TrackSample.back`).
- **Achatamento:** `discFlattening` aceita o disco de trás e ignora as direções em que o rebordo dele cai na faixa de procura (0,7–1,3 raios). Além disso o ajuste da elipse passou a ser robusto: o disco amarelo do supino tem um bordo exterior (a 1,10 raios) e relevo (0,75–0,89) que davam, em ~⅓ das direções, um raio 10% fora, e o ajuste dava um falso 18%. Agora parte dos pontos a menos de 5% da mediana e alarga aos que ficam a menos de 4% da elipse. Os testes de elipses de 0 a 25% continuam a dar erro < 2 pontos. Com o par visto ou não o ganho veio sobretudo do ajuste robusto; ignorar o de trás está testado só com sintéticos.
- **Sintéticos** (`VARIANTS`, `twin`): sobreposição parcial (trás 7% menor), sem sobreposição (10% menor, a 1,6 raios), quase todo escondido (3% menor, deslocado 0,23 raios; não se exige vê-lo) e frente tapada durante alguns frames. Passam todos, no agachamento e no supino. Nenhum tem o de trás a 50%: os reais é que o têm.
- **Agachamento real** (`tests/integration/agachamentoReal.test.ts`): par visto no frame 0, achatamento 2,7%, 319 frames, 6 sem medida, 4,4% sem confiança, 1 repetição de 64,8 cm (referência ~61 cm, intervalo 56–68), VM 0,52, VMP 0,52. 0 frames recuperados pelo disco de trás.
- **Supino real** (`tests/integration/supinoReal.test.ts`): disco r 78 px, par visto, achatamento 1,5%, 0% sem confiança, 2 repetições de 51,1 e 49,7 cm (referência ~48 ± 2, intervalo do teste 44–53: a 1.ª fica 3 cm acima da referência), VM 0,70 e 0,52, VMP 0,71 e 0,52, pico 1,12 e 0,78 m/s. 3 subidas: tirar da barra (10,7 cm, não conta) e as 2 repetições. O vídeo acaba sem pousar a barra, por isso não há "pousar".
- **Nunca se exercitou com vídeo real o caminho "recuperada pelo disco de trás"** (0 frames em ambos), só com sintéticos.
- **Por fazer:** confirmar o par em vários frames (hoje é um só frame, e o fundo tem círculos: os critérios são estritos e na dúvida não há par); aprender o par durante o seguimento quando o segundo disco só se vê mais tarde.

## Primeiro vídeo de ginásio: agachamento, 70 kg (2026-12-18)

`test-videos/agachamento-real-70kg-60fps.mov` (git-ignored): iPhone, 1920×1080, 59,94 fps, 319 frames, 1 repetição, barra de 20 kg e dois discos vermelhos de 45 cm, câmara quase de lado. Referência medida à parte: deslocamento ~61 cm (±5%, seguindo o centro do disco por template; a primeira estimativa, ~55 cm, vinha de uma caixa de cor que misturava a camisola vermelha e o disco de trás), VM ~0,45–0,55 m/s, descida a ~−1 m/s. A versão em desenvolvimento a 2026-12-18 deu 64 cm, VMP 0,51 m/s, 3 de 315 frames com confiança baixa.

**Antes (0.3.0):** não detetava o disco, 228 de 229 frames com confiança baixa, 13 s por segundo de vídeo, deslocamento de 134 cm e VMP de 1,06 m/s. Causas, pela ordem em que se encontraram:

1. **Rebordo invisível no cinzento.** O disco vermelho sobre o fundo castanho quase não tem contraste de luminância, mas tem muito na cor: nas arestas em R−G e B−(R+G)/2 o rebordo e o anel do miolo aparecem limpos. As arestas passaram a usar o canal (cinzento ou cor) mais forte em cada pixel (`edgeField`).
2. **Escala.** Com o rebordo fraco, ganhava o miolo escuro (~40% do diâmetro): escala 2,4× e 134 cm. O disco é agora o círculo com mais rebordo visível (cobertura² × raio) e rejeita-se um círculo com outro concêntrico maior e forte (cobertura ≥ 60%) à volta. Os candidatos saem por banda de raio (os círculos pequenos do fundo tinham mais votos do que o rebordo e afogavam-no).
3. **Cobertura.** O limiar de 2× a aresta rejeitava o rebordo desfocado pelo movimento (a descer a ~1 m/s o arco de cima e o de baixo ficam fracos): 99% dos frames com confiança baixa, mesmo com o disco certo. Passou a 0,8×, mas cada setor só conta com pixels de contorno em 40% do seu arco (com o limiar baixo bastava um pixel de ruído por setor e a cobertura dava 1).
4. **Disco do outro lado da barra.** A partir de ~1,5 s aparece deslocado ~20–30 px e o detetor passava para ele. No seguimento fica o círculo mais perto da previsão, com um custo pela falta de contorno; um círculo que bate com a previsão aceita-se com menos contorno (30%), e um salto de mais de 0,12 raios deixa de ser "duvidoso" e passa a falha. A previsão passou a usar o tempo (velocidade em px/s dos dois últimos pontos aceites): depois de uma falha, a velocidade "por amostra" duplicava e a previsão ia muito para lá do disco.
5. **Desempenho.** Pára e pede ajuda depois de 20 frames seguidos sem confiança (antes só depois de 12 falhas seguidas, e os frames duvidosos repunham a conta). Sem recuperações em cadeia: ~40–55 ms por frame no seguimento, em Node.

**Depois:** disco de 113 px de diâmetro (r 56,4 px, cobertura 0,94, a deteção global acerta em quase todos os frames sem ajuda), seguimento sem pedir ajuda, 12 frames sem medida e 26 sem confiança de 319 (8,2%), 1 repetição: **deslocamento 65,2 cm, VM 0,51, VMP 0,52, pico 1,21 m/s.** Testes em `tests/integration/agachamentoReal.test.ts` (salta sem o vídeo) e, com a resposta conhecida, `tests/tracking/realDisc.test.ts`.

**O que não passa:** o critério de deslocamento 45–65 cm falha por 0,2 cm (65,2). Não se afrouxou. O seguimento acompanha o disco: as imagens mostram que no fim da subida a barra sobe ~14 px (~5,6 cm) acima da altura em que o atleta fica de pé e volta a descer, e esse sobressalto conta para o deslocamento da subida (de ~248 px em baixo a ~84 px em cima, 163 px × 3,99 mm/px). Entre versões do seguimento o valor variou 64,2–65,2 cm, por isso a margem é menor do que o ruído do método. Se a referência de ~55 cm (±15%, até 63) estiver certa, falta ~2 cm: não se sabe se é a referência ou a escala (um disco de 45 cm tomado como 113 px).

**Limites:** um só vídeo, um só atleta, um só disco vermelho, câmara quase de lado. O aviso "câmara não perpendicular" foi retirado a 2026-12-18 (ver a decisão dos dois discos). A deteção global, sem ajuda, falha nos frames com mais movimento (r 64–82 px nos frames 100, 110 e 310). Sem encoder nem células fotoelétricas.

## Banco de vídeos sintéticos difíceis (2026-12-17)

Gerador em TypeScript (`tests/synthetic/`, corre no CI): agachamento (2 subidas de 50 cm, 0,95 s e 1,15 s) e supino (2 de 40 cm, 0,8 s e 1,0 s), 60 fps, disco de 45 cm = 150 px, com a resposta calculada à mão (VM = D/T, pico = D·π/2T). Variantes: base, logótipo e furos a rodar, desfocagem de movimento, luz a piscar, mão a tapar ~1/4 do disco (9 frames por subida), compressão forte (DCT 8×8, qualidade ~10), câmara a 2,5° e outro disco parado perto. **Todas as 16 passam** os critérios (repetições certas, VM e pico a menos de 5%, deslocamento a menos de 2 cm, sem pedir ajuda), sem afrouxar nenhum. O que se aprendeu:

- **Luz a piscar partia a deteção automática do disco** (faixas suaves e coerentes passavam o percentil de gradiente e afogavam os votos do rebordo): corrigido com um piso de 12% do p99,5 no limiar das arestas. Fica fraco: a deteção global ainda falha em alguns frames desta variante (1 de 8 frames medidos, com amplitude de 30%); o seguimento, que procura só perto da previsão, não é afetado. A calibração usa o 1.º frame, por isso há risco de o utilizador ter de tocar no disco.
- **Dois discos iguais:** a deteção automática apanha o parado (empate). O utilizador tem de tocar no disco certo; o teste emula esse toque sem erro. Não se tenta escolher sozinho.
- **VM sistematicamente baixa:** 1–4% abaixo do valor certo (supino, subida de 0,8 s: −3,8%), por causa do filtro de 6 Hz e do limiar de 0,01 m/s no início e no fim; é o viés já conhecido da VM, e o pico sai certo (±1,5%). Está perto do limite de 5%: subidas mais curtas e rápidas vão passá-lo.
- A mão a tapar 1/4 do disco **não** altera a medição: o ajuste de círculo continua a ver ~70% do contorno. Oclusões maiores ou à frente do rebordo superior não foram testadas.
- São vídeos sintéticos: o fundo é ruído suave, o disco é liso e a luz é uniforme. Não substituem o ginásio.

Testes ponta a ponta (Playwright, Chromium headless, `npm run test:e2e`): o mesmo fluxo completo, com um vídeo sintético, por localhost e pelo IP da rede em http. Reintroduzir `crypto.randomUUID` direto faz o teste em http falhar. Limite: o Chromium não é o Safari do iPhone (WebKit, HEVC, layout a 390 px, tempos).

## Viés da VM: fronteiras pelo cruzamento por zero (2026-12-17)

Repetida a experiência com o banco sintético (16 casos, 2 subidas cada) e o vídeo real da barra falsa. Erro da VM face ao valor certo (D/T), no pipeline completo (`VELO_EXPERIMENTS=1 npx vitest run tests/synthetic/vmBias`):

| Fronteiras da subida | Agachamento (8 variantes × 2 subidas) | Supino (8 × 2) | Barra falsa real (VM, m/s) |
| --- | --- | --- | --- |
| **Atual**: v acima de 0,01 m/s | −1,7% a 0,0% | −3,9% a 0,0% | 0,741 e 0,848 |
| **A**: cruzamento por zero, índices inteiros | −9,5% a −6,7% | −5,7% a −3,1% | 0,741 e 0,832 |
| **B**: cruzamento por zero, interpolado, VM = deslocamento ÷ duração entre os dois cruzamentos | −10,3% a −8,5% | −7,7% a −5,8% | 0,724 e 0,818 |
| C (extra): v cruza 5% do pico, interpolado | +1,5% a +2,5% | +0,9% a +1,9% | 0,761 e 0,903 |

- **O cruzamento por zero piora, com ou sem interpolação** (o mesmo que já se tinha medido). A causa: o filtro de 6 Hz espalha a velocidade ~0,03 s para cada lado, e o início de uma subida em cosseno é muito lento (v ≈ 0 durante uns frames). O zero do sinal filtrado cai a meio da pausa, antes do início real: a duração sai 0,95 → 1,06 s (+11%) e a VM desce na mesma proporção. Com a trajetória ideal e sem ruído acontece o mesmo; não é ruído do seguimento.
- Nenhuma das duas variantes pedidas entrou no código. A VM continua `deslocamento ÷ tempo` com o limiar de 0,01 m/s (−4% a 0% no banco sintético).
- A opção C (fronteira a uma fração do pico) fica centrada em 0 com uma fração de ~3%: C2 dá −1% a −3% e C5 +1% a +2,5% (sinal trocado), mas só se mediu no sintético e num vídeo real sem verdade de terreno. Fica por decidir se compensa trocar um limiar absoluto por um relativo ao pico antes de haver vídeos de ginásio com encoder.

## Seguimento em frame reduzido (2026-12-17)

Ideia: seguir o disco num frame reduzido (~130 px de diâmetro) e converter as coordenadas de volta ao tamanho real, sem mudar a escala dos resultados. Critério: só fica se VM, pico e deslocamento mudarem menos de 1%. **Não passou e não entrou na app.** O código da experiência está em `tests/synthetic/scaledTracker.ts` (`VELO_EXPERIMENTS=1 npx vitest run tests/synthetic/scaleCompare`).

- **Banco sintético** (disco de 150 px, fator 0,87 → 130 px): mudança máxima de 0,16% em VM, pico e deslocamento (passa), mas o seguimento fica **mais lento** (614 contra 537 ms por segundo de vídeo): reduzir o frame custa quase o que poupa. A 0,5× (75 px) o seguimento fica 58% mais rápido (228 ms/s), mas os discos com logótipo mudam a VM em 3% a 8% e o pico em 0,7% a 2,5%.
- **Vídeo real da barra falsa** (disco de 175 px, 333 frames, Mac): tempo de seguimento e mudança do pico, por fator:

| Fator (diâmetro) | ms de seguimento por s de vídeo | VM rep. 1 / 2 | Pico rep. 1 / 2 | Deslocamento rep. 1 / 2 |
| --- | --- | --- | --- | --- |
| 1 (175 px) | 783 | referência | referência | referência |
| 0,9 (158 px) | 862 | +0,1% / +0,4% | −6,0% / +0,5% | +0,1% / +0,4% |
| 0,857 (150 px) | 770 | +0,3% / +0,5% | −7,2% / +1,7% | +0,3% / +0,5% |
| 0,8 (140 px) | 675 | +0,3% / −0,1% | +0,9% / −1,7% | +0,3% / −0,1% |
| 0,74 (130 px) | 575 | +0,5% / +1,9% | −0,1% / +5,8% | +0,5% / 0,0% |
| 0,6 (105 px) | 387 | +0,7% / +2,0% | −8,2% / +1,1% | +0,7% / +0,1% |

- VM e deslocamento mexem menos de 1% na maior parte dos fatores, mas **o pico muda 1% a 8%, sem relação com o fator**: perturbações de décimas de píxel no seguimento chegam para o mexer. Isto diz algo sobre o pico em vídeo real: é sensível ao ruído do seguimento, mais do que a VM (no banco sintético, sem esse ruído, o pico era certo). Fica por medir quanto varia o pico entre duas análises do mesmo vídeo com ruído de seguimento diferente.
- A 60 fps e discos de ~150 px o seguimento (13 ms por frame no Mac) já não é o passo mais lento: ler o vídeo (~29 ms) é. Reduzir o frame só ajuda se no iPhone o seguimento passar a ser o gargalo; os Resultados mostram agora o tempo por segundo de vídeo e onde vai, para o saber.

**Ainda por testar:** o agachamento e os olímpicos reais, o sprint, o seguimento sem autocolante e a comparação com um encoder ou células fotoelétricas.

## Resultados dos primeiros testes

A demo (reference/demo-v1.html) funcionou bem no supino filmado no iPhone em velocidade normal. O único problema foi o marcador perder-se de vez em quando, sem nenhuma mudança visível no vídeo. A câmara lenta ainda não foi testada.

| Teste | Condições | Resultado |
| --- | --- | --- |
| Vídeo simulado de agachamento | Velocidades conhecidas à partida, 60 fps | Picos certos (0,83 e 0,69 m/s); velocidade média cerca de 5% abaixo do valor real |
| Reprodução em TypeScript (`src/analysis`), agachamento sintético | Trajetória sintética, 60 fps, subidas de 0,95 s e 1,15 s | Pico dentro de 0,01 m/s. VM com média das amostras: 0,509 e 0,429 (esperado 0,526 e 0,435). VM = deslocamento/tempo: 0,518 e 0,435. Cortar pelo cruzamento por zero: 0,469 e 0,395 (pior) |
| Supino real | iPhone, de lado, velocidade normal, com autocolante | Resultados com sentido; marcador perdido de vez em quando, sem causa aparente |
| Queda livre (2026-12-17) | iPhone, vídeo normal a 60 fps (enviado por WhatsApp, 720×1280), bola de ~0,9 m junto a uma porta, calibração com 3 folhas A4 ao alto (89,1 cm), demo v1 | Calibração manual na demo: g = 10,20 m/s² (+4%), velocidade no impacto 4,03 m/s, fator de câmara lenta sugerido 1,0 (tempo certo). Medição independente (bordas das folhas detetadas automaticamente + ajuste de parábola): g ≈ 9,7–9,8 m/s² (cerca de −1%). A diferença vem da precisão do toque na calibração |
| Queda livre em câmara lenta (2026-12-17) | iPhone 12, câmara lenta enviada pela app Claude (ficheiro .mov HEVC 1920×1080, 14,4 s, frames a 1/30 s: a câmara lenta chega "esticada" a 30 fps), mesmo cenário e calibração (89,1 cm), demo v1 | Com fator 8× (240 fps lido a 30): g = 9,90 m/s² (+0,9%), velocidade no impacto 4,06 m/s, fator sugerido 8,0. A câmara lenta funciona desde que o fator esteja certo; sem ele as velocidades saem 8 vezes mais baixas |
| Barra falsa: sinal de trânsito redondo de 70 cm movido à mão (2026-12-17) | iPhone 12, 60 fps normal, de lado, `test-videos/barra-falsa-sinal-60fps.mov`. O sinal roda ligeiramente ao mexer | **Velo 0.1.0** (deteção do disco + NCC): disco 175 px (≈ certo), mas 6 "repetições" de 14 cm, velocidade a oscilar ±2 m/s e "0 frames com confiança baixa": seguimento a saltar. **Demo v1, alvo = centro do sinal:** 5 repetições, também a saltar (a faixa branca central roda e engana o NCC). **Demo v1, alvo = autocolante do sinal:** 2 subidas (≈2,1 s e ≈5,1 s), deslocamento 73 e 77 cm, VM 0,79 e 0,89 m/s, pico 1,30 e 1,61 m/s, curva limpa; é a referência para este vídeo. Conclusão: o seguimento tem de ser invariante à rotação e detetar quando salta |
| Queda livre em câmara lenta, pipeline da app (2026-12-17) | Mesmo vídeo (`test-videos/queda-camara-lenta.mov`), fator 8, 0,891 m entre as bordas das folhas (y ≈ 1002 e 1620 px de 1920), bola escolhida à mão no frame antes da largada, seguimento (`Tracker`) + `analyseDrop` em teste de integração (`tests/integration/dropReal.test.ts`, vídeo reduzido a 405×720 como na app) | **Raio do modelo 12 px (por defeito): falhou** (recupera para a mão, g = 1,1 m/s²). Raio 5, 7 e 9: g = 10,00, 10,07 e 10,25 m/s² (+2,0%, +2,6%, +4,5%), fator sugerido 7,9. Com 6 px (valor usado no teste de queda): g = 10,06 (+2,6%), fator sugerido 7,90. Dentro dos 5%, mas é um só vídeo e o erro cresce com o raio do modelo; a demo v1 deu +0,9%. |
| Barra falsa, Velo com seguimento pelo contorno do disco (2026-12-17) | Mesmo vídeo; `DiscTracker` (círculo local perto da previsão + anel de apoio), escala pelo diâmetro de 70 cm detetado (176 px, 3,99 mm/px), agachamento, `tests/integration/barraFalsa.test.ts` e fluxo completo no Chrome | **2 subidas** (≈ 1,7–2,7 s e 4,6–5,5 s), deslocamento 68 e 73 cm (ref. 73 e 77), VM 0,74 e 0,85 m/s (ref. 0,79 e 0,89: −6% e −4%), pico 1,31 e 1,49 m/s (ref. 1,30 e 1,61), 0–1 frames de confiança baixa em 334. O seguimento por modelo (NCC) com a mesma segmentação dá 3 "repetições" de 47, 24 e 65 cm e velocidades de −2,6 a +3,3 m/s. O raio aparente do sinal varia 88 → 94 px (aproxima-se da câmara) e a escala fica fixa no frame inicial, o que explica parte do défice de deslocamento. Só um vídeo, sem instrumento de referência |

**Causas prováveis do marcador perdido:**

- **Arrastamento (motion blur):** em vídeo normal (30 fps) o autocolante fica esborratado na parte rápida da subida e deixa de se parecer com o modelo guardado.
- **Limite demasiado rígido:** a demo desiste quando a semelhança desce abaixo de 0,45, mesmo que o ponto esteja onde se esperava.
- **Modelo a desviar-se:** a demo atualiza a imagem do marcador ao longo do vídeo e pequenos erros acumulam-se.
- **Luz LED do ginásio:** algumas lâmpadas piscam e criam faixas de brilho que mudam de frame para frame.

**Autocolante não é viável:** não dá para colar autocolantes em todos os discos usados. Decisão: na versão a sério, detetar o disco inteiro (contorno circular, centro = ponta da barra), o que também calibra sozinho pelos 45 cm; seguir a ponta metálica da manga como alternativa quando o disco estiver tapado. Evitar logótipos, que rodam com o disco.

**Correções a fazer:**

- Comparar sempre com o modelo original e com o atualizado, e ficar com o melhor dos dois.
- Aceitar um frame duvidoso quando a posição bate com a trajetória prevista, em vez de parar logo.
- Antes de pedir ajuda, procurar sozinho numa área maior durante alguns frames.
- Guardar a semelhança frame a frame, para perceber onde e porquê se perde.
- Recomendar gravação a 60 fps, que reduz o arrastamento e não traz o problema dos tempos da câmara lenta.
- ~~Corrigir o desvio de cerca de 5% na velocidade média cortando pelo cruzamento por zero~~ Feito de outra forma (2026-12-17): ver a tabela abaixo.

**Lição do teste de queda:** com vídeo normal a 60 fps, o tempo está certo; o erro dominante é a calibração manual com o dedo. No vídeo reduzido da demo (~400 px de largura), errar ~11 px no total dos dois toques dá 4% de erro na escala. Num disco de 45 cm o mesmo erro de toque pesa o dobro. Consequências:

- A deteção automática do disco é prioritária (confirma a decisão de não depender de toques).
- Quando a calibração for manual, deixar afinar cada ponto com a imagem ampliada à resolução original antes de confirmar, e mostrar a distância medida em px.
- Câmara lenta do iPhone: o ficheiro chega a 30 fps com o tempo esticado (fator 8 para 240 fps, 4 para 120 fps). A app tem de saber o fator: perguntar ao utilizador ao escolher o vídeo. Atenção: `com.apple.quicktime.full-frame-rate-playback-intent = 0` também aparece em vídeos normais de 60 fps do iPhone 12, por isso **não serve** para detetar câmara lenta; se se tentar detetar sozinho, usar outros indícios (por exemplo, a taxa de captura nos metadados) e confirmar sempre com o utilizador. A queda tem de cair na parte lenta do vídeo (o início e o fim estão a velocidade normal).
- Os vídeos de teste não devem passar pelo WhatsApp (recomprime e converte câmara lenta em velocidade normal): usar AirDrop ou a app Ficheiros.
