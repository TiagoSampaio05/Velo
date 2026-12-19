# Plano da app de VBT e sprint

Atualizado a 2026-12-17. Cópia do plano em https://claude.ai/artifact/2GF6pQ2ASbKohKHeS3yTzE, com as decisões tomadas depois.

## Resumo

A app mede a velocidade, a força e a potência da barra, e a velocidade no sprint, só a partir de vídeos gravados no telemóvel, sem sensores nem hardware extra. É uma app web que corre em iPhone e Android e analisa os vídeos no próprio telemóvel. O primeiro passo é um protótipo só com agachamento, para provar que o seguimento da barra é fiável antes de avançar para os outros exercícios.

| Decisão | Escolha |
| --- | --- |
| Plataforma | App web (Safari ou Chrome), que pode ficar no ecrã principal como uma app (PWA) |
| Telemóvel de teste | iPhone, com câmara lenta |
| Forma de medir | Só vídeo |
| Exercícios | Agachamento, meio agachamento, supino, arranque, metida, arremesso e sprint |
| Quem usa | Cada atleta no seu telemóvel e o treinador |
| Histórico | Sim, por atleta; serve também para validar se as velocidades fazem sentido |
| Tripé | Opcional: basta o telemóvel estar completamente parado |
| Prioridade | Ginásio primeiro (supino, agachamento, olímpicos). Sprint adiado para depois de o ginásio estar validado (decidido a 2026-12-17) |
| Discos | Todos os discos do ginásio parecem ser de 45 cm |
| Referência | O clube tem células fotoelétricas, mas só disponíveis no próximo mês |
| Marcador | Sem autocolante obrigatório: detetar o disco inteiro, com a ponta da barra como alternativa (ver "Resultados dos primeiros testes") |
| Início e fim de cada subida (VM) | Fica o limiar de 0,01 m/s (decidido a 2026-12-17). O cruzamento por zero piora a VM em 4% a 10%. Uma fronteira relativa ao pico (~3%) só se decide com vídeos do ginásio ou um encoder |
| Seguimento em frame reduzido | Não entra (2026-12-17): mudou o pico em 1% a 8% no vídeo real, ver "Seguimento em frame reduzido" |
| Meio agachamento (2026-12-18) | Exercício à parte do agachamento (`meioAgach`): fc 6 Hz, subida mínima 10 cm, duração mínima 0,3 s (palpites), velocidade mínima do 1RM 0,33 m/s (Conceição et al. 2016: 1RM com VMP 0,33 ± 0,05 no meio agachamento, 0,29 no completo; aproximado, a afinar por atleta), limite de plausibilidade 55 cm. Mesmas regras de tirar/pousar e passos de saída. Nunca se mistura com o agachamento. Só validado com sintéticos (subidas de 35 cm), nenhum vídeo real |
| Rebordo do disco (2026-12-18) | As arestas usam também a cor (R−G e B−(R+G)/2), com o canal mais forte por pixel; o disco é o círculo com mais contorno visível (cobertura² × raio) sem um círculo concêntrico maior e forte à volta; no seguimento fica o círculo mais perto da previsão (o disco da frente). Ver "Primeiro vídeo de ginásio" |

## Utilizadores e plataforma

Cada atleta analisa as suas séries no seu telemóvel, e o treinador vê o grupo todo. Para o treinador ver os dados dos atletas, os resultados têm de passar por um servidor, por isso a partilha só entra na fase 3. Na demo, cada telemóvel guarda o seu histórico e exporta para CSV.

| Perfil | O que faz |
| --- | --- |
| Atleta | Grava, analisa e guarda as suas séries e sprints; vê o seu histórico |
| Treinador | Analisa vídeos de qualquer atleta; vê e compara o grupo; exporta resultados |

- **App web, não nativa:** funciona em iPhone e Android com o mesmo código e não precisa da App Store nem da Play Store.
- **Os vídeos ficam no telemóvel:** a análise corre localmente e só os números (métricas e trajetória da barra) são guardados ou partilhados.
- **Dados pessoais:** antes da fase 3, combinar com o clube como se obtém o consentimento dos atletas. Se houver atletas menores, também o dos encarregados de educação.

## Exercícios e métricas

A app só mede a posição da barra (ou do atleta) ao longo do tempo. Tudo o resto vem daí: velocidade e aceleração por derivação, força e potência pela física. Para isso é preciso saber a massa total da barra.

| Exercício | Vista | fps | Métricas principais |
| --- | --- | --- | --- |
| Agachamento | Lado ou frente (implementado a 2026-12-18, só sintético) | 60 | VM, VMP, pico de velocidade, perda de velocidade na série |
| Meio agachamento | Lado ou frente (idem) | 60 | As do agachamento. Exercício separado: perfil carga–velocidade, 1RM estimado, velocidade mínima pessoal, semanas de testes, histórico, filtros e CSV próprios (decidido a 2026-12-18) |
| Supino | Lado ou frente (idem) | 60 | VM, VMP, pico de velocidade, perda de velocidade na série |
| Arranque | Lado (frente sem trajetória) | 120 | Pico de velocidade, altura máxima da barra, trajetória |
| Metida | Lado (frente sem trajetória) | 120 | Pico de velocidade, altura máxima da barra, trajetória |
| Arremesso | Lado (frente sem trajetória) | 120 | As da metida, mais o pico de velocidade na impulsão do arremesso |
| Sprint | Lado, câmara fixa | 120 a 240 | Tempos parciais, velocidade por segmento, velocidade máxima |

**O que cada métrica quer dizer:**

- **VM (velocidade média):** média da velocidade em toda a fase de subida.
- **VMP (velocidade média propulsiva):** média só na parte da subida em que o atleta ainda empurra a barra, ou seja, enquanto a aceleração é maior que −g. Num supino leve, a barra no fim já sobe por inércia; a VMP não conta essa parte e por isso é melhor para comparar cargas.
- **Pico de velocidade:** a velocidade máxima da repetição. É a métrica-chave nos olímpicos.
- **Perda de velocidade na série:** quanto caiu a velocidade da melhor repetição para a última, em %. É um indicador de fadiga.
- **Força e potência:** média na fase propulsiva e valor de pico.

**Fórmulas** (m = massa da barra em kg, g = 9,81 m/s², a = aceleração vertical, v = velocidade vertical):

```
F = m · (g + a)
P = F · v
```

A força calculada assim é a que o atleta aplica na barra, não a força no chão (que incluiria o peso do corpo). Serve para comparar o atleta consigo próprio e com colegas, não para comparar com plataformas de forças.

**Funcionalidades da fase 3:**

