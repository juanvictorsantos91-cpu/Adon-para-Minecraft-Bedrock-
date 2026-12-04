# Prévia das animações — Dragão de Fogo

Esta revisão adiciona movimento à mandíbula e melhora a continuidade da cauda; não é uma captura do Minecraft. A prévia abaixo descreve o ciclo implementado nos arquivos Bedrock.

## Repouso — ciclo suave de 4 s

```text
Corpo:   sobe/desce levemente  ~~~~~~~~
Cabeça:  inclina devagar        ↕
Mandíbula: abre quase imperceptivelmente  · · ·
Cauda:   base → meio → ponta   ~~~~~~~~~ (movimento em sequência)
Asas:    ficam recolhidas, com pontas relaxadas
```

## Caminhada — ciclo de 1 s

```text
Patas dianteiras:  esquerda → direita → esquerda
Patas traseiras:   direita  → esquerda → direita
Corpo:             pequeno balanço vertical a cada passada
Cauda:             acompanha o passo em três segmentos
Asas:              recolhidas junto ao corpo
```

## Voo — batida de asas de 0,8 s

```text
Tempo:   0%          25%          50%          75%         100%
Asas:    recolhidas   descida      abertas      subida       recolhidas
Pontas:  acompanham a asa com pequeno atraso para dar flexibilidade
Patas:   recolhidas para trás
Cauda:   ondula da base até a ponta
```

As alterações estão em `bedrock/resource_pack/animations/dragon_fire.animation.json`. O script de textura cria um atlas pixelado 128×128 em tons de carvão, vermelho e brasa, inspirado na referência. O addon ainda precisa ser importado e conferido no Minecraft Bedrock para avaliar visualmente pivôs, UVs e sincronização real; não afirmo que foi testado no jogo.
