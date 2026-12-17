# Velo

App web (PWA) que mede a velocidade, a força e a potência da barra em levantamentos (agachamento, supino, arranque, metida, arremesso) e a velocidade no sprint, só a partir de vídeos filmados no telemóvel. É para uma equipa de atletismo: cada atleta usa no seu telemóvel e o treinador vê o grupo. O dono do projeto é o Tiago (atleta e estudante de engenharia informática).

## Ler antes de começar

1. `docs/PLANO.md`: o plano completo. Decisões, métricas, protocolo de filmagem, validação, resultados dos testes, fases, riscos.
2. `docs/ARQUITETURA.md`: a arquitetura proposta, com diagramas, modelo de dados e o mapa da demo para os módulos novos.
3. `reference/README.md`: a demo v1 que já funciona e o gerador de vídeos sintéticos.

## Estado atual

- Existe uma demo num só ficheiro (`reference/demo-v1.html`), testada pelo Tiago no iPhone com supino em velocidade normal. Funciona, mas o marcador perde-se de vez em quando.
- Projeto criado (esqueleto Vite + TS strict + Vitest + vite-plugin-pwa), stack confirmada pelo Tiago a 2026-12-17. Falta portar a demo.
- Fase atual: entre a 0 e a 1 (ver `docs/PLANO.md`, secção Fases).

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
3. Robustez do seguimento:
   - comparar com o modelo original e com o atualizado e ficar com o melhor;
   - aceitar frames duvidosos que batem com a previsão;
   - recuperar sozinho numa área maior antes de pedir ajuda;
   - registar a confiança frame a frame, para diagnóstico.
4. **Deteção do disco** (contorno circular, centro = ponta da barra) com autocalibração pelo diâmetro (45 cm por defeito). Não depender de autocolantes: não é viável colá-los em todos os discos.
5. Seguir a ponta metálica da manga como alternativa quando o disco estiver tapado. Evitar logótipos, que rodam com o disco.
6. Câmara lenta do iPhone: detetar ou perguntar o fator e validar com o teste de queda. O início e o fim de um vídeo em câmara lenta do iPhone estão a velocidade normal.
7. Resto da fase 1: ecrãs do plano, histórico em IndexedDB, exportação CSV, sprint por cones, vista de frente.

## Regras do domínio (não mudar sem atualizar o plano)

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
- Deploy (GitHub Pages): `BASE=/Veto/ npm run build`. A app instalada no iPhone funciona offline, sem o PC.