- **Perfil carga-velocidade e 1RM estimado:** com 3 a 5 cargas diferentes, a app ajusta uma reta da VM em função da carga. O 1RM é a carga em que essa reta chega à velocidade mínima do exercício. Valores de referência aproximados, a afinar por atleta: cerca de 0,3 m/s no agachamento e 0,17 m/s no supino.
- **Perfil força-velocidade no sprint:** com os tempos parciais a várias distâncias (por exemplo 5, 10, 20 e 30 m) e a massa corporal, a app ajusta a curva abaixo e calcula a força máxima, a velocidade máxima e a potência máxima do atleta.

```
v(t) = v_max · (1 − e^(−t/τ))
```

### Subidas que não são repetições (supino, agachamento e meio agachamento; decidido a 2026-12-17)

Tirar a barra dos suportes, os passos de saída do agachamento, os ajustes e pousar a barra no fim também são subidas. Regras (`src/analysis/validity.ts`, só para supino, agachamento e meio agachamento):

1. **Candidatas:** subidas de pelo menos 3 cm (as repetições continuam a exigir o mínimo do exercício: 12 cm agachamento, 10 cm meio agachamento, 8 cm supino). A junção de subidas separadas por menos de 0,2 s continua a usar o mínimo do exercício.
2. **Descida antes:** a descida entre o fim da subida anterior (ou o início) e o início desta tem de ser pelo menos 60% da subida.
3. **Vertical:** o deslocamento horizontal (máx − mín de x durante a subida) é no máximo 50% do vertical.
4. **Amplitude:** pelo menos 50% da mediana das subidas que cumprem as regras 2 e 3 (e o mínimo do exercício).

As que falham ficam marcadas com o motivo e um rótulo ("tirar da barra" = a primeira, antes de todas as contadas; "pousar" = a última, depois de todas; "ajuste" = as outras). Não entram na VM, no melhor valor, na perda de velocidade, no histórico nem no CSV. O utilizador pode incluir ou excluir qualquer subida nos Resultados; a escolha guarda-se com a análise (`Series.naoContadas`; as contadas ficam em `reps`).

- **Limiares são palpites**, a afinar com vídeos reais de ginásio (supino com os suportes, agachamento com saída). Validado **só com vídeos sintéticos** (variantes de tirar e pousar com subidas de 5 e 15 cm, passos de saída) e testes de resposta conhecida; nenhum vídeo real com estes movimentos.
- **Olímpicos fora:** no arranque, na metida e no arremesso a barra sai do chão e a primeira subida não tem descida antes; as regras não se aplicam sem testar com vídeos desses exercícios.
- Com a série sem nenhuma repetição que cumpra as regras (ex.: vídeo cortado a meio), nada conta e o utilizador pode incluir à mão.

**Afinações seguintes (2026-12-17), todas só com testes sintéticos:**
- **Pausa no supino:** a descida conta desde o fim da subida anterior, por isso qualquer pausa parada é aceite (testado 1,5 s no banco e 3 s à mão).
- **Repetição falhada:** subida que passa as regras 2 e 3 mas fica abaixo de 80% da amplitude da mediana das *outras* subidas válidas (a regra 4 passou de 50% para 80%) ⇒ rótulo "falhada". Com 2 repetições compara com a outra. 80% é um palpite: em vídeo real a variação normal entre repetições pode obrigar a afinar.
- **Achatamento do disco** (`src/tracking/ellipse.ts`): ajuste de elipse ao rebordo em 90 direções; erro < 2 pontos em elipses sintéticas de 0 a 25%; acima de 10% avisa. Medido no frame da calibração (nada validado com um disco real visto na diagonal).
- **"A verificar"** (`src/analysis/plausibility.ts`): deslocamento por repetição acima de 100 cm agachamento, 80 supino, 180 arranque, 160 metida, 90 arremesso; pico acima de 2,5 / 2,0 / 3,5 / 3,0 / 3,0 m/s; mais de 25% de frames incertos; disco achatado. Limites são palpites.
- **4K:** o ficheiro é reduzido para 720 px de lado maior antes da análise; o 4K só custa mais a ler (30 ms por frame contra 17 ms) e não melhora a medição.

### Corte automático por defeito

Depois de o disco ser confirmado, o corte automático corre sozinho uma vez (se o utilizador ainda não cortou) e mostra "Proposto automaticamente" nas pegas. Mexer nas pegas, "Início aqui", "Fim aqui" ou "Usar o vídeo inteiro" fixa o corte: nunca mais muda sozinho (o botão "Corte automático" volta a propor, por pedido).

## Protocolo de filmagem

A regra que não tem exceções é o telemóvel estar completamente parado: num tripé ou encostado a algo firme, nunca na mão. Qualquer movimento da câmara aparece nos resultados como velocidade da barra.

**Levantamentos, vista de lado (recomendada):**

- Telemóvel a 2,5–3 m, o mais de lado possível (ver o disco do outro lado da barra não faz mal), mais ou menos à altura da anca (no supino, à altura do banco). O disco deve ocupar 1/5 a 1/4 da altura do vídeo (no primeiro vídeo de ginásio ocupava 27%, e funcionou).
- Ver o disco do outro lado da barra não faz mal (decidido a 2026-12-18): é quase impossível escondê-lo. A app usa o disco da frente (o maior) para o alvo e a escala, e o de trás só como pista para o seguimento. Não há aviso por isso.
- O movimento todo dentro do quadro, com margem em cima (sobretudo nos olímpicos).
- Alvo: o disco inteiro ou a ponta metálica da manga. Autocolante só se der jeito, não é obrigatório.
- Calibração: 45 cm nos discos olímpicos; nos discos técnicos ou de ferro mais pequenos medir e alterar o valor.
- Um vídeo por série, com o atleta e a carga registados antes de gravar.

**Levantamentos, vista de frente (quando não dá de lado):**

- Telemóvel a cerca de 3 m, à altura da anca, o mais direito possível. No chão, a filmar de baixo para cima, as medidas ficam distorcidas.
- Alvo: ponta da manga da barra ou rebordo do disco.
- Calibração pela altura do disco, que de frente continua a ser 45 cm.
- Perde-se a trajetória para a frente e para trás; ganha-se a inclinação da barra (assimetria esquerda/direita).

**Vista de frente: implementação (2026-12-18; só agachamento, meio agachamento e supino; os olímpicos ficam de lado; só validada com sintéticos, sem vídeo real):**

