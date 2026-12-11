---
title: Guia de métricas de produto
description: Definições, fórmulas e donos das métricas de produto do Ipê Gestão, incluindo a métrica norte, ativação, retenção e NPS.
tags: [produto, metricas, dados, analytics]
---

# Guia de métricas de produto

Este guia define as métricas de produto do Ipê Gestão. Todas as equipes usam as mesmas definições nos painéis, nas apresentações e nas revisões trimestrais. Quando alguém cita uma métrica, ela tem o significado deste guia.

Dono do guia: **Gustavo Nakamura**, líder de dados de produto. Qualquer mudança de definição precisa da aprovação dele e de um aviso no canal `#metricas`.

## Métrica norte

A métrica norte do Ipê Gestão é:

> **Vendas processadas por loja ativa por semana.**

Fórmula: total de vendas finalizadas na semana ÷ número de lojas ativas na semana.

Por que esta métrica: ela cresce quando o lojista usa o sistema para a operação real, não apenas para consultas. Ela também acompanha o crescimento do negócio do cliente, que é o nosso objetivo.

Meta para o fim de 2026: **310 vendas por loja ativa por semana**. Em dezembro de 2025, o valor foi de 254.

## Definições básicas

**Loja ativa**
: Loja com pelo menos uma venda finalizada nos últimos 7 dias.

**Usuário ativo diário (DAU)**
: Usuário que fez login e executou pelo menos uma ação de escrita no dia. Apenas abrir uma tela não conta.

**Usuário ativo mensal (MAU)**
: Usuário ativo em pelo menos um dia dos últimos 28 dias.

**Aderência (DAU/MAU)**
: Razão entre a média de DAU e o MAU. Mostra a frequência de uso. Meta: acima de 45%.

## Funil de aquisição e ativação

| Etapa                  | Definição                                                    | Fonte                  |
| ---------------------- | ------------------------------------------------------------ | ---------------------- |
| Cadastro de teste      | Criação de uma conta de teste grátis de 14 dias              | Evento `trial_started` |
| Configuração concluída | Cadastro de pelo menos 10 produtos e de uma estação de caixa | Evento `setup_done`    |
| Primeira venda         | Primeira nota fiscal real emitida                            | Evento `first_sale`    |
| Conversão              | Primeiro pagamento confirmado                                | Sistema financeiro     |
| Ativação               | Uso de pelo menos 4 das 5 funções-chave na mesma semana      | Modelo de ativação     |

**Taxa de ativação**
: Porcentagem das contas pagantes que chegam à ativação em até 45 dias após o primeiro pagamento. Meta: 80%.

As cinco funções-chave são: frente de caixa com NFC-e, entrada de nota de fornecedor por XML, contas a pagar e a receber, inventário e relatório de vendas.

## Retenção

**Retenção de logo (mensal)**
: Porcentagem das contas pagantes no início do mês que continuam pagantes no fim do mês.

**Churn de logo**
: 100% menos a retenção de logo. Meta: abaixo de **1,8% ao mês**.

**Retenção líquida de receita (NRR)**
: Receita recorrente das contas existentes no fim de um período de 12 meses, incluindo expansões, reduções e cancelamentos, dividida pela receita das mesmas contas no início. Meta: acima de 105%.

**Retenção D30 de usuários**
: Porcentagem dos novos usuários que estão ativos entre o dia 28 e o dia 35 após o primeiro login.

Analise a retenção sempre por coorte de mês de contratação. Não compare médias de todas as contas, porque as contas novas puxam o resultado para baixo.

## Satisfação

**NPS**
: Pesquisa trimestral enviada aos administradores das contas com mais de 60 dias. Pergunta: "De 0 a 10, qual a probabilidade de você recomendar o Ipê Gestão a outro lojista?". NPS = % de promotores (9 e 10) menos % de detratores (0 a 6). Meta 2026: **52**.

**CSAT de suporte**
: Pesquisa enviada após o fechamento de cada ticket. Mede a satisfação com o atendimento, não com o produto.

**CES (esforço do cliente)**
: Pergunta exibida depois de tarefas importantes, como o primeiro inventário: "Foi fácil concluir esta tarefa?", em uma escala de 1 a 7.

## Métricas de funcionalidade

Cada nova funcionalidade precisa de um plano de medição antes do lançamento. O plano define:

1. a métrica de adoção (porcentagem das lojas ativas que usam a função);
2. a métrica de sucesso (o resultado que a função deve melhorar);
3. a métrica de proteção (o resultado que não pode piorar, por exemplo o tempo de fechamento de caixa);
4. a data da primeira leitura, normalmente 30 dias após o lançamento.

## Regras de uso

- Use os painéis oficiais da ferramenta de BI. Não copie números para planilhas pessoais.
- Exclua as contas internas e as contas de demonstração (tag `interno`) de todas as métricas.
- Informe sempre o período e o filtro de plano junto com um número.
- Uma variação menor que 2 pontos percentuais em uma semana não é tendência. Espere pelo menos 4 semanas.
