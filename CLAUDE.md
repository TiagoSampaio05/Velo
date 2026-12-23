# Velo

App web (PWA) que mede a velocidade, a força e a potência da barra (agachamento, meio agachamento, supino, arranque, metida, arremesso) só a partir de vídeos filmados no telemóvel. É para uma equipa de atletismo: cada atleta usa no seu telemóvel e o treinador vê o grupo. O dono do projeto é o Tiago (atleta e estudante de engenharia informática).

## Onde está o quê

Lê o que a tarefa pedir, não tudo:

| Ficheiro | Quando |
| --- | --- |
| `docs/PLANO.md` | Antes de mexer numa métrica, numa regra ou no comportamento da app: decisões e porquês, protocolo de filmagem, fases |
| `docs/RESULTADOS.md` | Antes de mexer no seguimento, no filtro ou na escala: o que já se mediu, tentou e falhou, com números |
| `docs/ARQUITETURA.md` | Para saber em que módulo está cada coisa e como os dados se guardam |
| `docs/guia/*.md` | Textos que a app mostra (guias e métricas). Se a app mudar, muda-os também |
| `docs/dados/` | Resultados reais de testes sem vídeo (CSV) e o seu `LEIA-ME.md` |
| `docs/design/` | Mockups aprovados (`NOTAS.md`) e a revisão da interface, já concluída (`REVISAO-UI.md`). Consulta |
| `reference/` | A demo v1 e o gerador de vídeo sintético. Só histórico |

## Como trabalhar

- **Português de Portugal** com o Tiago, na interface e nos documentos. Código e identificadores em inglês (os nomes de domínio já em português ficam).
- **Um pedido claro é para fazer até ao fim:** investigar, implementar, testar e documentar, sem parar a pedir licença a cada passo. Pára e pergunta só quando a escolha muda o que o Tiago vai ver ou medir e o pedido não a decide, quando dois pedidos se contradizem, ou antes de algo que não se desfaz (apagar dados, reescrever o histórico do git).
- **Primeiro a causa, depois a correção.** Reproduz o problema e mede-o antes de mudar código. Se a causa não for a que o pedido supõe, diz isso em vez de corrigir o que foi pedido.
- **Um algoritmo só muda com prova:** um teste com resposta conhecida (sintético) e, se houver vídeo real desse caso, os números antes e depois. Um critério nunca se afrouxa para um teste passar: fica marcado como falha conhecida, com a razão em `RESULTADOS.md`.
- **Mudou o resultado numérico de uma análise? Sobe `ALGORITHM_VERSION`** (`src/analysis/version.ts`) no mesmo commit. Cada análise guardada leva essa versão; é o que permite saber quais recalcular.
- **Nunca dizer que a app é precisa** sem o teste de validação correspondente (`PLANO.md`, Validação). Diz o que foi testado e em que condições, e separa sempre sintético de real.
- **Prefere simplificar.** Antes de acrescentar uma regra, um limiar ou um caminho de recuperação, vê se um caso real o exige. Se um que já existe nunca é usado nos vídeos reais, propõe retirá-lo.
- **Decisões ficam escritas**, com data, no `PLANO.md`, no mesmo commit. Medições e experiências vão para o topo do `RESULTADOS.md`. Aqui só entra o que é preciso saber em todas as tarefas.
- **No fim de cada tarefa:** `npm run typecheck`, `npm test` e, se a interface mudou, `npm run test:e2e`; entrada no `CHANGELOG.md` em "Por lançar"; commit e push da `develop` (o CI só corre com o push). No resumo, diz o que ficou por fazer e o que não foi testado.

## Estado (0.7.0, 2026-12-23)

- **Feito:** os seis levantamentos, de lado e de frente (nos olímpicos de frente é experimental), teste de queda, semanas de testes com 1RM real e estimado, resultados sem vídeo, histórico, CSV e cópias de segurança, modo instalado no iPhone.
- **Validado com vídeo real, pouco:** um agachamento (70 kg, discos vermelhos), um supino (55 kg, discos amarelos), uma barra falsa e duas quedas. Sem encoder nem fita métrica.
- **Só com sintéticos:** toda a vista de frente, o meio agachamento, os olímpicos, a recuperação pelo disco de trás. O comportamento de app (toques, Wake Lock, voltar) só em Chromium.
- **A seguir:** fita métrica (comparar com a **descida**, não com o "Deslocamento": ver `PLANO.md`, Validação), repetibilidade, outras cores de disco. O sprint está adiado até o ginásio estar validado.

## Regras do domínio (não mudar sem atualizar o plano)