- Na Nova análise escolhe-se "Vista: De lado / De frente" (por defeito de lado); fica na série (`vista`) e no CSV (colunas `vista` e `inclinacao_max_cm`, no fim).
- **Modelo do disco:** de frente os discos são retângulos altos e estreitos (`src/tracking/frontDisc.ts`). A altura vertical é o diâmetro (45 cm): escala de cada disco = 0,45 m ÷ altura em px. **Não se ajusta uma elipse** (como se pensou): o detetor é um retângulo (arestas de cima e de baixo, e dos lados, em imagens integrais, com alturas em passos de 8%); um disco visto quase de lado (círculo) não se deteta sozinho e marca-se à mão com um toque.
- **Calibração:** deteta os dois discos (altos e estreitos, à mesma altura, com alturas até 25% diferentes, separados e parecidos: correlação dos recortes ≥ 0,2, o que rejeita as arestas do corpo, que são a imagem espelhada uma da outra). Mostra dois retângulos verdes, com "Não é o da esquerda" / "Não é o da direita" (tocar no disco certo) e, se não deteta, o utilizador toca nos dois. Aviso se as alturas diferem mais de 10% (o atleta não está de frente): na calibração e como "a verificar" nos Resultados.
- **Seguimento (no worker):** cada disco por NCC de um modelo retangular em torno da previsão no tempo, e o **vertical pelas arestas de cima e de baixo** (centroide sub-pixel do gradiente): o NCC de um retângulo de 150 px de altura quase não distingue posições verticais vizinhas (erros de vários px) e a parábola do NCC tem enviesamento para posições inteiras (a velocidade de pico saía 10% fora). Cada lado na sua escala; a barra = média dos dois (em mm, x = 0); a escala é a do frame inicial (uma aproximação à câmara de ±2% dá ≤2% de erro). Se um disco se perde (NCC < 0,4), usa-se o outro mais o último desnível medido (estado "recuperada"). Se perde os dois durante 12 frames, a análise pára e usa o que já tem (não há ajuda manual de frente).
- **Resultados:** sem trajetória nem desvio horizontal; "Inclinação da barra" = altura esquerda − direita ao longo do tempo (cm, **relativa ao início**, positiva = esquerda mais alta) e o máximo por repetição (`Rep.incl`).
- **Sintéticos** (`tests/synthetic/front.test.ts`, 3 exercícios × 5 variantes: base, inclinação de ±3 cm, aproximação de ±2%, disco da esquerda tapado alguns frames, compressão forte): os mesmos VM e pico que de lado, dentro de 5% (deslocamento a menos de 2 cm), sem pedir ajuda, inclinação medida ±6 mm (30 mm) e <10 mm de ruído quando não há. O disco detetado tem ~2% menos altura que o desenhado (a aresta é onde está o gradiente), por isso o deslocamento sai ~2% acima (51,1 contra 50 cm).
- **Limites:** nenhum vídeo real de frente (a gravar na terça, de lado e de frente ao mesmo tempo, com fita métrica, para o teste de integração); modelo retangular e sem textura (discos reais têm logótipos e várias anilhas empilhadas); o modelo do disco não se atualiza durante a série; a inclinação não distingue a assimetria da barra de uma câmara torta (usa-se a diferença relativa ao início); tempos medidos só em Node (~22 ms/frame).

**Sprint, método dos cones:**

- Cones ou estacas à beira da pista, a distâncias medidas com fita (por exemplo 0, 5, 10, 20 e 30 m).
- Telemóvel parado, perpendicular à pista e afastado o suficiente para apanhar os cones do segmento. Quanto mais longe, menor o erro de paralaxe.
- Um só telemóvel raramente apanha 30 m com precisão: usam-se dois telemóveis, cada um num segmento, ou filma-se de mais longe.
- A passagem marca-se quando o tronco cruza a linha do cone.
- Partida: decidir se o tempo começa no primeiro movimento do atleta ou num sinal de partida (decisão em aberto).

**Definições do iPhone:**

- Vídeo normal a 60 fps (Definições › Câmara › Gravar vídeo) para supino, agachamento e meio agachamento.
- Meio agachamento: descer até ~90° de joelho, sempre à mesma profundidade (guia `docs/guia/meio-agachamento.md`). A profundidade muda a velocidade, por isso tem de ser igual para comparar ao longo do ciclo.
- Câmara lenta a 120 fps para olímpicos e sprint; 240 fps só com boa luz. A câmara lenta do iPhone tem início e fim a velocidade normal.
- Se os vídeos forem abertos em Android: Definições › Câmara › Formatos › Mais compatível.
- Luz de frente ou de lado, nunca o atleta à frente de uma janela.

## Fluxo da app e ecrãs

**Análise de um levantamento:**

1. Escolher o atleta, o exercício e a carga (kg).
2. Gravar ou escolher o vídeo; confirmar os fps e se foi gravado em câmara lenta.
3. Calibrar (automático com a deteção do disco; manual como alternativa: tocar em dois pontos a uma distância conhecida, com lupa).
4. Escolher o alvo: tocar no disco ou na ponta da barra.
5. Cortar o vídeo ao início e ao fim da série.
6. Analisar: a app segue o alvo frame a frame e desenha o trajeto por cima do vídeo. Se o perder, tenta recuperar sozinha e só depois pede ajuda.
7. Ver resultados: tabela por repetição, gráfico velocidade-tempo e trajetória da barra.
8. Guardar no histórico.

**Análise de um sprint:** os passos 3 a 6 passam a ser avançar o vídeo frame a frame e marcar a passagem em cada cone, indicando a distância de cada um.

| Ecrã | Para que serve |
| --- | --- |
| Início | Atletas, últimas análises e botão para uma nova análise |
| Nova análise | Atleta, exercício, carga e vídeo |
| Calibração e alvo | Tocar na régua e no alvo, com lupa |
| Resultados | Métricas por repetição, gráficos, guardar |
| Histórico | Evolução por atleta e exercício, exportar CSV |
| Definições | Diâmetro do disco, fps por defeito, unidades |

## Histórico e dados

**Apagar (2026-12-18):** apaga-se uma análise ou teste de queda de cada vez, ou várias (Selecionar). Confirmação com o resumo; "Desfazer" 8 s e só então sai do IndexedDB (o apagamento pendente fecha-se ao mudar de ecrã). Nada derivado se guarda (perfil, 1RM estimado, MVT pessoal, evolução calculam-se de `series` + `weeks`), por isso recalcula-se sozinho; a sessão que fica sem séries nem testes de queda apaga-se; a semana que fica vazia só se apaga se o utilizador disser. O atleta nunca se apaga aqui. Limites: um apagamento pendente de cada vez; as semanas vazias que já existiam ficam como estão.

A app guarda as métricas e também a trajetória bruta de cada repetição, para que todas as análises antigas possam ser recalculadas quando o algoritmo melhorar. Os vídeos não são guardados pela app; ficam na galeria do telemóvel.

