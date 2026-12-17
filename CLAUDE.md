# Velo

App web (PWA) que mede a velocidade, a força e a potência da barra em levantamentos (agachamento, supino, arranque, metida, arremesso) e a velocidade no sprint, só a partir de vídeos filmados no telemóvel. É para uma equipa de atletismo: cada atleta usa no seu telemóvel e o treinador vê o grupo. O dono do projeto é o Tiago (atleta e estudante de engenharia informática).

## Ler antes de começar

1. `docs/PLANO.md`: o plano completo. Decisões, métricas, protocolo de filmagem, validação, resultados dos testes, fases, riscos.
2. `docs/ARQUITETURA.md`: a arquitetura proposta, com diagramas, modelo de dados e o mapa da demo para os módulos novos.
3. `reference/README.md`: a demo v1 que já funciona e o gerador de vídeos sintéticos.

## Estado atual

- Projeto criado (Vite + TS strict + Vitest + vite-plugin-pwa), stack confirmada pelo Tiago a 2026-12-17. Repo: `TiagoSampaio05/Velo` (público); trabalho na branch `develop`, `main` só tem o esqueleto.
- **Feito (lógica pura, 48 testes com respostas conhecidas, sem UI ainda):**
  - `src/analysis`: `signal`, `trajectory`, `lift` (VM, VMP, pico, F, P, perda), `dropTest`, `sprint`, `profiles` (reta carga-velocidade e 1RM).
  - `src/tracking`: `ncc`, `manager` (previsão, modelo original e atualizado, frames duvidosos, recuperação em área maior, confiança frame a frame), `disc` (deteção do disco com autocalibração).
  - `src/video/timebase` (fps por timestamps), `src/storage` (modelo, CSV, repositório IndexedDB, pedido de armazenamento persistente).
- **Interface (fluxo Nova análise → Calibração → A analisar → Resultados) feita e testada no Chrome de secretária com um vídeo sintético** (`src/ui`, `src/video/source.ts`, `src/tracking/{worker,client,protocol}.ts`). O seguimento e a deteção do disco correm num Web Worker; o vídeo é lido frame a frame por seek. Início lista as análises guardadas; Guardar grava no IndexedDB. Sprint, Histórico e Definições são só marcadores ("em desenvolvimento").
- **Falta:** testar no iPhone; ecrãs Histórico e Definições; Sprint adiado até o ginásio estar validado (ver `PLANO.md`); vista de frente; teste de queda na interface; deploy no Pages (ativar Settings › Pages › GitHub Actions; o repo é público, por isso não precisa de plano pago); ícones definitivos.
- Fase atual: entre a 0 e a 1 (ver `docs/PLANO.md`, secção Fases).

### Problemas e pendentes para o Tiago ver

- **Nada disto foi validado com vídeo real do iPhone.** Os limiares do `Tracker` (0,45 aceitar, 0,25 duvidoso, 0,6 recuperar) vêm da demo ou foram escolhidos sobre frames sintéticos. Precisam de vídeos reais (supino e agachamento no iPhone, 60 fps) antes de se dizer que o seguimento é fiável.
- **Layout de telemóvel (390 px) não foi visto**: o Chrome de teste não deixou mudar a viewport. Rever no iPhone: vídeo a 55% da altura, controlos, recorte com as pegas, tabela de resultados com scroll horizontal.
- **Pipeline completo com o vídeo sintético (`reference/gen_squat_video.py`, 60 fps):** picos 0,82 e 0,68 m/s (certo: 0,827 e 0,683); **VM 0,50 e 0,42 m/s (certo: 0,526 e 0,435, ~5% abaixo)**, igual à demo. Nos testes só com a trajetória ideal a VM dá 0,518 e 0,435, por isso o défice vem do ruído do seguimento e da escala (ver a seguir) a alargar a janela da subida. Por corrigir.
- **Escala pelo disco com ~1,3% de erro** (152 px medidos para 150 reais), o que contamina todas as velocidades. Afinar o ajuste de círculo ou deixar corrigir o diâmetro à mão; validar com o teste de queda.
- **Deteção do disco:** foi preciso trocar o limiar de contorno (percentil) e escolher o círculo concêntrico maior, senão apanhava o miolo. Só testada com discos sintéticos.
- **Seguimento a ~1 s por vídeo de 5 s no Mac** (seek frame a frame + worker). No iPhone pode ser bem mais lento: medir.
- **Tempo dos frames é nominal (k/fps)**; vídeos de fps variável do iPhone podem dar tempos errados. Rever com vídeo real.
- O Vite recarrega a página a cada edição e perde o estado do fluxo: normal em desenvolvimento.
- **Câmara lenta do iPhone (prioridade 6) por fazer:** só existe `fpsFromTimestamps`; o fator tem de ser perguntado ao utilizador ou validado com o teste de queda. O início e o fim do vídeo estão a velocidade normal, o que precisa de um vídeo real para se perceber.
- **`detectDisc` demora ~0,6 s num frame de 720×540 no Mac** (corre uma vez, na calibração). No iPhone vai ser mais lento: medir, e se preciso reduzir o frame para metade ou correr no worker.
- **Disco só testado com discos sintéticos** (cinzento escuro com anel). Discos reais têm logótipos, reflexos e cores diferentes; pode ser preciso afinar o limiar de contorno.
- **Resta ~1,6% de défice na VM da 1.ª subida sintética** (a fronteira da subida fica ~0,02 s antes do início real, por causa do filtro). Não corrigido: o cruzamento por zero piora (ver `docs/PLANO.md`).
- **Erro da demo v1 corrigido:** um alvo a menos de r px da borda gerava um modelo descentrado.
- **Dependência com aviso do `npm audit`** (moderado, `glob` dentro do `workbox-build`, só no build). A correção forçada troca de versão do plugin PWA.
- O `gh` ficou com a conta `TiagoSampaio05` ativa.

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
7. Resto da fase 1: ecrãs do plano, histórico em IndexedDB, exportação CSV e vista de frente. **Sprint por cones adiado** para depois de o ginásio (supino, agachamento, olímpicos) estar validado.

