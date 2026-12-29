# Arquitetura

Como a Velo está feita na 0.7.1 (atualizado a 2026-12-29). Os diagramas estão em Mermaid. As decisões e os porquês estão no [`PLANO.md`](PLANO.md).

## Princípios

- **Tudo corre no telemóvel.** O vídeo nunca sai do dispositivo; só se guardam números (trajetória e métricas).
- **Medir é uma coisa, calcular é outra.** O seguimento produz uma trajetória bruta (tempo, x, y, confiança); a análise são funções puras que a transformam em métricas. A análise testa-se sem vídeo e pode voltar a correr sobre trajetórias antigas.
- **O seguimento corre num Web Worker,** para a interface não bloquear.
- **Guarda-se a trajetória bruta e a versão do algoritmo** (`ALGORITHM_VERSION`) com cada análise. O que é derivado (perfil, 1RM estimado, velocidade mínima pessoal, evolução) calcula-se ao mostrar e nunca se guarda.
- **Sem framework na interface:** TypeScript, HTML e CSS diretos. Dependências de execução: só as fontes.

## Do vídeo aos resultados

```mermaid
flowchart LR
  F[Ficheiro de vídeo] --> SRC["video/source<br/>seek frame a frame,<br/>máx. 720 px, mediaTime"]
  SRC -->|cinzento + cor| W

  subgraph W["Web Worker (tracking/)"]
    direction TB
    D["disc<br/>deteção do disco e escala"]
    P["pair<br/>disco de trás, se se confirmar"]
    DT["discTracker<br/>de lado: contorno circular"]
    FD["frontDisc<br/>de frente: dois discos de perfil"]
    MG["manager<br/>bola do teste de queda (NCC)"]
    D --> DT
    P --> DT
  end

  W -->|"trajetória bruta<br/>t, x, y, confiança"| PC["perspective<br/>(só de frente)"]
  PC --> TR

  subgraph A["analysis/ (funções puras)"]
    direction TB
    TR["trajectory + signal<br/>px para m, tempo real,<br/>reamostrar, filtrar, derivar"]
    L["lift<br/>subidas, VM, VMP, pico, F, P"]
    V["validity + plausibility<br/>o que conta, o que é estranho"]
    TR --> L --> V
  end

  V --> R[Resultados]
  R -->|guardar| DB[(IndexedDB)]
  DB --> H["history + testWeeks + profiles<br/>perfil, 1RM, evolução"]
  H --> HI[Histórico]
```

Enquanto o worker segue um frame, a interface já lê o seguinte.

## Seguimento de lado: o que acontece em cada frame

Constantes em `DISC_DEFAULTS` (`src/tracking/discTracker.ts`).

```mermaid
stateDiagram-v2
  [*] --> Bom: disco confirmado na calibração
  Bom --> Bom: círculo perto da previsão, com contorno
  Bom --> Duvidoso: pouco contorno ou salto pequeno
  Duvidoso --> Bom
  Bom --> Recuperado: disco da frente tapado, posição pelo de trás
  Recuperado --> Bom
  Duvidoso --> Falha: 6 duvidosos seguidos
  Bom --> Falha: nada plausível
  Falha --> Recuperado: reencontrado numa área 3× maior
  Falha --> Ajuda: 12 falhas, ou 20 frames sem confiança
  Ajuda --> Bom: o utilizador toca no disco
```

De frente cada disco segue-se em separado e, se um se perder, usa-se o outro mais o desnível. Não há ajuda manual: se os dois se perderem, a análise fica com o que já tem.

## Dados

IndexedDB `velo`, versão 4 (`src/storage/repo.ts`, tipos em `src/storage/model.ts`).

