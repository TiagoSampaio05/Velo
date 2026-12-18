# Revisão da interface (v0.4.0, iPhone, tema escuro)

Lista acumulada de problemas de formatação. Primeira parte: prints do iPhone do Tiago, 2026-12-18. A revisão completa no Chrome a 390 px vem depois da vista de frente e do meio agachamento.

## Em todo o lado

1. **O conteúdo passa por baixo da barra de estado.** Ao fazer scroll, o texto fica por baixo da hora e da bateria (Definições, Resultados). Falta `env(safe-area-inset-top)` e uma faixa de fundo opaca (ou com blur) no topo.
2. **Texto em mono com espaçamento exagerado.** Os eixos dos gráficos ("0 s  2 s"), os chips ("2 de 3", "55,0 kg", "m/s", "cm"), as unidades ("26,9 %", "51,0 cm") e a versão aparecem com letter-spacing largo, como se herdassem o das eyebrows. O zero cortado (Ø) lê-se mal em "Ø,Ø" e "Ø s". Para os números, usar a fonte principal com `font-variant-numeric: tabular-nums` e reservar a mono para pouca coisa, sem letter-spacing.
3. **Separador "Sprint" na barra de baixo** com o sprint adiado. Esconder, ou marcar como "Em breve" e desativar.

## Definições

4. "Ver o guia" e "Como fazer uma semana de testes" estão colados um ao outro (falta gap) e têm larguras diferentes. Dois botões com o mesmo estilo e largura, ou duas linhas de lista com seta.
5. O campo "Nome do novo atleta" e o botão "Acrescentar" têm alturas diferentes e os topos desalinhados.
6. "Valores por defeito" e o rótulo "Exercício por defeito" estão colados. O campo do diâmetro ocupa 60% da largura e o select 100%. Há espaço vazio a mais no fundo do cartão Medição.
7. "Armazenamento persistente: sim…" está colado aos botões de cópia (falta margem em cima). O texto da cópia de segurança é longo para o telemóvel: encurtar ou pôr um "Saber mais".

## Resultados

8. **Cartão da potência com a legenda errada:** "690 W" com "Força na barra, não no chão". Deve dizer potência ("Potência na barra, não no chão").
9. O ícone (?) da "Perda de velocidade" fica por cima do título.
10. **Gráfico da velocidade:** o rótulo "tirar da barra" sobrepõe-se ao "2,0" do eixo e ao rótulo "1". Os rótulos das subidas têm de evitar o eixo e uns aos outros (encurtar para "tirar", pôr na vertical ou dentro da faixa). Na legenda, a segunda linha de "Não contadas: toca numa subida…" não fica indentada com o texto.
11. **Trajetória:** o rótulo "tirar da barra" passa por cima da curva. "Deslocamento vertical: 51,0 cm" e "Desvio horizontal: 3,4 cm" partem a meio, com o "cm" sozinho na linha seguinte. Pôr um por linha, ou em dois mini-cartões.
12. **Subidas detetadas:** os botões Incluir/Excluir não estão centrados na vertical com a linha (o texto fica em cima, o botão mais abaixo).
13. **Tabela "Métricas por repetição" cortada a 390 px:** a coluna "Força…" fica a meio ("Fo", "57") e passa da borda do cartão sem indicação de que há mais para o lado. Opções: scroll horizontal com sombra/fade e a coluna "Rep." fixa; ou um cartão por repetição; ou só VM, VMP, Pico e Desloc., com "Ver tudo".
14. A nota do fim mistura informação para o atleta com dados técnicos (ms por frame, ler o vídeo, seguir). Deixar à vista "Seguimento: 498 frames, 0 com confiança baixa" e o aviso de validação; os tempos vão para um "Detalhes técnicos" que abre ao tocar.

## Fluxo

15. Sair dos Resultados sem guardar não avisa. O Tiago analisou vários vídeos da Petra e ficou com "0 análises". Ao sair por outro separador ou por "Nova análise" sem ter guardado, perguntar "Guardar esta análise?" (Guardar / Sair sem guardar). O rascunho só recupera a última e não aparece no Histórico.
