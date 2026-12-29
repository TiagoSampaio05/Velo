# Plano da app de VBT e sprint

Atualizado a 2026-12-29. Este ficheiro diz **o que a app faz e porquê**: decisões, regras, protocolo e fases. O que se mediu e as experiências (com os números e o que falhou) estão em [`RESULTADOS.md`](RESULTADOS.md).

## Resumo

A app mede a velocidade, a força e a potência da barra, e a velocidade no sprint, só a partir de vídeos gravados no telemóvel, sem sensores nem hardware extra. É uma app web que corre em iPhone e Android e analisa os vídeos no próprio telemóvel. O protótipo está feito e a app mede os seis levantamentos (versão 0.7.1); falta validá-la com fita métrica e com mais vídeos reais.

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
| Marcador | Sem autocolante: deteta-se o disco inteiro (contorno circular, centro = ponta da barra). Não dá para colar autocolantes em todos os discos |
| Início e fim de cada subida (VM) | Fica o limiar de 0,01 m/s (decidido a 2026-12-17). O cruzamento por zero piora a VM em 4% a 10%. Uma fronteira relativa ao pico (~3%) só se decide com vídeos do ginásio ou um encoder |
| Filtro (2026-12-22) | O corte real das duas passagens é o nominal (6, 8 e 10 Hz); era ~20% mais baixo. É a versão 2 do algoritmo. Números antes e depois em `RESULTADOS.md` |
| Seguimento em frame reduzido | Não entra (2026-12-17): mudou o pico em 1% a 8% no vídeo real, ver "Seguimento em frame reduzido" em `RESULTADOS.md` |
| Meio agachamento (2026-12-18) | Exercício à parte do agachamento (`meioAgach`): fc 6 Hz, subida mínima 10 cm, duração mínima 0,3 s (palpites), velocidade mínima do 1RM 0,33 m/s (Conceição et al. 2016: 1RM com VMP 0,33 ± 0,05 no meio agachamento, 0,29 no completo; aproximado, a afinar por atleta), limite de plausibilidade 55 cm. Mesmas regras de tirar/pousar e passos de saída. Nunca se mistura com o agachamento. Só validado com sintéticos (subidas de 35 cm), nenhum vídeo real |
| Rebordo do disco (2026-12-18) | As arestas usam também a cor (R−G e B−(R+G)/2), com o canal mais forte por pixel; o disco é o círculo com mais contorno visível (cobertura² × raio) sem um círculo concêntrico maior e forte à volta; no seguimento fica o círculo mais perto da previsão (o disco da frente). Ver "Primeiro vídeo de ginásio" em `RESULTADOS.md` |
| Deslocamento da subida (esclarecido a 2026-12-22) | Vai do ponto mais baixo ao **mais alto**, incluindo o que a barra passa acima da altura de pé no fim da subida. Não é a profundidade: essa é a **descida** (de pé ao fundo) e é com ela que se compara a fita métrica. Desde 2026-12-22 os Resultados e o CSV (`descida_m`) mostram as duas: a descida vai do ponto mais alto antes da repetição (desde o fim da subida anterior) até ao fundo. Não se mostra nos olímpicos, onde a barra sai do chão |
| Disco de trás (2026-12-22) | Só conta, e só aparece a tracejado, depois de acompanhar a barra em movimento (≥3 frames concordantes e a frente movida ≥0,3 raios), na calibração como no seguimento. Na dúvida não se mostra nenhum. Causa e números em `RESULTADOS.md` |
| Tema (2026-12-22) | Sem escolha guardada segue o do sistema; quem já escolheu mantém a escolha |
| Botão que arranca a análise (2026-12-22) | "Analisar série", depois do corte, e não no painel do alvo: arrancava antes de se ver o corte. "Continuar" (Nova análise) está sempre ativo e diz o que falta |
| Vídeo sem imagem (2026-12-29) | Sem um frame mesmo desenhado não se procura o disco, não se aceitam toques e não se analisa: aparece "Carregar vídeo". Tem de funcionar com a poupança de energia do iPhone ligada; pedir para a desligar é o último recurso. Os fps vêm do ficheiro e nunca se assumem |
| Data da filmagem (2026-12-29) | O dia da sessão é o da filmagem, não o da análise. Vem da câmara (`com.apple.quicktime.creationdate`); senão da criação do ficheiro (`mvhd`), que num vídeo convertido é a da conversão e por isso pede confirmação; senão é hoje, a confirmar. `lastModified` não se usa. Nunca no futuro. `guardadaEm` continua a ser a hora da análise. As análises antigas não mudam sozinhas |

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