```mermaid
erDiagram
  ATHLETE ||--o{ SERIES : faz
  SESSION ||--o{ SERIES : "tem (um dia)"
  TESTWEEK |o--o{ SERIES : "agrupa (só testes)"
  SERIES ||--o{ REP : "reps e naoContadas"
  SERIES ||--|| TRAJETORIA : guarda
  SESSION ||--o{ DROP : tem

  ATHLETE { string id
    string nome }
  SESSION { string id "AAAA-MM-DD"
    string data }
  TESTWEEK { string id
    string nome
    string mes "AAAA-MM" }
  SERIES { string id
    string exercicio
    number cargaKg
    string vista "lado ou frente"
    number fpsFicheiro
    number fatorCamaraLenta
    number metrosPorPixel
    number versaoAlgoritmo
    string guardadaEm
    bool semVideo
    bool falhada
    number achatamento
    number difDiscos "só de frente"
    array verificar }
  REP { number mv
    number mpv
    number pv
    number disp
    number desc "descida; não há nos olímpicos"
    number fm_fp
    number pm_pp
    number incl "só de frente" }
  TRAJETORIA { array t
    array x
    array y
    array confianca
    array estado "bom, duvidoso, recuperado"
    array inclinacao "só de frente" }
  DROP { number gMs2
    number erroPct
    number fatorSugerido }
```

- **Recalcular** (`storage/recalc.ts`): refaz as análises com `versaoAlgoritmo` anterior a partir da trajetória guardada. As decisões do utilizador (`analysis/decisions.ts`) encontram a subida pelo instante do pico.
- Loja `drafts`: um só rascunho, a análise por guardar, para sobreviver a um recarregamento.
- Loja `sprints`: criada, sem uso (sprint adiado).
- De frente, `y` guarda-se já em milímetros (`metrosPorPixel` = 0,001) e `x` é 0.
- **Cópia de segurança** (`backup.ts`, formato v2): JSON com tudo menos o rascunho. Junta-se pelo id, numa só transação; com o mesmo id fica a versão com `alteradaEm` mais recente (o `put` do repositório põe a data; sem ela vale `guardadaEm`; com datas iguais, a do algoritmo mais novo e depois a da cópia). É também assim que o treinador recebe os dados dos atletas.
- **Lembrete e partilha da cópia:** `backupDue` (`backup.ts`) decide, `src/ui/saveBackup.ts` partilha ou descarrega; usam-no o Início e as Definições.
- **Registos estranhos** (`check.ts`): a mesma verificação recusa uma cópia e deixa de fora de `repo.all` o que os ecrãs não sabem mostrar. `repo.strange` conta-os.
- **Preferências** (tema, últimos valores): `localStorage`, por `ui/prefs.ts`.

## Pastas

| Pasta | O que tem |
| --- | --- |
| `src/analysis` | Funções puras. `exercises` (parâmetros de cada exercício), `signal`, `trajectory`, `lift`, `validity`, `plausibility`, `profiles`, `history`, `testWeeks`, `tilt`, `olympicFront`, `dropTest`, `autotrim`, `views`, `decisions` (o que o utilizador incluiu ou excluiu), `version`; `sprint` está pronto e sem ecrã |
| `src/tracking` | Visão por computador e o worker. `disc`, `pair`, `ellipse`, `ring`, `discTracker` (de lado); `frontDisc`, `perspective` (de frente); `manager`, `ncc` (bola); `worker`, `client`, `protocol` |
| `src/video` | Leitura de frames (`source`: um seek só tem sucesso com um frame desenhado), o que o ficheiro diz de si (`movie`: fps e data, do cabeçalho `moov`), fps e fator de câmara lenta |
| `src/storage` | IndexedDB, verificação dos registos, cópias, CSV, apagar, recalcular, resultados sem vídeo |
| `src/ui` | Navegação (`app`), estado da análise em curso (`state`), gráficos, guias, diálogos; um ficheiro por ecrã em `screens/` |
| `tests` | Unitários por módulo; `synthetic/` (vídeos gerados, resposta conhecida); `integration/` (vídeos reais, só no Mac); `e2e/` (Playwright) |

## Instalação e publicação

Site estático no GitHub Pages, com service worker (`vite-plugin-pwa`) para funcionar sem rede. A versão nova instala-se e espera pelo "Atualizar" ou pela reabertura da app (`src/ui/update.ts`). CI na `develop` (typecheck, testes, build, e2e); o push na `main` publica. O fluxo está no `CLAUDE.md`, "Releases".