| O que se guarda | Campos |
| --- | --- |
| Atleta | Nome, massa corporal, altura, grupo |
| Sessão | Data, local, notas |
| Série | Exercício, carga, vista (lado ou frente), fps, calibração |
| Repetição | Métricas e trajetória bruta (tempo e posição) |
| Sprint | Distância e tempo de passagem em cada cone, massa corporal |

- **Por atleta:** evolução da VM a uma carga fixa, melhores picos nos olímpicos e melhores parciais no sprint.
- **Por série:** velocidade de cada repetição, para ver a perda de velocidade.
- **Treinador (fase 3):** tabela do grupo por exercício, ordenável.
- **Exportação:** CSV, para abrir em Excel ou Google Sheets.

Até à fase 3 o histórico fica no próprio telemóvel e perde-se se se apagarem os dados do Safari: exportar o CSV no fim de cada sessão de testes.

## Validação

As velocidades validam-se com cinco testes, do mais barato ao mais exigente. Os critérios são uma proposta, a afinar com o treinador.

| Teste | Como se faz | Critério proposto |
| --- | --- | --- |
| Queda livre | Deixar cair uma bola de uma altura conhecida, no plano onde estaria a barra; o resultado certo é 9,81 m/s² | Aceleração medida a menos de 5% de 9,81 m/s² |
| Deslocamento | Comparar a amplitude medida com uma fita métrica | Diferença menor que 2 cm |
| Repetibilidade | Analisar o mesmo vídeo duas vezes, por pessoas diferentes | VM a diferir menos de 0,03 m/s |
| Coerência | Perfil com 4 a 5 cargas: a velocidade tem de descer de forma regular à medida que a carga sobe | Pontos quase em linha reta, sem saltos |
| Referência | Comparar com um encoder linear ou uma app de VBT já validada; no sprint, com células fotoelétricas | Erro médio menor que 0,05 m/s |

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

### Primeiro vídeo de ginásio: agachamento, 70 kg (2026-12-18)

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

### Dois discos da mesma barra: implementação e resultados (2026-12-18)

- **Calibração:** `findDisc` devolve o da frente (alvo e escala) e, se se vir, o de trás em `back`. O de trás só conta pelo arco que fica fora do da frente (o da frente tapa-o onde se sobrepõem): raio 40–105% do da frente, centro a menos de 1,8 raios, pelo menos 18 dos 36 setores fora e 45% deles (mínimo 8) com contorno; entre vários, a maior fração, e um anel interior do mesmo disco perde para o círculo maior concêntrico. Nos vídeos reais o de trás é **muito mais pequeno** que o da frente (≈50% na agachada, ≈55% no supino: câmara perto e fora do eixo), não os 3–10% que se supunha; o intervalo 85–105% inicial não via nenhum. Guarda-se o vetor entre centros e a razão (`flow.pair`). O ecrã mostra o de trás a tracejado azul, com "Trocar pelo disco de trás".
- **Seguimento:** um círculo em cima de (previsão + vetor) nunca é aceite como o da frente; com o da frente tapado ou com confiança baixa e o de trás com cobertura ≥0,6 fora do da frente, a medida é a posição dele menos o vetor (estado `recovered`, `TrackSample.back`).
- **Achatamento:** `discFlattening` aceita o disco de trás e ignora as direções em que o rebordo dele cai na faixa de procura (0,7–1,3 raios). Além disso o ajuste da elipse passou a ser robusto: o disco amarelo do supino tem um bordo exterior (a 1,10 raios) e relevo (0,75–0,89) que davam, em ~⅓ das direções, um raio 10% fora, e o ajuste dava um falso 18%. Agora parte dos pontos a menos de 5% da mediana e alarga aos que ficam a menos de 4% da elipse. Os testes de elipses de 0 a 25% continuam a dar erro < 2 pontos. Com o par visto ou não o ganho veio sobretudo do ajuste robusto; ignorar o de trás está testado só com sintéticos.
- **Sintéticos** (`VARIANTS`, `twin`): sobreposição parcial (trás 7% menor), sem sobreposição (10% menor, a 1,6 raios), quase todo escondido (3% menor, deslocado 0,23 raios; não se exige vê-lo) e frente tapada durante alguns frames. Passam todos, no agachamento e no supino. Nenhum tem o de trás a 50%: os reais é que o têm.
- **Agachamento real** (`tests/integration/agachamentoReal.test.ts`): par visto no frame 0, achatamento 2,7%, 319 frames, 6 sem medida, 4,4% sem confiança, 1 repetição de 64,8 cm (referência ~61 cm, intervalo 56–68), VM 0,52, VMP 0,52. 0 frames recuperados pelo disco de trás.
- **Supino real** (`tests/integration/supinoReal.test.ts`): disco r 78 px, par visto, achatamento 1,5%, 0% sem confiança, 2 repetições de 51,1 e 49,7 cm (referência ~48 ± 2, intervalo do teste 44–53: a 1.ª fica 3 cm acima da referência), VM 0,70 e 0,52, VMP 0,71 e 0,52, pico 1,12 e 0,78 m/s. 3 subidas: tirar da barra (10,7 cm, não conta) e as 2 repetições. O vídeo acaba sem pousar a barra, por isso não há "pousar".
- **Nunca se exercitou com vídeo real o caminho "recuperada pelo disco de trás"** (0 frames em ambos), só com sintéticos.
- **Por fazer:** confirmar o par em vários frames (hoje é um só frame, e o fundo tem círculos: os critérios são estritos e na dúvida não há par); aprender o par durante o seguimento quando o segundo disco só se vê mais tarde.

### Banco de vídeos sintéticos difíceis (2026-12-17)

Gerador em TypeScript (`tests/synthetic/`, corre no CI): agachamento (2 subidas de 50 cm, 0,95 s e 1,15 s) e supino (2 de 40 cm, 0,8 s e 1,0 s), 60 fps, disco de 45 cm = 150 px, com a resposta calculada à mão (VM = D/T, pico = D·π/2T). Variantes: base, logótipo e furos a rodar, desfocagem de movimento, luz a piscar, mão a tapar ~1/4 do disco (9 frames por subida), compressão forte (DCT 8×8, qualidade ~10), câmara a 2,5° e outro disco parado perto. **Todas as 16 passam** os critérios (repetições certas, VM e pico a menos de 5%, deslocamento a menos de 2 cm, sem pedir ajuda), sem afrouxar nenhum. O que se aprendeu:

