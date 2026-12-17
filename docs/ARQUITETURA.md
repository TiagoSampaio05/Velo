# Arquitetura proposta

Proposta inicial, a confirmar com o Tiago antes de criar o projeto. Os diagramas estão em Mermaid (o GitHub, o VS Code e o WebStorm desenham-nos).

## Princípios

- **Tudo corre no telemóvel.** O vídeo nunca sai do dispositivo; só números (trajetória e métricas) são guardados ou sincronizados.
- **Separar medir de calcular.** O seguimento produz uma trajetória bruta (tempo, x, y, confiança). A análise é um conjunto de funções puras que recebe essa trajetória e devolve métricas. Assim a análise testa-se sem vídeo e pode ser recalculada sobre trajetórias antigas.
- **Seguimento fora da thread principal.** O processamento de frames corre num Web Worker para a interface não bloquear.
- **Guardar a trajetória bruta e a versão do algoritmo** com cada resultado, para se poder recalcular quando o algoritmo melhorar.
- **Testar com vídeos e trajetórias sintéticos** em que o resultado certo é conhecido (ver reference/gen_squat_video.py).

## Visão geral

```mermaid
flowchart LR
  subgraph UI["Interface (ecrãs)"]
    A[Nova análise] --> B[Calibração e alvo]
    B --> C[Resultados]
    C --> H[Histórico]
  end

  subgraph VID["Vídeo"]
    FS[Fonte de frames<br/>requestVideoFrameCallback<br/>ou seek frame a frame]
    TB[Base de tempo<br/>fps do ficheiro e fator de câmara lenta]
  end

  subgraph TRK["Seguimento (Web Worker)"]
    DD[Deteção do disco<br/>contorno circular]
    TT[Seguidor por modelo<br/>NCC, modelo original e atualizado]
    TM[Gestor de seguimento<br/>previsão, fusão, recuperação]
    DD --> TM
    TT --> TM
  end

  subgraph ANA["Análise (funções puras)"]
    CAL[Calibração px para m]
    FIL[Reamostragem e filtro<br/>Butterworth ida e volta]
    SEG[Segmentação de subidas]
    MET[Métricas<br/>VM, VMP, pico, F, P]
    SPR[Sprint<br/>parciais e velocidades]
    PRF[Perfis<br/>carga-velocidade, força-velocidade]
  end

  subgraph DATA["Dados"]
    REPO[(Repositório<br/>IndexedDB)]
    SYNC[(Servidor<br/>fase 3)]
    CSV[Exportar CSV]
  end

  B --> FS
  FS --> TRK
  TB --> ANA
  TM -->|trajetória bruta t, x, y, confiança| CAL
  DD -->|raio do disco| CAL
  CAL --> FIL --> SEG --> MET --> C
  B -->|marcas nos cones| SPR --> C
  C --> REPO
  REPO --> H
  REPO -.-> SYNC
  REPO --> CSV
  REPO --> PRF --> H
```

## Seguimento: estados

O seguimento só pede ajuda ao utilizador depois de tentar recuperar sozinho.

```mermaid
stateDiagram-v2
  [*] --> EscolherAlvo
  EscolherAlvo --> ASeguir: utilizador toca no disco ou na ponta da barra
  ASeguir --> ASeguir: confiança boa
  ASeguir --> Duvidoso: confiança baixa
  Duvidoso --> ASeguir: posição bate com a previsão
  Duvidoso --> Recuperar: vários frames seguidos duvidosos
  Recuperar --> ASeguir: disco ou modelo reencontrado numa área maior
  Recuperar --> PedirAjuda: não reencontrado
  PedirAjuda --> ASeguir: utilizador toca outra vez no alvo
  ASeguir --> Terminado: fim do vídeo ou corte
  Terminado --> [*]
```

## Modelo de dados

```mermaid
erDiagram
  ATLETA ||--o{ SESSAO : tem
  SESSAO ||--o{ SERIE : inclui
  SESSAO ||--o{ SPRINT : inclui
  SERIE ||--o{ REPETICAO : tem
  SERIE ||--|| TRAJETORIA : guarda
  ATLETA {
    string id
    string nome
    number massaCorporalKg
    number alturaCm
    string grupo
  }
  SESSAO {
    string id
    date data
    string local
    string notas
  }
  SERIE {
    string id
    string exercicio
    number cargaKg
    string vista
    number fpsFicheiro
    number fatorCamaraLenta
    number metrosPorPixel
    string versaoAlgoritmo
  }
  REPETICAO {
    number indice
    number vm
    number vmp
    number pico
    number deslocamentoM
    number forcaMediaN
    number forcaPicoN
    number potenciaMediaW
    number potenciaPicoW
  }
  TRAJETORIA {
    array t
    array x
    array y
    array confianca
  }
  SPRINT {
    string id
    array distanciasM
    array temposS
    number massaCorporalKg
    number fatorCamaraLenta
  }
```

## Estrutura de pastas sugerida

```
src/
  analysis/     funções puras: filtros, segmentação, métricas, sprint, perfis
  tracking/     worker, deteção do disco, seguidor NCC, gestor de seguimento
  video/        fonte de frames, deteção de fps e câmara lenta
  storage/      repositório (IndexedDB), exportação CSV, sync (fase 3)
  ui/           ecrãs e componentes
tests/
  analysis/     trajetórias sintéticas com resultado conhecido
  tracking/     frames sintéticos (disco, desfocagem, oclusão, faixas de luz)
reference/      demo v1 e gerador de vídeo sintético
docs/           plano e arquitetura
```

## Onde está cada coisa na demo v1

A demo (reference/demo-v1.html) tem tudo num ficheiro. As funções entre `/* ===== core` e `/* ===== fim core` são a base de `src/analysis` e do seguidor NCC; já foram testadas com dados sintéticos.

| Função da demo | Destino |
| --- | --- |
| `filtfilt`, `lowpass`, `resample`, `deriv` | `src/analysis/signal` |
| `analyse`, `repMetrics` | `src/analysis/lift` |
| ramo `drop` de `analyse`, `solve3` | `src/analysis/dropTest` |
| `sprintSplits` | `src/analysis/sprint` |
| `linfit` | `src/analysis/profiles` |
| `nccScore`, `nccSearch`, `patchAt`, `norm` | `src/tracking/ncc` |
| `step`, `track`, `lost`, `seekLoop` | `src/tracking/manager` e `src/video` |
| `detectFps` | `src/video/timebase` |