**Perfis** (o de carga–velocidade e o 1RM já existem, ver "Semanas de testes"; o do sprint vem com o sprint):

- **Perfil carga-velocidade e 1RM estimado:** com 3 a 5 cargas diferentes, a app ajusta uma reta da VMP em função da carga. O 1RM é a carga em que essa reta chega à velocidade mínima do exercício. Valores de referência aproximados, a afinar por atleta: 0,31 m/s no agachamento, 0,33 no meio agachamento e 0,17 no supino.
- **Perfil força-velocidade no sprint:** com os tempos parciais a várias distâncias (por exemplo 5, 10, 20 e 30 m) e a massa corporal, a app ajusta a curva abaixo e calcula a força máxima, a velocidade máxima e a potência máxima do atleta.

```
v(t) = v_max · (1 − e^(−t/τ))
```

### Subidas que não são repetições (supino, agachamento e meio agachamento; decidido a 2026-12-17)

Tirar a barra dos suportes, os passos de saída do agachamento, os ajustes e pousar a barra no fim também são subidas. Regras (`src/analysis/validity.ts`, só para supino, agachamento e meio agachamento):

1. **Candidatas:** subidas de pelo menos 3 cm (as repetições continuam a exigir o mínimo do exercício: 12 cm agachamento, 10 cm meio agachamento, 8 cm supino). A junção de subidas separadas por menos de 0,2 s continua a usar o mínimo do exercício.
2. **Descida antes:** a descida entre o fim da subida anterior (ou o início) e o início desta tem de ser pelo menos 60% da subida.
3. **Vertical:** o deslocamento horizontal (máx − mín de x durante a subida) é no máximo 50% do vertical.
4. **Amplitude:** pelo menos 80% da mediana das *outras* subidas que cumprem as regras 2 e 3 (e o mínimo do exercício); abaixo disso é uma repetição "falhada". (Era 50% até 2026-12-17.)

As que falham ficam marcadas com o motivo e um rótulo ("tirar da barra" = a primeira, antes de todas as contadas; "pousar" = a última, depois de todas; "ajuste" = as outras). Não entram na VM, no melhor valor, na perda de velocidade, no histórico nem no CSV. O utilizador pode incluir ou excluir qualquer subida nos Resultados; a escolha guarda-se com a análise (`Series.naoContadas`; as contadas ficam em `reps`).

- **Limiares são palpites**, a afinar com vídeos reais de ginásio (supino com os suportes, agachamento com saída). Validado **só com vídeos sintéticos** (variantes de tirar e pousar com subidas de 5 e 15 cm, passos de saída) e testes de resposta conhecida; nenhum vídeo real com estes movimentos.
- **Olímpicos fora:** no arranque, na metida e no arremesso a barra sai do chão e a primeira subida não tem descida antes; as regras não se aplicam sem testar com vídeos desses exercícios.
- Com a série sem nenhuma repetição que cumpra as regras (ex.: vídeo cortado a meio), nada conta e o utilizador pode incluir à mão.

**Afinações seguintes (2026-12-17), todas só com testes sintéticos:**
- **Pausa no supino:** a descida conta desde o fim da subida anterior, por isso qualquer pausa parada é aceite (testado 1,5 s no banco e 3 s à mão).
- **Repetição falhada:** subida que passa as regras 2 e 3 mas fica abaixo de 80% da amplitude da mediana das *outras* subidas válidas ⇒ rótulo "falhada". Com 2 repetições compara com a outra. 80% é um palpite: em vídeo real a variação normal entre repetições pode obrigar a afinar.
- **Achatamento do disco** (`src/tracking/ellipse.ts`): ajuste de elipse ao rebordo em 90 direções; erro < 2 pontos em elipses sintéticas de 0 a 25%; acima de 10% avisa. Medido no frame da calibração; nos dois vídeos reais dá 2,8% e 0,7% (nada validado com um disco real visto na diagonal).
- **"A verificar"** (`src/analysis/plausibility.ts`): deslocamento por repetição acima de 100 cm agachamento, 80 supino, 180 arranque, 160 metida, 90 arremesso; pico acima de 2,5 / 2,0 / 3,5 / 3,0 / 3,0 m/s; mais de 25% de frames incertos; disco achatado. Limites são palpites. O estado dos frames, o achatamento e a diferença entre discos guardam-se com a análise (2026-12-22), para os avisos se refazerem ao atualizar; numa análise antiga, sem eles, ficam os avisos que já tinha.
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