- **Luz a piscar partia a deteção automática do disco** (faixas suaves e coerentes passavam o percentil de gradiente e afogavam os votos do rebordo): corrigido com um piso de 12% do p99,5 no limiar das arestas. Fica fraco: a deteção global ainda falha em alguns frames desta variante (1 de 8 frames medidos, com amplitude de 30%); o seguimento, que procura só perto da previsão, não é afetado. A calibração usa o 1.º frame, por isso há risco de o utilizador ter de tocar no disco.
- **Dois discos iguais:** a deteção automática apanha o parado (empate). O utilizador tem de tocar no disco certo; o teste emula esse toque sem erro. Não se tenta escolher sozinho.
- **VM sistematicamente baixa:** 1–4% abaixo do valor certo (supino, subida de 0,8 s: −3,8%), por causa do filtro de 6 Hz e do limiar de 0,01 m/s no início e no fim; é o viés já conhecido da VM, e o pico sai certo (±1,5%). Está perto do limite de 5%: subidas mais curtas e rápidas vão passá-lo.
- A mão a tapar 1/4 do disco **não** altera a medição: o ajuste de círculo continua a ver ~70% do contorno. Oclusões maiores ou à frente do rebordo superior não foram testadas.
- São vídeos sintéticos: o fundo é ruído suave, o disco é liso e a luz é uniforme. Não substituem o ginásio.

Testes ponta a ponta (Playwright, Chromium headless, `npm run test:e2e`): o mesmo fluxo completo, com um vídeo sintético, por localhost e pelo IP da rede em http. Reintroduzir `crypto.randomUUID` direto faz o teste em http falhar. Limite: o Chromium não é o Safari do iPhone (WebKit, HEVC, layout a 390 px, tempos).

### Viés da VM: fronteiras pelo cruzamento por zero (2026-12-17)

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

### Seguimento em frame reduzido (2026-12-17)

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

## Fases

| Fase | O que inclui | Passa à seguinte se |
| --- | --- | --- |
| 0 · Protótipo técnico | Seguimento, calibração e curva de velocidade (feito na demo v1) | Testes de queda livre e de deslocamento dentro dos critérios |
| 1 · Demo completa | Todos os levantamentos, sprint por cones, vista de lado e de frente, histórico local, CSV, deteção do disco | Os cinco testes de validação aceites pela equipa e pelo treinador |
| 2 · Uso real no ginásio | Algumas semanas com o grupo; afinar algoritmos | Os atletas usam sozinhos e os números são estáveis |
| 3 · Versão partilhada | Contas, histórico sincronizado, perfil carga-velocidade, 1RM, perfil força-velocidade no sprint | Só se fizer falta |
| 4 · Opcional: app nativa | Tempo real e acesso direto à câmara lenta | – |

## Como o histórico vai ser usado (decidido a 2026-12-17)

O uso principal do histórico é **uma semana de testes por mês**: comparar, ao longo do ciclo, a repetição com a carga máxima de cada atleta em cada exercício. O dia a dia (séries de treino) é secundário.

- Cada análise pode ser marcada como **teste** e pertence a uma **semana de testes** (por exemplo "Testes · janeiro 2027").
- Por atleta e exercício, a evolução entre semanas de testes: carga máxima conseguida, velocidade nessa repetição (VMP, ou pico nos olímpicos), velocidade a cargas de referência iguais entre meses e 1RM estimado.
- A velocidade da repetição máxima de cada atleta (a velocidade mínima individual) fica guardada: com ela, o 1RM estimado nos meses seguintes passa a ser pessoal em vez de usar os valores de referência da literatura.
- Tentativas falhadas contam como tentativas (mostram-se), mas não como carga máxima.
- **As semanas de testes são de 1RM real** (subir a carga até à repetição máxima). O número principal é a carga do 1RM conseguido e a velocidade dessa repetição. As séries de aquecimento da subida de cargas dão de graça o perfil carga-velocidade dessa semana: o 1RM estimado a partir delas, comparado com o 1RM real, mostra quão fiável é a estimativa para cada atleta (decidido a 2026-12-17).
- Até à fase 3 não há servidor: o treinador junta os dados importando no seu telemóvel as cópias de segurança (JSON) dos atletas.

### Semanas de testes: como ficou (2026-12-17)

- **Dados:** `TestWeek {id, nome, mes}` (loja `weeks`, IndexedDB v3); `Series.semanaId` (ausente = treino) e `Series.falhada`. Cópia de segurança v2 inclui `weeks`; cópias v1 abrem-se.
- **Semana:** o mês propõe o nome ("Testes · dezembro 2026"); o nome encontra a semana existente (sem distinguir maiúsculas), senão cria-a.
- **Repetição máxima:** entre as séries *válidas* (não falhadas e com pelo menos uma repetição contada), a de carga mais alta; nela, a melhor repetição (VMP; pico nos olímpicos). Tentativas falhadas aparecem, mas não contam. Pode guardar-se uma tentativa sem repetições.
- **1RM estimado da semana** (só agachamento e supino, os que têm velocidade mínima): reta carga–velocidade das séries válidas *abaixo* da carga máxima (a subida de cargas; precisa de 3 cargas diferentes), até à velocidade mínima. Comparar com o 1RM real (a carga máxima) mostra quão fiável é a estimativa.
- **1RM real contra estimado:** o 1RM real é a carga mais alta conseguida da semana (não há hora por série, por isso "última tentativa conseguida" = a de carga mais alta válida). Diferença = estimado − real, em kg e % do real; a tabela mostra também a variação em pontos percentuais face ao mês anterior. Sem 3 cargas filmadas abaixo do 1RM não há perfil nem diferença.
- **Velocidade mínima pessoal:** média da velocidade da repetição máxima das semanas *anteriores* com máximo; sem nenhuma, usa a de referência (0,31 agachamento, 0,33 meio agachamento, 0,17 supino). Só as anteriores, para o 1RM do mês não depender da própria repetição que se quer comparar. Fica derivada dos dados guardados (não há valor guardado à parte, nada fica dessincronizado na cópia de segurança). Ao fim de poucas semanas é uma média de poucos valores: a precisão não está validada.
- **Cargas de referência:** as que aparecem (séries válidas) em 2 ou mais semanas; diferença = última − primeira semana com essa carga (m/s e %).
- **Treinador:** os atletas juntam-se pelo id, nunca pelo nome; nomes iguais com ids diferentes mostram-se com uma referência de 4 letras do id (também nos CSV). Semanas com o mesmo nome em telemóveis diferentes juntam-se (as séries passam a apontar para a semana que já existe). Nada disto foi testado com cópias reais de vários telemóveis, só com bases simuladas.

## Requisitos para a versão 1.0.0

Decidido a 2026-12-17: a 1.0.0 só sai com documentação e ajuda para quem nunca usou a app.