- SI; g = 9,81 m/s²; y positivo para cima. Massa = barra + discos, em kg.
- Tempo real = tempo do ficheiro ÷ fator de câmara lenta (fps de gravação ÷ fps do ficheiro). O fator pergunta-se: os metadados do .mov não o dizem.
- Filtro: Butterworth de 2.ª ordem, ida e volta, depois de reamostrar. Corte de 6 Hz (agachamento, meio agachamento, supino), 8 Hz (olímpicos), 10 Hz (queda), sempre abaixo de 0,3 × fs. É o corte real (−3 dB) das duas passagens: cada uma desenha-se com fc ÷ 0,802 (`filtfilt`).
- Velocidade e aceleração por diferenças centrais.
- Subida: velocidade vertical positiva, com deslocamento mínimo de 12 cm (agachamento), 10 (meio agachamento), 8 (supino), 25 (arranque), 20 (metida), 10 (arremesso).
- **Deslocamento** = do ponto mais baixo ao mais alto da subida. **Descida** = do ponto mais alto antes da repetição (de pé, ou braços esticados) ao fundo; não há nos olímpicos.
- VM = deslocamento entre as fronteiras da subida ÷ tempo. VMP = o mesmo, até ao primeiro instante depois do pico com a < −g.
- F = m · (g + a), P = F · v: na barra, não no chão.
- Perda de velocidade = (melhor VMP − VMP da última repetição) ÷ melhor VMP.
- Subidas que não são repetições (tirar, passos de saída, pousar) não contam: regras em `src/analysis/validity.ts`. Não se aplicam aos olímpicos.
- Velocidade mínima de referência para o 1RM: 0,31 m/s agachamento, 0,33 meio agachamento, 0,17 supino. A pessoal vem só de semanas anteriores, e uma repetição máxima acima de 0,45 m/s (agachamentos) ou 0,35 (supino) não conta para ela.
- **O meio agachamento nunca se mistura com o agachamento:** perfil, 1RM, velocidade mínima, semanas, histórico, filtros e CSV à parte.
- **Dois discos à vista é normal.** Alvo e escala vêm só do disco da frente (o maior); o de trás é só uma pista. Não há avisos nem textos a pedir para o esconder.
- **Vista de frente:** só movimento vertical e inclinação. Nunca se compara com séries de lado. Nos olímpicos é experimental, só em câmara lenta, e a vista recomendada é de lado.
- **Resultado sem vídeo:** conta para a carga máxima e o 1RM real; nunca para nada que use velocidade.

## O que não fazer

- Enviar vídeos para algum lado, criar servidor ou contas (fase 3), ou pôr vídeos no git (o repositório é público; `test-videos/` está ignorado).
- Merge para a `main` sem pedido do Tiago.
- Autocolantes obrigatórios.
- Voltar a tentar, sem motivo novo: fronteiras da subida pelo cruzamento por zero, seguimento em frame reduzido (`RESULTADOS.md`).

## iPhone e Safari

- A app é para usar **instalada no ecrã principal**, sem barra do Safari: cada ecrã que não é separador tem seta de voltar, e voltar nunca abandona uma análise em curso ou por guardar sem perguntar (`beforeLeave`).
- Nada seleciona texto nem abre menus ao manter premido, exceto inputs (16 px). `:hover` só em `@media (hover: hover)`.
- Vídeo `muted` e `playsinline`, lido por seek com o `mediaTime` do `requestVideoFrameCallback` (Safari 15.4+).
- Em http pela rede local não há contexto seguro: `crypto.randomUUID` e `navigator.storage` não existem (usa `newId()`).
- O WhatsApp recomprime os vídeos e converte a câmara lenta em velocidade normal: vídeos de teste por AirDrop ou Ficheiros.

## Comandos

- `npm run dev -- --host`: desenvolvimento. Recarrega a cada gravação: **não serve para testar no ginásio**.
- `npm run build && npm run preview -- --host`: a versão compilada na rede local (porta 4173). `dev:https` e `preview:https` dão contexto seguro com certificado autoassinado. O modo instalado testa-se no GitHub Pages.
- `npm test`: Vitest. `tests/synthetic/` tem os vídeos sintéticos com resposta conhecida (VM e pico a menos de 5%, deslocamento a menos de 2 cm; falhas conhecidas em `KNOWN_FAILING`). `tests/integration/` usa os vídeos reais e salta sem eles ou sem `python3` com OpenCV: **o CI não os corre**, por isso corre-os no Mac quando mexeres no seguimento. Para ver os números: `--disable-console-intercept`.
- `npm run test:e2e`: Playwright sobre o build, por localhost e pelo IP da rede em http. Capturas dos ecrãs nos dois temas em `tests/e2e/.tmp/shots/`.

## Releases

Tudo o que vai para a `main` é uma release e vai para https://tiagosampaio05.github.io/Velo/. Semver 0.x e pré-lançamento até estar validado (minor para funcionalidades, patch para correções).

1. CI verde na `develop`.
2. `npm version X.Y.Z --no-git-tag-version`; no `CHANGELOG.md`, "Por lançar" passa a `[X.Y.Z] - data`.
3. PR `develop` → `main`, merge, tag anotada `vX.Y.Z`, `gh release create` com as notas do changelog.
4. Confirmar que o Deploy acabou e que a app abre com a versão nova. Se falhar, repetir só os jobs falhados (`gh run rerun <id> --failed`) ou lançar um run novo (`gh workflow run Deploy --ref main`); nunca o run inteiro.
5. Merge da `main` na `develop`, com push.
