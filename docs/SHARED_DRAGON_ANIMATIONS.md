# Animações compartilhadas das espécies de dragão

O script `scripts/refine-species-animations.js` aplica às quinze espécies somente os movimentos já usados na revisão do Dragão de Fogo: mandíbula em repouso e cauda articulada em caminhada e voo. Ele verifica os ossos disponíveis na geometria, preserva diferenças anatômicas existentes e não cria habilidades de combate.

O gerador das espécies já usa a paleta específica de cada tipo. O build aplica o refinamento depois de gerar os assets, preservando as cores e os controladores próprios de cada espécie. Os testes verificam a presença dos estados idle, walk e fly, a mandíbula e os três segmentos de cauda.
