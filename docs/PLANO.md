# Plano da app de VBT e sprint

Atualizado a 2026-12-17. Cópia do plano em https://claude.ai/artifact/2GF6pQ2ASbKohKHeS3yTzE, com as decisões tomadas depois.

## Resumo

A app mede a velocidade, a força e a potência da barra, e a velocidade no sprint, só a partir de vídeos gravados no telemóvel, sem sensores nem hardware extra. É uma app web que corre em iPhone e Android e analisa os vídeos no próprio telemóvel. O primeiro passo é um protótipo só com agachamento, para provar que o seguimento da barra é fiável antes de avançar para os outros exercícios.

| Decisão | Escolha |
| --- | --- |
| Plataforma | App web (Safari ou Chrome), que pode ficar no ecrã principal como uma app (PWA) |
| Telemóvel de teste | iPhone, com câmara lenta |
| Forma de medir | Só vídeo |
| Exercícios | Agachamento, supino, arranque, metida, arremesso e sprint |
| Quem usa | Cada atleta no seu telemóvel e o treinador |
| Histórico | Sim, por atleta; serve também para validar se as velocidades fazem sentido |
| Tripé | Opcional: basta o telemóvel estar completamente parado |
| Prioridade | Ginásio primeiro (supino, agachamento, olímpicos). Sprint adiado para depois de o ginásio estar validado (decidido a 2026-12-17) |
| Discos | Todos os discos do ginásio parecem ser de 45 cm |
| Referência | O clube tem células fotoelétricas, mas só disponíveis no próximo mês |
| Marcador | Sem autocolante obrigatório: detetar o disco inteiro, com a ponta da barra como alternativa (ver "Resultados dos primeiros testes") |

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
| Agachamento | Lado ou frente | 60 | VM, VMP, pico de velocidade, perda de velocidade na série |
| Supino | Lado | 60 | VM, VMP, pico de velocidade, perda de velocidade na série |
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

## Protocolo de filmagem

A regra que não tem exceções é o telemóvel estar completamente parado: num tripé ou encostado a algo firme, nunca na mão. Qualquer movimento da câmara aparece nos resultados como velocidade da barra.

**Levantamentos, vista de lado (recomendada):**

- Telemóvel a 3 ou 4 m, perpendicular à barra, mais ou menos à altura da anca (no supino, à altura do banco).
- O movimento todo dentro do quadro, com margem em cima (sobretudo nos olímpicos).
- Alvo: o disco inteiro ou a ponta metálica da manga. Autocolante só se der jeito, não é obrigatório.
- Calibração: 45 cm nos discos olímpicos; nos discos técnicos ou de ferro mais pequenos medir e alterar o valor.
- Um vídeo por série, com o atleta e a carga registados antes de gravar.

**Levantamentos, vista de frente (quando não dá de lado):**

- Telemóvel a cerca de 3 m, à altura da anca, o mais direito possível. No chão, a filmar de baixo para cima, as medidas ficam distorcidas.
- Alvo: ponta da manga da barra ou rebordo do disco.
- Calibração pela altura do disco, que de frente continua a ser 45 cm.
- Perde-se a trajetória para a frente e para trás; ganha-se a inclinação da barra (assimetria esquerda/direita).

**Sprint, método dos cones:**

- Cones ou estacas à beira da pista, a distâncias medidas com fita (por exemplo 0, 5, 10, 20 e 30 m).
- Telemóvel parado, perpendicular à pista e afastado o suficiente para apanhar os cones do segmento. Quanto mais longe, menor o erro de paralaxe.
- Um só telemóvel raramente apanha 30 m com precisão: usam-se dois telemóveis, cada um num segmento, ou filma-se de mais longe.
- A passagem marca-se quando o tronco cruza a linha do cone.
- Partida: decidir se o tempo começa no primeiro movimento do atleta ou num sinal de partida (decisão em aberto).

**Definições do iPhone:**

- Vídeo normal a 60 fps (Definições › Câmara › Gravar vídeo) para supino e agachamento.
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

**Ainda por testar:** o teste de queda com câmara lenta, o agachamento e os olímpicos reais, o sprint, o seguimento sem autocolante e a comparação com um encoder ou células fotoelétricas.

## Fases

| Fase | O que inclui | Passa à seguinte se |
| --- | --- | --- |
| 0 · Protótipo técnico | Seguimento, calibração e curva de velocidade (feito na demo v1) | Testes de queda livre e de deslocamento dentro dos critérios |
| 1 · Demo completa | Todos os levantamentos, sprint por cones, vista de lado e de frente, histórico local, CSV, deteção do disco | Os cinco testes de validação aceites pela equipa e pelo treinador |
| 2 · Uso real no ginásio | Algumas semanas com o grupo; afinar algoritmos | Os atletas usam sozinhos e os números são estáveis |
| 3 · Versão partilhada | Contas, histórico sincronizado, perfil carga-velocidade, 1RM, perfil força-velocidade no sprint | Só se fizer falta |
| 4 · Opcional: app nativa | Tempo real e acesso direto à câmara lenta | – |

## Riscos

| Risco | O que pode acontecer | Como se reduz |
| --- | --- | --- |
| Câmara lenta do iPhone | O ficheiro indica uma velocidade de reprodução diferente da de gravação e os tempos saem multiplicados | Detetar automaticamente ou perguntar os fps; confirmar com o teste de queda livre |
| Compressão ao escolher o vídeo | O Safari pode comprimir o vídeo e o alvo fica menos nítido | Testar; em alternativa, escolher o vídeo pela app Ficheiros |
| Alvo perdido | Pouca luz, arrastamento ou o corpo a tapar o disco | Deteção do disco, recuperação automática, boa luz, 60 fps |
| Perspetiva | Barra a aproximar-se ou a afastar-se da câmara (sobretudo de frente) | Câmara a 3 m ou mais, à altura da anca |
| Telemóvel a mexer | Vibração do chão quando a barra cai | Apoio firme e longe da plataforma; cortar o vídeo antes da largada |
| Histórico perdido | Dados do Safari apagados | Exportar CSV; servidor na fase 3 |

## Decisões em aberto

- [ ] (Adiado com o sprint) No sprint, o tempo começa no primeiro movimento do atleta ou num sinal de partida?
- [ ] (Adiado com o sprint) Que distâncias de sprint se testam (por exemplo 0–10–20–30 m)?
- [ ] Quais são as cargas fixas de referência por exercício, para comparar ao longo da época?
- [x] Referência: há células fotoelétricas (sprint), disponíveis no próximo mês. Encoder linear: por confirmar.
- [ ] Onde ficam os dados na fase 3 e quem gere as contas?
- [x] Stack confirmada a 2026-12-17: a proposta do CLAUDE.md, com `vite-plugin-pwa` para o modo offline. Objetivo: a app corre toda no telemóvel, sem o PC.
