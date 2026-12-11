---
title: Roteiro de priorização de bugs
description: Como a equipe de produto classifica a severidade e o alcance de um bug do Ipê Gestão e decide em qual ciclo ele será corrigido.
tags: [produto, bugs, triagem, qualidade]
---

# Roteiro de priorização de bugs

Este roteiro diz como classificamos um bug confirmado e quando ele é corrigido. Ele vale para todos os bugs que chegam pelo formulário "Bug confirmado" do suporte, pelos testes internos ou pelo monitoramento.

Responsável: **Diego Fontana**, gerente de produto de plataforma.

## Reunião de triagem

- Acontece às **terças e sextas-feiras, às 14h**, com duração de 30 minutos.
- Participam: o gerente de produto da área, um líder técnico, um representante do Nível 2 de suporte e, quando necessário, alguém de design.
- Bugs S1 não esperam a reunião. Eles seguem o processo de incidente imediatamente.

## Passo 1: severidade

A severidade mede o impacto do bug para **um** cliente afetado.

| Severidade | Definição                                                               | Exemplo                                                   |
| ---------- | ----------------------------------------------------------------------- | --------------------------------------------------------- |
| S1         | Impede vender, emitir nota fiscal ou causa perda ou corrupção de dados. | NFC-e emitida com valor de imposto errado.                |
| S2         | Bloqueia uma tarefa importante sem alternativa razoável.                | Não é possível registrar a entrada de mercadoria por XML. |
| S3         | Atrapalha uma tarefa, mas existe uma alternativa.                       | Filtro de data do relatório ignora o último dia do mês.   |
| S4         | Problema visual ou de texto sem efeito na tarefa.                       | Botão com o texto cortado em telas pequenas.              |

Bugs de segurança e de privacidade são S1 ou S2, sempre.

## Passo 2: alcance

O alcance mede quantos clientes o bug afeta.

| Alcance  | Definição                                             |
| -------- | ----------------------------------------------------- |
| Amplo    | Mais de 10% das lojas ativas, ou todas de um segmento |
| Médio    | De 1% a 10% das lojas ativas                          |
| Restrito | Menos de 1% das lojas ativas                          |

Use o painel de erros e o número de tickets vinculados para estimar o alcance. Na dúvida, escolha o alcance maior e revise na próxima triagem.

## Passo 3: prioridade final

Cruze a severidade com o alcance:

|        | Amplo | Médio | Restrito |
| ------ | ----- | ----- | -------- |
| **S1** | B0    | B0    | B1       |
| **S2** | B1    | B1    | B2       |
| **S3** | B2    | B2    | B3       |
| **S4** | B3    | B3    | B3       |

## Prazos por prioridade

| Prioridade | Quando corrigir                                                  |
| ---------- | ---------------------------------------------------------------- |
| B0         | Correção imediata, com publicação fora do ciclo. Meta: 24 horas. |
| B1         | Dentro da versão quinzenal atual.                                |
| B2         | Em até 3 versões (cerca de 6 semanas).                           |
| B3         | Vai para o backlog. Revisão a cada trimestre.                    |

Um bug B3 que fica mais de **2 trimestres** no backlog sem ser corrigido é fechado com o status "Não será corrigido". O suporte recebe o aviso para atualizar a macro correspondente.

## Ajustes permitidos

A triagem pode subir a prioridade em um nível quando:

- o bug afeta um cliente do plano Empresarial com contrato em renovação nos próximos 60 dias;
- o bug gera muitos tickets (mais de 20 em uma semana);
- o bug impede uma pessoa com deficiência de concluir uma tarefa principal;
- existe uma obrigação legal ou fiscal com prazo, por exemplo uma nova nota técnica da Sefaz.

A triagem nunca desce a prioridade de um S1.

## Orçamento de correção

Cada equipe reserva **20% da capacidade** de cada versão para bugs B1 e B2. Se a fila de B1 e B2 passa de 15 itens em uma equipe, a equipe para novas funcionalidades na versão seguinte até voltar a 10 itens.

## Registro

Todo bug triado tem no ticket: severidade, alcance, prioridade, equipe dona, versão prevista e o link para os tickets de suporte. O gerente de produto comunica ao suporte a versão de cada correção B0 e B1 no canal `#suporte-produto`.
