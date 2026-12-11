---
title: Guia de acessibilidade do Ipê Gestão
description: Padrões de acessibilidade digital que o design e o desenvolvimento do Ipê Gestão seguem, com critérios de contraste, teclado, leitores de tela e testes.
tags: [acessibilidade, design, wcag, ux]
---

# Guia de acessibilidade do Ipê Gestão

Operadores de caixa trabalham em pé, com pressa, com luz forte e às vezes com baixa visão ou com uma lesão por esforço repetitivo. Um sistema acessível é um sistema mais rápido para todos. Este guia define o padrão mínimo de acessibilidade das telas do Ipê Gestão e do aplicativo Ipê Caixa.

Responsável: **Paula Menezes**, designer líder do sistema de design "Raiz".

## Padrão adotado

- Seguimos a **WCAG 2.2, nível AA**.
- Para os clientes do setor público, seguimos também o **eMAG** (Modelo de Acessibilidade em Governo Eletrônico), versão 3.1.
- Uma tela nova só vai para produção depois de passar no checklist da seção "Antes do lançamento".

## Contraste e cor

- Texto normal: contraste mínimo de **4,5:1** com o fundo.
- Texto grande (a partir de 18,66 px em negrito ou 24 px normal): mínimo de **3:1**.
- Ícones e bordas de campos: mínimo de 3:1.
- Nunca use apenas a cor para transmitir informação. Um campo com erro tem a borda vermelha **e** um ícone **e** uma mensagem de texto.
- Os tokens de cor do Raiz já cumprem esses valores. Não crie cores fora dos tokens.

## Teclado

A frente de caixa precisa funcionar 100% pelo teclado. Muitos operadores nunca usam o mouse.

- Toda ação tem um caminho pelo teclado, com ordem de foco lógica.
- O foco é sempre visível: contorno de 2 px na cor `foco-primario`.
- Atalhos fixos da frente de caixa: **F2** busca produto, **F4** aplica desconto, **F8** abre a tela de pagamento, **F10** finaliza a venda e **Esc** cancela a ação atual.
- Um atalho não pode usar uma única letra sem modificador, porque ele dispara sem querer durante a digitação.
- Janelas modais prendem o foco dentro delas e devolvem o foco ao elemento de origem quando fecham.

## Leitores de tela

Testamos com três leitores de tela:

| Leitor    | Plataforma  | Navegador        |
| --------- | ----------- | ---------------- |
| NVDA      | Windows     | Chrome e Firefox |
| VoiceOver | iOS e macOS | Safari           |
| TalkBack  | Android     | Chrome           |

Regras:

- Use elementos HTML semânticos (`button`, `nav`, `table`) antes de usar atributos ARIA.
- Todo campo tem um rótulo visível ligado ao campo. Um placeholder não é rótulo.
- Imagens informativas têm texto alternativo. Imagens decorativas têm `alt=""`.
- Mensagens de status, como "Venda finalizada" ou "Produto adicionado", usam uma região `aria-live="polite"`. Erros que bloqueiam a venda usam `aria-live="assertive"`.
- Tabelas de relatórios têm cabeçalhos de linha e de coluna marcados.

## Texto e linguagem

- Tamanho mínimo de fonte: 14 px no sistema web e 16 px no Ipê Caixa.
- O sistema suporta zoom de **200%** sem perda de conteúdo e sem rolagem horizontal em telas de 1280 px.
- Use linguagem simples. Mensagens de erro dizem o que aconteceu e o que fazer: "O CPF tem 11 números. Confira e tente de novo."
- O site institucional oferece o widget **VLibras** para tradução em Libras.

## Movimento e tempo

- Animações respeitam a preferência `prefers-reduced-motion`.
- Nenhum conteúdo pisca mais de 3 vezes por segundo.
- A sessão expira após 30 minutos sem uso, mas o sistema avisa 2 minutos antes e permite estender a sessão com uma tecla.

## Alvos de toque

No Ipê Caixa e nas telas sensíveis ao toque, o alvo mínimo é de **44 × 44 px**, com espaço de 8 px entre alvos. Os botões de pagamento têm 56 px de altura.

## Antes do lançamento

- [ ] Verificação automática com o axe, sem erros críticos.
- [ ] Navegação completa só com o teclado.
- [ ] Teste com NVDA no fluxo principal da tela.
- [ ] Zoom de 200% sem quebra de layout.
- [ ] Revisão de contraste dos novos componentes.

## Bugs de acessibilidade

Um bug que impede uma pessoa com deficiência de concluir uma tarefa principal, como finalizar uma venda, recebe severidade **S2** no mínimo, conforme o Roteiro de priorização de bugs. Use a etiqueta `a11y` no ticket.