- **README com guia de utilização:** o que a app faz, como filmar (com imagens), passo a passo de uma análise, o que significa cada métrica, limitações conhecidas e estado da validação.
- **Ajuda dentro da app:**
  - primeira utilização: 3 ou 4 ecrãs curtos sobre como filmar (telemóvel parado, de lado, disco visível, câmara lenta);
  - botão de ajuda (?) em cada ecrã, com explicação desse passo;
  - explicação de cada métrica ao tocar nela (VM, VMP, pico, perda de velocidade, força e potência);
  - mensagens de erro que dizem o que fazer (por exemplo, "Perdi o disco aos 2,3 s: toca nele outra vez ou filma mais de lado").
- **Uma só fonte de texto:** o guia do README e a ajuda da app vêm dos mesmos ficheiros (por exemplo `docs/guia/*.md`), para não ficarem desatualizados um em relação ao outro.

## Riscos

| Risco | O que pode acontecer | Como se reduz |
| --- | --- | --- |
| Câmara lenta do iPhone | O ficheiro indica uma velocidade de reprodução diferente da de gravação e os tempos saem multiplicados | Detetar automaticamente ou perguntar os fps; confirmar com o teste de queda livre |
| Compressão ao escolher o vídeo | O Safari pode comprimir o vídeo e o alvo fica menos nítido | Testar; em alternativa, escolher o vídeo pela app Ficheiros |
| Alvo perdido | Pouca luz, arrastamento ou o corpo a tapar o disco | Deteção do disco, recuperação automática, boa luz, 60 fps |
| Perspetiva | Barra a aproximar-se ou a afastar-se da câmara (sobretudo de frente) | Câmara a 3 m ou mais, à altura da anca |
| Telemóvel a mexer | Vibração do chão quando a barra cai | Apoio firme e longe da plataforma; cortar o vídeo antes da largada |
| Histórico perdido | Dados do Safari apagados | Exportar CSV; servidor na fase 3 |

## Comportamento de app no iPhone (2026-12-18)

Decisões (implementação em CHANGELOG, "Por lançar"): a Velo é para usar instalada no ecrã principal, por isso:
- Sem barra do Safari não há "voltar": os ecrãs que não são separadores têm uma seta no topo e usam o histórico do browser. O gesto de voltar nunca sai da app e nunca abandona uma análise em curso ou por guardar sem perguntar.
- O ecrã fica ligado enquanto a análise corre (Wake Lock, melhor esforço: sem suporte, nada muda).
- Nada na interface seleciona texto nem abre menus ao manter premido, exceto campos de texto; o zoom do duplo toque está desligado (o zoom por pinça fica, por acessibilidade).
- **Por validar:** tudo isto só foi testado em Chromium com toque emulado; o comportamento real do Safari (zoom, lupa do iOS, Wake Lock, gesto de voltar em modo instalado, safe-area) tem de ser confirmado no iPhone.

## Resultados sem vídeo (2026-12-18)

Decisões: uma semana de testes pode não ter sido filmada. O resultado (só carga) guarda-se como uma análise marcada `semVideo`, sem trajetória nem repetições.
- **Conta para:** carga máxima e 1RM real da semana, evolução (marcador diferente, legenda "sem vídeo"), CSV, cópia de segurança, importação do treinador e comparação com o mês anterior.
- **Nunca conta para:** perfil carga–velocidade, 1RM estimado, velocidade da repetição máxima, velocidade mínima pessoal (a MVT pessoal só vem de repetições medidas), cargas de referência. Sem vídeo não há velocidade e nada se inventa.
- Se a carga mais alta só tem resultado sem vídeo, a repetição máxima fica só com a carga (sem velocidade); se à mesma carga há uma série com vídeo, a velocidade vem dela. Uma tentativa falhada nunca é a máxima.
- Sem data exata: a data é o dia 1 do mês da semana (a interface mostra só o mês).
- Importação de CSV (`atleta;exercicio;semana;mes;carga_kg;falhada`): atletas e semanas juntam-se pelo nome (sem maiúsculas, acentos nem espaços a mais) e criam-se se faltam; mesmo atleta, exercício, semana e carga = o mesmo resultado (não duplica). Exercícios fora da Velo (Peso Morto, 1/4 Agachamento, Pull Over) são ignorados; qualquer outro desconhecido é erro. Com erros numa linha não se importa nada. Dados reais: `docs/dados/testes-tiago-2026-27.csv`.

## Olímpicos de frente (experimental, 2026-12-18)

Decisões: de frente passa a estar disponível nos olímpicos, **marcado como experimental** até haver vídeo real; de lado continua a ser a vista recomendada. Só em câmara lenta (120 ou 240 fps): a 60 fps a Nova análise avisa antes de continuar. Sem trajetória nem desvio horizontal.
- **Seguimento:** a janela de procura vertical é proporcional à velocidade esperada (3,5 m/s) e ao intervalo real entre frames (`searchReach`: nunca menos que o mínimo de sempre, até 0,6 alturas). Com arrasto (disco esticado na vertical pelo obturador) o centro de cada aresta e a tolerância da altura alargam-se com o que o disco andou no frame, e o centro do borrão é o centro do disco; a altura do disco **nesse frame nunca entra na escala**, que vem só da calibração (disco parado). Se um disco se perde, segue-se pelo outro mais o desnível, como antes.
- **Escala dos dois discos:** os discos têm 45 cm, por isso alturas medidas que diferem até 6% são ruído da deteção (±2 px) e usa-se a média nos dois; antes cada um tinha a sua escala e 4% de diferença davam 4 cm de inclinação que não existia (1,10 m × 4%). Acima de 6% cada disco mantém a sua (o atleta não está de frente para a câmara).
- **Métricas** (`src/analysis/olympicFront.ts`): o puxão é a subida mais rápida. Pico e tempo até ao pico; altura máxima da barra e altura da receção (ponto mais baixo depois do máximo), ambas desde o início do puxão; descida para baixo da barra = altura máxima − altura da receção; inclinação (esquerda − direita, máxima em módulo) no puxão e da altura máxima até 0,2 s depois da receção.
- **Testes sintéticos** (`tests/synthetic/frontOly.test.ts`, os três olímpicos): 120 fps lidos a 30 (fator 4), disco de 90 px, puxão de 1,10 m com pico de 2,2 m/s, receção 20 cm abaixo, arrasto de 1 frame de obturador, aproximação de ±15 cm a 4 m (±3,75% no tamanho dos discos), inclinação de 2 cm, disco da esquerda tapado. Critérios: pico < 5%, altura máxima e da receção < 4% (o mesmo que os 2 cm em 50 cm de lado), descida ±2 cm, inclinação ±1 cm, sem pedir ajuda, < 10% de frames sem confiança. Números: pico 2,24 / 2,23 / 2,24 / 2,27 nas quatro variantes (esperado 2,20: +1,9% a +3,3%), altura máxima 110–113 cm (110), descida 20,4–20,6 cm, inclinação 2,1–2,35 cm (2,0).
- **Limites conhecidos:** (1) a escala por altura do disco tem ~2% de viés nos sintéticos (a deteção apanha as arestas de dentro do contorno): pico +2,5%, altura máxima +2,3% mesmo na variante base. (2) a escala da perspetiva (ver a seguir) assume câmara nivelada com o eixo ótico a meio do frame; se a câmara estiver inclinada a correção é só aproximada. (3) Compressão forte (JPEG ~10) não deteta os dois discos a 90 px de altura (retângulos de ~10 px de largura): não coberto. (4) Nada disto foi visto com vídeo real de frente.
- **Correção na vista de frente (também agachamento, meio agachamento e supino):** a inclinação dos Resultados estava desalinhada da trajetória quando o vídeo era cortado no início ou filmado em câmara lenta (usava o tempo do ficheiro em vez do tempo da trajetória); `tiltSeries` corrige-o.
- **Histórico:** avisa se o mesmo exercício tem séries de lado e de frente (nos olímpicos: experimental, não se compara com as de lado).

