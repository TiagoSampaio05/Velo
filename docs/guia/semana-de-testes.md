# Como fazer uma semana de testes

Uma semana de testes por mês, para ver como a repetição com a carga máxima muda ao longo do ciclo.

## Antes de começar
- Filma sempre da mesma maneira (telemóvel parado, sempre a mesma vista, disco inteiro no quadro, 60 fps) e com discos de 45 cm. Comparar meses só faz sentido se a filmagem for igual.
- Um vídeo por série.
- O meio agachamento é um exercício à parte do agachamento: tem o seu próprio perfil, 1RM e velocidade mínima, e nunca se mistura com ele. Usa sempre a mesma profundidade (ver "Meio agachamento: que profundidade").

## Subir as cargas
- **Filma todas as séries da subida de cargas, não só as tentativas máximas.** Começa leve e sobe: pelo menos 3 cargas diferentes antes da máxima, com 1 ou 2 repetições cada. Sem estas séries a app não consegue fazer o perfil carga–velocidade nem o 1RM estimado da semana.
- **Começa bem leve, por volta de 50% do máximo**, e espalha as cargas. É o que mais aperta a margem do 1RM estimado: com 40, 55, 70 e 80 kg para um máximo de 100 a margem anda pelos ± 6 kg; com 70, 75 e 80 passa dos 10% e a app diz “Pouco fiável”.
- Depois sobe a carga até ao 1RM real: a mais alta que o atleta consegue. As tentativas que falham também se guardam.
- Repete 1 ou 2 cargas de referência (por exemplo 80 kg) em todos os meses: a tabela do Histórico compara a velocidade à mesma carga.

## Guardar cada série
- Nos Resultados, marca **É um teste**. O mês e o nome da semana (por exemplo "Testes · janeiro 2027") vêm propostos e podem ser mudados. Séries com o mesmo nome ficam na mesma semana.
- Se a tentativa falhou, marca **Tentativa falhada**: aparece no Histórico, mas nunca conta como carga máxima. Podes guardá-la mesmo sem nenhuma repetição.
- O 1RM real da semana é a carga mais alta conseguida, e a repetição máxima é a melhor repetição (VMP; pico nos olímpicos) da série com a carga mais alta conseguida.

## Ver a evolução
- No Histórico, o separador **Semanas de testes** mostra, por atleta e exercício, a carga máxima e a velocidade da repetição máxima de cada mês, as cargas de referência repetidas e o 1RM estimado.
- Por semana vês o 1RM real e a sua velocidade, o perfil dos aquecimentos (só as séries abaixo do 1RM), o 1RM estimado e a diferença para o real, em kg e em %, mês a mês: mostra se a estimativa serve a este atleta.
- O 1RM estimado vem com uma margem, por exemplo **88 kg ± 6**: o valor real cai dentro dela em cerca de 9 em cada 10 casos. Vai também na última coluna do CSV da semana.
- O 1RM estimado usa a velocidade mínima pessoal (a da repetição máxima das semanas anteriores) quando existe. Na primeira semana usa a de referência do exercício, e a tabela diz qual foi usada.

## Semana que não foi filmada
- Em **Histórico › Semanas de testes**, **Acrescentar resultado sem vídeo**: atleta, exercício (o meio agachamento também), mês e semana, carga em kg e se foi falhada. Nos Resultados, ao marcar “É um teste”, também há um atalho.
- Para muitos de uma vez, **Definições › Resultados sem vídeo › Importar CSV** com as colunas `atleta;exercicio;semana;mes;carga_kg;falhada` (separador “;”, vírgula ou ponto nos decimais, mês AAAA-MM). Se faltar o mês de uma semana, a app pergunta. Antes de importar mostra o resumo e, se alguma linha tiver erro, não importa nada. Exercícios que a Velo não tem (Peso Morto, 1/4 Agachamento, Pull Over) ficam ignorados. Importar o mesmo ficheiro duas vezes não duplica.
- Conta para a **carga máxima** e o **1RM real** da semana, para a evolução (barra tracejada com um losango, “sem vídeo”), para o CSV e para a cópia de segurança. **Não conta** para o perfil carga–velocidade, o 1RM estimado, a velocidade da repetição máxima nem a velocidade mínima pessoal: sem vídeo não há velocidade. Uma tentativa falhada nunca é a máxima.
- No Histórico a linha diz “sem vídeo” em vez da VMP; tocar abre um formulário para corrigir ou apagar (com “Desfazer”). Nas comparações com um mês assim a app diz “novembro: sem vídeo, só carga”.

## Abrir uma análise guardada
- No Início e no Histórico, toca numa linha para abrir os Resultados dessa análise. Podes incluir ou excluir subidas e carregar em “Atualizar análise guardada”.

## Apagar uma análise
- No Histórico, **Apagar** em cada linha (ou **Selecionar** para escolher várias). A app mostra o que vai apagar: exercício, carga, data e melhor VMP. O atleta não se apaga.
- Aparece “Desfazer” durante 8 s. Só depois disso a análise sai mesmo do telemóvel.
- Se a análise é de uma semana de testes, o perfil, o 1RM estimado, a velocidade mínima pessoal e a evolução recalculam-se sem ela. Se a semana ficar sem análises, a app pergunta se também a apaga.

## Para o treinador
- Cada atleta guarda uma cópia de segurança (Definições) e envia-a ao treinador, que a restaura no seu telemóvel. Os atletas juntam-se pelo identificador, não pelo nome: dois atletas com o mesmo nome ficam separados.
- Antes de restaurar, a app mostra o que entra de cada atleta. Cada semana de testes também se copia em CSV.
