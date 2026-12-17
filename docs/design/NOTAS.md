# Design da interface

`index.html` + `styles.css`: mockups dos 8 ecrãs feitos com o ChatGPT (2.ª versão, 2026-12-17), revistos e aprovados como base. São referência visual: não é código de produção. Usar as variáveis CSS (cores, raios, espaçamentos) e a estrutura dos ecrãs; os dados nos mockups são de exemplo.

A barra "Mockups" no topo e as notas "Estados: …" em cada ecrã são só para navegar nos mockups e documentar estados: não fazem parte da app.

## Corrigir ao implementar

- **Tamanhos de letra:** ainda há 19 regras com 9 a 11 px (`.eyebrow`, `.field label`, `.hint`, `.status`, `.table-head`, `.video-top`, eixos dos gráficos, unidades nos cartões de métrica, etiqueta "Melhor", botões "Repor alvo"/"Confirmar alvo"/"Corrigir alvo"). Regra: corpo ≥ 16 px, rótulos ≥ 13 px, nada abaixo de 12 px.
- **Maiúsculas espaçadas:** ainda aparecem em "ANÁLISE EM CURSO", "ALVO SEGUIDO", "DESLOCAMENTO", "MELHORES ResultadoS" (este com gralha). Usar sentence case: "Melhores resultados".
- **Ortografia (Acordo de 1990):** "Disco detectado", "Diâmetro detectado", "Repetições detectadas" → "detetado(s)".
- **Fonte mono sem alternativa:** 18 declarações `font: … "DM Mono"` não têm `monospace` como alternativa; se a fonte não carregar, os números aparecem com serifa. Acrescentar `, ui-monospace, monospace`.
- **Funcionar sem rede:** a app é PWA offline; incluir as fontes (DM Sans, DM Mono) no build em vez de as ir buscar ao Google Fonts.
- **Gráfico da trajetória:** o desenho dos mockups é ilustrativo. Na app, desenhar a trajetória real com a mesma escala nos dois eixos (cm), senão um desvio de 3 cm parece enorme.
- **Segmentos do sprint:** rótulos como "10–20 m" partem-se em duas linhas a 390 px; dar mais largura à coluna ou reduzir o espaçamento.
- **Tema escuro:** as variáveis existem (`body.dark`), mas os ecrãs só foram revistos no tema claro. Rever o contraste no escuro.
