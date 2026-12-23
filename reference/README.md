# Referência

Material de partida. Não é código de produção: serve para consultar e portar.

## demo-v1.html

A demo testada no iPhone a 2026-12-17. Abre diretamente no navegador. Tem tudo num ficheiro:

- entre `/* ===== core` e `/* ===== fim core`: funções puras de análise e o seguidor NCC (testadas com dados sintéticos);
- o resto: interface, leitura de frames do vídeo, seguimento, gráficos em canvas e histórico em localStorage.

As funções já foram todas portadas para `src/analysis` e `src/tracking`.

Problemas conhecidos:

- O marcador perde-se de vez em quando, sem causa visível (ver `docs/RESULTADOS.md`, "Resultados dos primeiros testes").
- A VM sai cerca de 5% abaixo do real.
- Depende de o utilizador tocar no alvo e calibrar à mão; não deteta o disco.
- O histórico fica em localStorage, sem modelo de dados.

## gen_squat_video.py

Gera `sq.mp4`, um agachamento sintético com velocidades conhecidas, para testar o seguimento de ponta a ponta:

```
pip install numpy opencv-python
python3 gen_squat_video.py
```

Resultado esperado: pico de 0,827 e 0,683 m/s; VM de 0,526 e 0,435 m/s. Na demo, calibrar tocando a 75 px acima e abaixo do centro do disco (150 px = 45 cm).

Para testar a robustez, vale a pena acrescentar variantes: desfocagem de movimento, oclusão parcial do disco, faixas de luz a piscar e ruído de compressão.
