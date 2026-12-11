---
title: Guia de escrita de release notes
description: Como a equipe de produto escreve e publica as notas de versão do Ipê Gestão para os lojistas.
tags: [produto, comunicacao, release-notes]
---

# Guia de escrita de release notes

As release notes contam aos lojistas o que mudou no Ipê Gestão. O leitor é o dono da loja ou o gerente, não um desenvolvedor. Ele quer saber o que muda no dia a dia dele.

Responsável: **Beatriz Lacerda**, gerente de produto de comunicação.

## Calendário

- Publicamos uma nota a cada versão quinzenal, sempre na **quinta-feira às 10h**.
- Correções urgentes entram na nota seguinte, com a marca "Já disponível".
- O rascunho fica pronto até terça-feira. A revisão de suporte e de marketing acontece na quarta-feira.

## Estrutura

Cada nota tem quatro partes, nesta ordem:

1. **Título com a versão e a data.** Exemplo: "Versão 26.14 — 9 de julho de 2026".
2. **Destaque.** Uma novidade principal, com um parágrafo de até 60 palavras e um GIF curto.
3. **Listas por categoria:**
   - Novidades
   - Melhorias
   - Correções
4. **Link para a central de ajuda** com os artigos atualizados.

Se uma categoria está vazia, retire o título dela.

## Regras de escrita

- Comece cada item com o benefício para o lojista, depois explique a mudança.
- Use o verbo no presente: "Agora você pode..." ou "O relatório mostra...".
- Um item tem no máximo 2 frases.
- Não cite números de tickets, nomes de ferramentas internas ou nomes de desenvolvedores.
- Não use as palavras "simplesmente", "fácil" ou "incrível".
- Escreva os nomes de telas exatamente como aparecem no sistema, em negrito: **Estoque > Inventário**.
- Para uma correção, descreva o sintoma que o cliente viu, não a causa técnica.

### Exemplos

| Evite                                                  | Prefira                                                                                                 |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Corrigido bug no endpoint de sincronização de estoque. | O estoque volta a sincronizar com os marketplaces a cada 5 minutos.                                     |
| Implementada nova feature de etiquetas.                | Agora você pode imprimir etiquetas de gôndola com preço e código de barras em **Produtos > Etiquetas**. |

## Mudanças que exigem aviso prévio

Algumas mudanças precisam de aviso **30 dias antes** da publicação, por e-mail e por um banner no sistema:

- remoção de uma função;
- mudança de preço ou de limite de plano;
- mudança no layout da frente de caixa;
- fim do suporte a uma versão do aplicativo Ipê Caixa.

Nesses casos, a release note repete o aviso e inclui o link para a comunicação original.

## Checklist antes de publicar

- [ ] A versão e a data estão corretas.
- [ ] Os nomes de telas conferem com o sistema.
- [ ] O suporte revisou e atualizou as macros afetadas.
- [ ] Os artigos da central de ajuda estão publicados.
- [ ] O GIF tem menos de 3 MB e não mostra dados reais de clientes.