**Recalcular (2026-12-22):** quando o algoritmo muda, as análises guardadas não se recalculam sozinhas: há um botão nas Definições, porque os números que o atleta já viu vão mudar. As subidas que ele incluiu ou excluiu identificam-se pelo instante do pico, não pelo índice (as fronteiras mudam com o filtro), e as regras voltam a aplicar-se às outras. Uma análise que já não dê repetições fica como estava. Recalcular não muda a data de alteração: uma alteração feita noutro telemóvel continua a ganhar. Uma análise antiga aberta mostra já os valores novos e diz que ainda não estão guardados.

**Lembrete de cópia (2026-12-29):** só com alterações por copiar, e se nunca houve cópia e há 3 ou mais análises, se passaram 30 dias, ou se se guardou uma semana de testes desde a última. "Agora não" cala-o 7 dias. Cancelar a partilha não conta como cópia; restaurar também não; apagar não conta como alteração. A data fica em `localStorage` (`velo.backup.last`).

**Cópias (2026-12-22):** com o mesmo id fica a versão alterada mais recentemente, para uma cópia antiga não desfazer o que se mudou depois. Consequência: restaurar uma cópia já não serve para voltar atrás numa análise que se alterou. Uma cópia com um exercício desconhecido recusa-se inteira: importar só uma parte faria pensar que está lá tudo.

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
| Deslocamento | Fita na altura da barra **de pé e no fundo** (supino: braços esticados e no peito), comparada com a **"Descida"** dos Resultados na mesma repetição (de preferência a primeira), não com o "Deslocamento" (que vai até ao ponto mais alto da subida) | Diferença menor que 2 cm |
| Repetibilidade | Analisar o mesmo vídeo duas vezes, por pessoas diferentes | VM a diferir menos de 0,03 m/s |
| Coerência | Perfil com 4 a 5 cargas: a velocidade tem de descer de forma regular à medida que a carga sobe | Pontos quase em linha reta, sem saltos |
| Referência | Comparar com um encoder linear ou uma app de VBT já validada; no sprint, com células fotoelétricas | Erro médio menor que 0,05 m/s |

## Fases

Em que ponto está (2026-12-22): fase 1 feita, menos o sprint, que foi adiado. A validação ainda não passou: falta a fita métrica, a repetibilidade e um instrumento de referência.

| Fase | O que inclui | Passa à seguinte se |
| --- | --- | --- |
| 0 · Protótipo técnico | Seguimento, calibração e curva de velocidade (feito na demo v1) | Testes de queda livre e de deslocamento dentro dos critérios |
| 1 · Demo completa | Todos os levantamentos, sprint por cones, vista de lado e de frente, histórico local, CSV, deteção do disco | Os cinco testes de validação aceites pela equipa e pelo treinador |
| 2 · Uso real no ginásio | Algumas semanas com o grupo; afinar algoritmos | Os atletas usam sozinhos e os números são estáveis |
| 3 · Versão partilhada | Contas, histórico sincronizado, perfil força-velocidade no sprint (o perfil carga-velocidade e o 1RM já entraram na fase 1) | Só se fizer falta |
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
- **1RM estimado da semana** (agachamento, meio agachamento e supino, os que têm velocidade mínima): reta carga–velocidade das séries válidas *abaixo* da carga máxima (a subida de cargas; precisa de 3 cargas diferentes), até à velocidade mínima. Comparar com o 1RM real (a carga máxima) mostra quão fiável é a estimativa.
- **Margem do 1RM estimado (2026-12-29):** 1,64 · s · √(1/n + (1RM − média das cargas)² ÷ Sxx) ÷ |declive|, com s = o maior entre 0,04 m/s e o desvio dos resíduos (n − 2). Acima de 10% do estimado é "Pouco fiável", com o que fazer; a partir de 50% (palpite) não se mostra número. Não conta o erro da velocidade mínima. Simulação em `RESULTADOS.md`.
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