### Perspetiva na vista de frente (2026-12-18, parte 2 da robustez)

**Problema:** com a barra a aproximar-se da câmara (±15 cm a 4 m: discos ±3,75% maiores) as posições em px crescem com eles e a escala da calibração (disco parado) dava um pico +7% acima nos olímpicos sintéticos (e erro na altura máxima de 5 cm).

**Modelo** (`src/tracking/perspective.ts`): câmara estenopeica nivelada, eixo ótico a meio do frame. Altura real `Y = Yc + (yc − y)·0,45/h(t)`, logo `z = s·((yc − y)/k(t) − (yc − y0))` com `k(t) = h(t)/h0`. `k` vem da altura dos discos medida pelas arestas **só em frames nítidos** (sem arrasto, bem seguidos; `hl`/`hr` do `TrackSample`, médios dos dois discos), com a altura de referência medida da mesma maneira no 1.º frame; ajusta-se uma reta aos frames nítidos a ±8 frames (uma média simples enviesava as pontas) e interpola-se linearmente nos frames com arrasto, onde a altura nunca se usa (um teste confirma que esses frames não têm altura). Limitado a [0,85; 1,18]; sem frames nítidos, k = 1. Aplica-se no fim do seguimento a todas as vistas de frente (`processing.ts`), incluindo agachamento, meio agachamento e supino.

**Resultado nos sintéticos:** o puxão com perspetiva a sério dá pico 2,27 (esperado 2,20, **+3,3%**, antes +7,2%), altura máxima 113,3 cm (110), descida 20,5 cm, inclinação 2,1 e 2,35 cm; já cumpre o critério de 5% e deixou de estar em `test.fails`. Os sintéticos sem aproximação mudaram pouco (supino de frente, 2.ª repetição: VM 0,408 → 0,401, −1,7%; pico 0,641 → 0,639; o resto a menos de 1%), dentro dos mesmos critérios. A variante "aproximação ±2%" (só o tamanho dos discos, sem mudar as posições: fisicamente incoerente) também passa.

**Limites:** o erro que fica (+1,9% já na variante base) é o viés da altura do disco (~2 px, contorno escuro do rebordo) e não da perspetiva. Só validado com sintéticos; num vídeo real a hipótese do eixo ótico a meio e da câmara nivelada não foi testada.

## Decisões em aberto

- [ ] (Adiado com o sprint) No sprint, o tempo começa no primeiro movimento do atleta ou num sinal de partida?
- [ ] (Adiado com o sprint) Que distâncias de sprint se testam (por exemplo 0–10–20–30 m)?
- [ ] Quais são as cargas fixas de referência por exercício, para comparar ao longo da época?
- [x] Referência: há células fotoelétricas (sprint), disponíveis no próximo mês. Encoder linear: por confirmar.
- [ ] Onde ficam os dados na fase 3 e quem gere as contas?
- [x] Stack confirmada a 2026-12-17: a proposta do CLAUDE.md, com `vite-plugin-pwa` para o modo offline. Objetivo: a app corre toda no telemóvel, sem o PC.

### Erro de escala assumido (2026-12-18)

Nos dois vídeos reais o deslocamento da app sai **~4–6% acima** da referência medida à parte: agachamento 64,8 cm contra ~61 cm, supino 51,1 e 49,7 cm contra ~48 cm. Sai sempre a mais, por isso aponta para a escala: o círculo do disco ficaria um pouco por dentro do rebordo de fora. Se for isso, as velocidades e a potência também estão ~5% altas. As referências são estimativas (±5%), por isso **ainda não é um bug confirmado**: fica assumido e não se mexe na escala até haver medição com fita.

**Validação marcada para terça, 2026-12-22:** fita na altura da barra (agachamento de pé e no fundo; supino nos suportes, braços esticados e no peito) e a mesma série gravada. Se confirmar, corrige-se a escala e apertam-se os intervalos dos testes de integração.

### Android (anotado a 2026-12-18, adiado)

Ainda não foi testada num Android. Deve funcionar no Chrome (as mesmas APIs que o Chromium dos testes), mas falta confirmar:

- **Câmara lenta:** depende da marca. Uns guardam o ficheiro esticado a ~30 fps, como o iPhone; outros guardam-no mesmo a 120/240 fps. Com o fator do iPhone, os segundos davam velocidades 4–8× mais baixas. Ideia para depois: decidir pelos fps reais do ficheiro (~120 → fator 1; ~30 com câmara lenta → perguntar o fator).
- O desempenho em telemóveis médios.
- Os textos do guia que só servem para iPhone.

Primeiro teste: um colega com Android faz um teste de queda a 60 fps e um agachamento.

### Vídeo comprimido: porque se perdia o seguimento (2026-12-18, parte 1 da robustez)

**Sintoma:** agachamento real com 17,6% de frames sem confiança na cópia 720p H.264 (~2 Mb/s), 22,9% na cópia CRF 27 da revisão (`test-videos/agachamento-real-70kg-crf27-720p.mp4`, ~0,4 Mb/s) e 4,4% no original. Tiras de PNG dos frames sem confiança (fora do git) com o círculo previsto e o encontrado: **a previsão estava sempre em cima do disco** (a azul, a 2–4 px do centro certo); o seguimento não se perdeu para a camisola vermelha, perdeu a *confiança*. Os frames eram "duvidosos" com cobertura de 16/36 = 0,444, mesmo abaixo do 0,45 de aceitação, e seis duvidosos seguidos esgotam `maxDoubtful` e dão "sem medida".