## Regras do domínio (não mudar sem atualizar o plano)

- Decisões de 2026-12-17 (ver `docs/PLANO.md`): prioridade ao ginásio, sprint adiado; todos os discos do ginásio parecem ser de 45 cm (o valor por defeito da calibração serve); o clube tem células fotoelétricas, mas só no próximo mês, e são para o sprint, por isso a validação do ginásio faz-se por enquanto com o teste de queda e a fita métrica (encoder linear por confirmar).

- Unidades SI. g = 9,81 m/s². y positivo para cima. Massa = massa total da barra (barra + discos), em kg.
- Tempo real = tempo do ficheiro / fator de câmara lenta.
- Filtro: Butterworth passa-baixo de 2.ª ordem, aplicado ida e volta, depois de reamostrar a frequência constante. Corte por defeito: 6 Hz (agachamento, supino), 8 Hz (olímpicos), 10 Hz (teste de queda), sempre abaixo de 0,3 × fs.
- Velocidade e aceleração por diferenças centrais da posição filtrada.
- Subida (fase concêntrica): velocidade vertical positiva, com deslocamento mínimo por exercício (12 cm agachamento, 8 cm supino, 25 cm arranque, 20 cm metida, 10 cm arremesso).
- VMP: média da velocidade desde o início da subida até ao primeiro instante, depois do pico, em que a aceleração fica abaixo de −g.
- F = m · (g + a); P = F · v. É a força na barra, não a força no chão.
- Perda de velocidade = (melhor VMP − VMP da última repetição) / melhor VMP.
- Velocidades mínimas para estimar o 1RM (aproximadas, a afinar por atleta): 0,31 m/s agachamento, 0,17 m/s supino.

## Números de referência para testes

| Caso | Entrada | Resultado esperado | Demo v1 dá |
| --- | --- | --- | --- |
| Agachamento sintético | Subidas de 50 cm em 0,95 s e 1,15 s, perfil cosseno, 60 fps (`reference/gen_squat_video.py`) | Pico 0,827 e 0,683 m/s; VM 0,526 e 0,435 m/s | Pico 0,83 e 0,69; VM 0,50 e 0,42 |
| Queda livre sintética | Queda de 1,2 m filmada a 240 fps e lida a 30 fps (fator 8) | g = 9,81 m/s² com fator 8; fator sugerido 8 quando analisado com fator 1 | 9,81 e 8,0 |

## Limitações do iPhone e do Safari a ter em conta

- `requestVideoFrameCallback` existe no Safari 15.4+. Manter o modo de seek frame a frame como alternativa.
- O vídeo tem de ser `muted` e `playsinline` para tocar sem gesto do utilizador.
- O formato normal do iPhone é HEVC; alguns Android não o abrem.
- Ao escolher um vídeo da galeria, o Safari pode comprimi-lo. Ainda não foi testado se isso afeta a precisão.
- `getImageData` só da região de procura, não do frame inteiro.

## O que não fazer

- Não enviar vídeos para nenhum servidor.
- Não criar backend nem contas antes da fase 3.
- Não mudar definições de métricas sem atualizar `docs/PLANO.md` e este ficheiro.
- Não tornar o autocolante obrigatório.

## Comandos

- `npm run dev -- --host`: servidor de desenvolvimento acessível no iPhone (mesma Wi-Fi).
- `npm run build`: typecheck + build + service worker (`dist/`).
- `npm test`: Vitest (`tests/**/*.test.ts`). `npm run typecheck`: só o tsc.
- Deploy (GitHub Pages): `BASE=/Velo/ npm run build`. A app instalada no iPhone funciona offline, sem o PC.