Decisões (na app desde a 0.5.0): a Velo é para usar instalada no ecrã principal, por isso:
- Sem barra do Safari não há "voltar": os ecrãs que não são separadores têm uma seta no topo e usam o histórico do browser. O gesto de voltar nunca sai da app e nunca abandona uma análise em curso ou por guardar sem perguntar.
- O ecrã fica ligado enquanto a análise corre (Wake Lock, melhor esforço: sem suporte, nada muda).
- Nada na interface seleciona texto nem abre menus ao manter premido, exceto campos de texto; o zoom do duplo toque está desligado (o zoom por pinça fica, por acessibilidade).
- **Atualização (decidido a 2026-12-22):** uma versão nova nunca entra sozinha com a app aberta (apagava da cache o worker da versão em uso e a análise seguinte dava 404). Fica à espera até ao toque em "Atualizar" ou até a app reabrir. O aviso só aparece no Início, no Histórico e nas Definições: nos outros ecrãs pode haver uma análise em curso ou por guardar. Quem vem da 0.6.0 ou anterior ainda não tem o aviso: a primeira versão com isto entra ao fechar e reabrir a app.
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
- **Limites conhecidos:** (1) a escala por altura do disco tem ~2% de viés nos sintéticos (a deteção apanha as arestas de dentro do contorno): pico +2,5%, altura máxima +2,3% mesmo na variante base. (2) a escala da perspetiva (ver "Perspetiva na vista de frente" em `RESULTADOS.md`) assume câmara nivelada com o eixo ótico a meio do frame; se a câmara estiver inclinada a correção é só aproximada. (3) Compressão forte (JPEG ~10) não deteta os dois discos a 90 px de altura (retângulos de ~10 px de largura): não coberto. (4) Nada disto foi visto com vídeo real de frente.
- **Correção na vista de frente (também agachamento, meio agachamento e supino):** a inclinação dos Resultados estava desalinhada da trajetória quando o vídeo era cortado no início ou filmado em câmara lenta (usava o tempo do ficheiro em vez do tempo da trajetória); `tiltSeries` corrige-o.
- **Histórico:** avisa se o mesmo exercício tem séries de lado e de frente (nos olímpicos: experimental, não se compara com as de lado).

## Decisões em aberto

- [ ] (Adiado com o sprint) No sprint, o tempo começa no primeiro movimento do atleta ou num sinal de partida?
- [ ] (Adiado com o sprint) Que distâncias de sprint se testam (por exemplo 0–10–20–30 m)?
- [ ] Quais são as cargas fixas de referência por exercício, para comparar ao longo da época?
- [ ] Objetivo por exercício no Histórico (a coluna "Objetivo" da folha do Tiago)?
- [ ] Peso morto como exercício?
- [x] Referência: há células fotoelétricas (sprint), disponíveis no próximo mês. Encoder linear: por confirmar.
- [ ] Onde ficam os dados na fase 3 e quem gere as contas?
- [x] Stack confirmada a 2026-12-17: a proposta do CLAUDE.md, com `vite-plugin-pwa` para o modo offline. Objetivo: a app corre toda no telemóvel, sem o PC.

### Android (anotado a 2026-12-18, adiado)

Ainda não foi testada num Android. Deve funcionar no Chrome (as mesmas APIs que o Chromium dos testes), mas falta confirmar:

- **Câmara lenta:** depende da marca. Uns guardam o ficheiro esticado a ~30 fps, como o iPhone; outros guardam-no mesmo a 120/240 fps. A app já trata os dois casos (corrigido a 2026-12-22, a nota anterior dizia que não): o fator é fps de gravação ÷ fps do ficheiro (`slowFactor`), por isso um ficheiro a 120 fps dá fator 1. Falta confirmar num telemóvel real que os fps do ficheiro são bem lidos.
- O desempenho em telemóveis médios.
- Os textos do guia que só servem para iPhone.

Primeiro teste: um colega com Android faz um teste de queda a 60 fps e um agachamento.
