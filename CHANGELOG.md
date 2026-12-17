# Changelog

Todas as alterações relevantes deste projeto ficam registadas aqui.
O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-PT/1.1.0/) e o projeto usa [versionamento semântico](https://semver.org/lang/pt-BR/) (0.x enquanto não estiver validado com vídeos reais).

## [Por lançar]

## [0.1.1] - 2026-12-17

Continua a ser um **pré-lançamento: ainda não foi validada com vídeos reais do iPhone.**

### Alterado

- **Tempo real de cada frame:** depois de cada seek usa-se o `mediaTime` do `requestVideoFrameCallback` em vez do instante nominal k/fps. Vídeos de fps variável (iPhone) deixam de dar velocidades erradas; um frame repetido é ignorado. Teste com um troço a 40 fps no meio de um vídeo a 60.
- **Escala do disco mais exata:** o centro e o raio do disco passam a ser ajustados por um ajuste geométrico (Gauss-Newton) só com contorno forte e radial. No vídeo sintético o diâmetro medido passou de 152 para 151 px (o disco desenhado tem ~151 px na meia intensidade do rebordo) e a VM de 0,50/0,42 para 0,51/0,43 m/s.

## [0.1.0] - 2026-12-17

Primeira versão. **Pré-lançamento: ainda não foi validada com vídeos reais do iPhone.**

### Adicionado

- Fluxo **Nova análise → Calibração → A analisar → Resultados** para agachamento, supino, arranque, metida e arremesso, só a partir de vídeo.
- **Deteção do disco** com autocalibração (diâmetro de 45 cm por defeito) e alvo manual com lupa quando a deteção falha.
- **Seguimento da barra** num Web Worker: previsão do movimento, comparação com o modelo original e o atualizado, frames duvidosos aceites quando batem com a previsão, recuperação numa área maior e confiança registada frame a frame.
- **Métricas por repetição:** VM, VMP, pico de velocidade, deslocamento, força e potência (média e de pico) e perda de velocidade na série. Gráficos da velocidade e da trajetória com dados reais.
- **Histórico local** em IndexedDB (Guardar análise) e lista das últimas análises no Início. Exportação CSV pronta na camada de dados, sem ecrã ainda.
- **Teste de queda livre** (validação do fator de câmara lenta) na camada de análise, sem ecrã ainda.
- App instalável (PWA) e **a funcionar sem rede**, com as fontes incluídas no build.
- Tema claro e escuro; versão da app visível no fundo do Início.
- CI no GitHub (tipos, testes e build) e deploy automático no GitHub Pages.

### Limitações conhecidas

- **Não validada com vídeo real:** os limiares do seguimento e da deteção do disco foram afinados com frames e vídeos sintéticos. O layout em ecrã de telemóvel e os tempos de processamento no iPhone ainda não foram vistos.
- **VM cerca de 5% abaixo do valor real** no pipeline completo com o vídeo sintético (picos certos). A escala pelo disco tem cerca de 1,3% de erro.
- **Os tempos dos frames são nominais** (1/fps); vídeos de fps variável podem dar tempos errados.
- **Câmara lenta do iPhone:** o fator é escolhido à mão e ainda não foi validado com o teste de queda.
- **Por fazer:** Sprint (adiado até o ginásio estar validado), Histórico, Definições, vista de frente e teste de queda na interface.

[Por lançar]: https://github.com/TiagoSampaio05/Velo/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/TiagoSampaio05/Velo/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/TiagoSampaio05/Velo/releases/tag/v0.1.0