**Causa (medida):** com o círculo certo (centro do original) a cobertura do contorno dava ~0,9 no original e ~0,8 na CRF 27, mas o seguimento só a via a 0,4–0,5. O `edgeField` do seguimento corre **sobre um recorte** à volta da previsão, e o limiar de arestas é o percentil 92 do recorte: num recorte dominado pelo disco, a pessoa e a estante o limiar sobe para ~280, contra ~190 no frame inteiro (~177 na CRF 27). O rebordo vermelho sobre castanho, já mole, ficava abaixo de 0,8 × limiar. Não era falta de contorno nem a camisola.

**O que não era a causa (testado):** desfocar o frame antes das arestas (1 e 2 passagens 3×3) fazia aparecer o par nas cópias mas o seguimento pedia ajuda aos ~1,8 s (97–108) em todos os vídeos, original incluído; afinar o círculo ajustado por busca local de cobertura máxima (±3 px) dava 14→5 no original mas não mexia nas cópias (4 px de centro eram o limiar, não o círculo). O anel do rebordo, tirado do frame 0, dá NCC 0,0–0,2 no centro certo mesmo no original (o disco entra na sombra): não serve de apoio nestes vídeos.

**Correção:** o limiar vem do **frame inteiro da calibração** (`DiscTracker.start` calcula-o uma vez; `edgeField(f, thrRef)` e `trackPair`), mantendo o piso de 8 e 12% do p99,5 do recorte. Acompanha o desfoque e a compressão do próprio vídeo. Resultado no agachamento real: frames sem confiança **0 / 0 / 4 (1,3%)** no original / cópia 2 Mb/s / cópia CRF 27 (antes 14 / 56 / 73 de 319); deslocamento 63,7 / 63,7 / 63,5 cm, VMP 0,51 / 0,50 / 0,52 m/s (antes 64,8 / 64,9 cm, VMP 0,52). Supino real e queda real sem diferenças (0 sem confiança, 51,1 e 49,7 cm). Sintéticos e testes unitários iguais. Não toquei nos limiares do `DiscTracker` (0,45; 0,3; 0,25).

**Ainda por ver:** um só atleta, discos vermelhos, câmara de lado; nunca um vídeo real com a pessoa de camisola vermelha a roubar o seguimento (a cópia da revisão não reproduz o caso do disco de trás na camisola) nem outras cores de disco.

### Disco de trás confirmado em vários frames (2026-12-18, parte 3 da robustez)

**Problema:** o par (disco do outro lado da barra) vinha de **um só frame** da calibração e o seguimento recuperava para ele quando o da frente estava tapado. Nos vídeos reais um só frame dá "discos de trás" que não são consistentes: no agachamento real a procura perto do disco da frente devolve, frame a frame, círculos de raio ~0,5 em (+55,+68), (−65,+60), (+66,−65), (+31,−68): ao longo do vídeo mudam de lado (há discos arrumados ao fundo e o rebordo da estante); no supino, o par do frame 0 (−49,+69; 0,55) não é o que se vê a seguir (+32,+91; 0,39). Ou seja, **o par do frame 0 dos dois vídeos reais pode ser um círculo do fundo** e não temos o terreno para o saber.

**Regra** (`src/tracking/pair.ts`): o par só se aceita se **≥3 observações** concordarem no vetor (desvio < 10% do comprimento, piso de 3 px) e na razão dos raios (< 10%), pela mediana delas.
- **Calibração:** o par do frame escolhido tem de se confirmar em 5 frames seguidos (0,1 a 0,5 s; `pairAt` no worker, o disco da frente reajustado em cada um). O par do 1.º frame fica à vista (a tracejado) enquanto confirma, e desaparece se não se confirmar. Sem par num frame, não se procura nos outros.
- **A seguir:** sem par, o `DiscTracker` procura o de trás perto do da frente (procura leve num recorte, 1 em cada 6 frames bons, no máximo 20 tentativas, ~0,1 s cada no Mac) e só o adota com ≥3 observações concordantes e **com a frente movida ≥0,3 raios entre elas** (um círculo parado do fundo concordaria sempre). Só depois disso serve para recuperar.

**Resultado:** sintéticos: todos os com `twin` veem o par com vetor <4 px e razão <0,04; novo "o de trás só aparece a meio da série" (a partir de 1,2 s) → sem par na calibração e par aprendido a seguir com vetor/razão certos; nenhum sintético sem segundo disco passa a ter par, nem na calibração nem a seguir. Real: agachamento original e supino (original e cópia) **confirmam** o par nos 5 frames; as cópias do agachamento nunca o viram num frame e continuam sem par (nem aprendem nenhum a seguir). Nos vídeos reais a aprendizagem a seguir **nunca adotou nada** (os círculos do fundo não concordam), o que é o desejado mas **não foi validada com um disco de trás real que apareça tarde**: só com sintéticos. Custo: a suite sintética do agachamento passou de ~165 s para ~260 s (procura do par a seguir em clipes sem segundo disco).

### Cópia comprimida dos vídeos reais (2026-12-18)

Os testes de integração do agachamento e do supino correm também numa cópia comprimida (720p, H.264 a ~2 Mb/s, pelo codificador do macOS; `scripts/compress_copy.py`; o ffmpeg do Playwright só escreve VP9 e não lê HEVC). **Supino:** igual ao original (par visto, 0 frames sem confiança, 50,9 e 49,6 cm). **Agachamento:** VMP 0,53 e 64,9 cm (como no original), sem pedir ajuda, mas **17,6% de frames sem confiança** (21 sem medida) contra 4,4% no original, e o par de discos já não se vê no frame 0. O critério de 10% manteve-se e estava marcado como "conhecido a falhar" na cópia comprimida; **já não está** (ver a secção acima: 0 frames sem confiança). A cópia CRF 27 da revisão está agora nos testes e o seguimento não se perde (o disco de trás na camisola não se reproduziu: o seguimento nunca saiu do disco).
**Pares nos originais (frame 0):** agachamento, disco da frente r 56 px e "disco de trás" r 28 px (50%) a (+55, +68) px, sobre o que parece o disco do lado de lá da barra, parcialmente tapado, junto à estante da direita; supino, o disco amarelo de trás (r 43, 55%) por baixo do da frente, meio tapado pelo braço. Tentei exigir um miolo (anel concêntrico a 20–60% do raio) no de trás: rejeitava o par real do agachamento e os sintéticos, por isso não ficou; sem o caso falhado reproduzido não há como validar outro critério.
