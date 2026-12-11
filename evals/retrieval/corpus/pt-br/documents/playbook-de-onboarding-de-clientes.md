---
title: Playbook de onboarding de clientes
description: Fases, marcos, responsabilidades e indicadores da implantação de novos lojistas no Ipê Gestão, do dia 0 ao dia 90.
tags: [onboarding, sucesso-do-cliente, implantacao]
---

# Playbook de onboarding de clientes

Este playbook descreve como a equipe de Sucesso do Cliente conduz um novo lojista desde a assinatura do contrato até o uso pleno do Ipê Gestão. O onboarding dura **90 dias** e tem quatro fases.

Os clientes que completam o onboarding cancelam três vezes menos no primeiro ano do que os clientes que abandonam o processo. Por isso, o onboarding é a atividade mais importante da equipe nos primeiros meses de cada conta.

Responsável pelo playbook: **Thiago Albuquerque**, líder de onboarding.

## Papéis

| Papel                      | Quem                         | Responsabilidade                                            |
| -------------------------- | ---------------------------- | ----------------------------------------------------------- |
| Especialista de onboarding | Equipe de Sucesso do Cliente | Conduz as reuniões, configura a conta, acompanha os marcos. |
| Ponto focal do cliente     | Dono ou gerente da loja      | Toma decisões, fornece dados, treina a própria equipe.      |
| Analista fiscal            | Equipe de implantação fiscal | Configura tributação, certificado digital e NF-e/NFC-e.     |
| Gerente de conta           | Apenas plano Empresarial     | Acompanha o relacionamento depois do dia 90.                |

Cada especialista acompanha no máximo **25 contas** em onboarding ao mesmo tempo.

## Fase 1: Boas-vindas (dia 0 ao dia 3)

Objetivo: o cliente entende o processo e agenda o kickoff.

1. O sistema envia o e-mail de boas-vindas logo após a confirmação do primeiro pagamento.
2. O especialista liga para o ponto focal em até **1 dia útil**.
3. Na ligação, o especialista confirma o plano, o número de lojas e a data desejada para começar a vender pelo sistema (data de entrada em produção).
4. O especialista agenda a reunião de kickoff e envia o questionário de implantação.

O questionário pergunta: regime tributário (Simples Nacional, Lucro Presumido ou Lucro Real), sistema anterior, quantidade de produtos, quantidade de estações de caixa, marketplaces usados e se a loja já tem certificado digital A1.

## Fase 2: Kickoff e configuração (dia 3 ao dia 14)

Objetivo: a loja emite a primeira nota fiscal real pelo Ipê Gestão. Chamamos esse marco de **primeira venda**.

### Reunião de kickoff

A reunião dura 60 minutos, por vídeo. Pauta:

- apresentação das pessoas e dos papéis;
- revisão do questionário;
- plano de migração dos dados;
- definição da data da primeira venda;
- combinação de uma reunião semanal de 30 minutos até o dia 30.

### Migração de dados

O Ipê Gestão importa planilhas de produtos, clientes e fornecedores no modelo padrão. Para clientes que vêm de sistemas concorrentes conhecidos, o especialista usa os conversores prontos da equipe de implantação.

Regras da migração:

- Importamos o saldo de estoque apenas na véspera da primeira venda, para evitar divergência.
- Não importamos histórico de vendas com mais de 12 meses.
- O cliente valida uma amostra de 20 produtos antes da importação completa.

### Configuração fiscal

O analista fiscal instala o certificado digital, configura as regras de tributação e faz uma emissão de teste no ambiente de homologação da Sefaz. A configuração fiscal é a causa mais comum de atraso. Comece por ela.

### Meta de tempo até o valor

A meta é que o cliente faça a primeira venda em até **14 dias** após o pagamento. Em 2025, a mediana foi de 11 dias. Uma conta que passa de 21 dias sem primeira venda entra no alerta "onboarding travado" e o líder de onboarding revisa o caso.

## Fase 3: Adoção (dia 14 ao dia 45)

Objetivo: o cliente usa as funções principais da rotina.

O especialista acompanha o uso de cinco funções-chave:

1. Frente de caixa com NFC-e.
2. Entrada de nota fiscal de fornecedor pelo XML.
3. Contas a pagar e a receber.
4. Inventário de estoque.
5. Relatório de vendas por período.

Um cliente está **ativado** quando usa pelo menos 4 das 5 funções em uma mesma semana. O guia de métricas de produto usa a mesma definição.

Ações desta fase:

- Treinamento de 45 minutos para os operadores de caixa.
- Treinamento de 45 minutos para o financeiro.
- Envio da trilha de vídeos "Primeiros 30 dias" pelo e-mail.

## Fase 4: Consolidação (dia 45 ao dia 90)

Objetivo: o cliente tem autonomia e enxerga valor.

- No dia 60, o especialista faz a **revisão de valor**: compara os indicadores da loja antes e depois do Ipê Gestão, por exemplo o tempo de fechamento de caixa e as rupturas de estoque.
- No dia 75, o especialista apresenta funções avançadas: integração com marketplaces, programa de fidelidade e múltiplas tabelas de preço.
- No dia 90, o especialista faz a reunião de encerramento e transfere a conta para o atendimento contínuo, ou para o gerente de conta no plano Empresarial.

## Health score

Cada conta tem um health score de 0 a 100, atualizado todo dia:

| Componente                          | Peso |
| ----------------------------------- | ---- |
| Uso das cinco funções-chave         | 40%  |
| Frequência de login dos usuários    | 20%  |
| Tickets P1 e P2 nos últimos 30 dias | 15%  |
| Pagamentos em dia                   | 15%  |
| Resposta à pesquisa de NPS          | 10%  |

- **Verde (70 a 100):** acompanhamento normal.
- **Amarelo (40 a 69):** o especialista liga para o cliente na mesma semana.
- **Vermelho (0 a 39):** o caso vai para a reunião semanal de risco, toda segunda-feira às 9h30.

## Sinais de risco

Fique atento a estes sinais durante o onboarding:

- o ponto focal falta a duas reuniões seguidas;
- o cliente ainda usa o sistema anterior em paralelo depois do dia 30;
- o certificado digital não foi enviado até o dia 7;
- o cliente pergunta sobre multa de cancelamento.

Quando um sinal aparece, registre a tag `risco-onboarding` na conta e avise o líder de onboarding.

## Indicadores da equipe

| Indicador                            | Meta 2026 |
| ------------------------------------ | --------- |
| Mediana de dias até a primeira venda | 10 dias   |
| Contas ativadas até o dia 45         | 80%       |
| Contas que concluem o onboarding     | 90%       |
| CSAT da reunião de encerramento      | 95%       |
| Cancelamentos durante os 90 dias     | Até 4%    |
