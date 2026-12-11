---
title: Guia de atendimento ao cliente
description: Canais, horários, tom de voz, uso de macros e regras de escalonamento da equipe de suporte do Ipê Gestão.
tags: [suporte, atendimento, cliente]
---

# Guia de atendimento ao cliente

Este guia orienta a equipe de Sucesso do Cliente da Ipê Software no atendimento aos lojistas que usam o Ipê Gestão. Leia o guia completo no seu primeiro dia. Releia a seção de escalonamento sempre que tiver dúvida.

Responsável pelo guia: **Rafael Moura**, coordenador de suporte.

## Nossa promessa

Um lojista que abre um ticket geralmente está com a loja aberta e um problema na frente do caixa. Cada minuto conta. A nossa promessa é simples: **resolver no primeiro contato sempre que possível e nunca deixar o cliente sem resposta**.

Metas da equipe em 2026:

- CSAT (satisfação após o atendimento) de **92%** ou mais.
- Resolução no primeiro contato (FCR) de **70%** ou mais.
- Tempo médio de primeira resposta no chat abaixo de **3 minutos**.

## Canais e horários

| Canal               | Horário                                 | Quem atende                                      |
| ------------------- | --------------------------------------- | ------------------------------------------------ |
| Chat no sistema     | Segunda a sábado, das 8h às 20h         | Nível 1                                          |
| E-mail              | Todos os dias, resposta no horário útil | Nível 1                                          |
| Telefone 0800       | Segunda a sexta, das 8h às 18h          | Nível 1 e Nível 2                                |
| WhatsApp            | Segunda a sexta, das 9h às 18h          | Nível 1, apenas plano Profissional e Empresarial |
| Plantão emergencial | Todos os dias, 24 horas                 | Nível 2, apenas incidentes P1                    |

Todos os horários seguem o horário de Brasília. Em feriados nacionais, apenas o plantão emergencial funciona.

## Tom de voz

Falamos como um colega experiente que entende de varejo. Somos próximos, mas profissionais.

- Trate o cliente por "você". Use o nome dele na saudação.
- Escreva frases curtas. Um passo por linha nas instruções.
- Não use jargão técnico. Diga "a nota não foi enviada para a Sefaz", e não "erro 539 no webservice".
- Peça desculpas uma vez, de forma sincera, quando o erro é nosso. Não repita desculpas em cada mensagem.
- Nunca culpe o cliente. Diga "vamos ajustar a configuração", e não "você configurou errado".
- Não prometa prazos de correção de bugs. Diga que o time de produto já recebeu o caso e que você vai avisar quando houver novidade.

### Exemplo

Evite:

> Prezado cliente, informamos que o problema relatado decorre de parametrização inadequada do módulo fiscal.

Prefira:

> Oi, Joana! Encontrei o motivo: o CFOP padrão da sua loja está como 5102. Para essa venda, o correto é 5405. Vou te mostrar como trocar em dois passos.

## Fluxo do atendimento

1. **Cumprimente** e confirme o nome da loja e o CNPJ.
2. **Entenda** o problema. Peça um print da tela quando houver mensagem de erro.
3. **Classifique** o ticket: categoria (fiscal, financeiro, estoque, acesso, integração) e prioridade (veja o documento SLA de suporte).
4. **Busque** na base de conhecimento antes de testar soluções por conta própria.
5. **Resolva** ou **escalone**.
6. **Confirme** com o cliente que o problema foi resolvido antes de fechar o ticket.
7. **Registre** a solução no ticket com a tag correta. Isso alimenta os relatórios mensais.

Um ticket sem resposta do cliente por **72 horas** fecha automaticamente, com uma mensagem de aviso enviada 24 horas antes.

## Macros

Macros são respostas prontas na ferramenta de tickets. Elas economizam tempo, mas não substituem a leitura do caso.

- Sempre personalize a primeira linha da macro.
- Revise se a macro corresponde à versão atual do produto.
- Se uma macro está desatualizada, avise no canal `#suporte-base-de-conhecimento`. A equipe de conteúdo revisa as macros toda segunda-feira.

As macros mais usadas são: "Segunda via de boleto", "Rejeição de NF-e por CFOP", "Redefinição de senha" e "Integração com marketplace pausada".

## Escalonamento

O Nível 1 escalona para o Nível 2 quando:

- o problema afeta a emissão de notas fiscais de mais de uma loja;
- o caso exige acesso ao banco de dados do cliente;
- o cliente relata perda de dados ou cobrança em duplicidade;
- o atendimento passou de **30 minutos** sem avanço.

O Nível 2 escalona para a engenharia pelo formulário "Bug confirmado". O formulário pede: passos para reproduzir, loja afetada, horário, prints e a prioridade sugerida. O time de engenharia faz a triagem conforme o Roteiro de priorização de bugs.

### Clientes insatisfeitos

Quando um cliente pede o cancelamento durante o atendimento, não discuta. Registre o motivo e transfira o caso para a equipe de retenção pela tag `risco-cancelamento`. A equipe de retenção liga para o cliente em até 1 dia útil.

Se o cliente faz uma reclamação no Reclame Aqui, a equipe de reputação responde. Não responda em nome da empresa em redes sociais.

## Qualidade

Toda semana, a coordenação avalia 5 tickets de cada analista com uma grade de 10 critérios: saudação, entendimento, precisão técnica, tom de voz, uso da base, registro, entre outros. A nota mínima esperada é 8,5. As avaliações servem para treinamento, não para punição.

## Segurança no atendimento

- Nunca peça a senha do cliente.
- Confirme a identidade com o CNPJ e o e-mail cadastrado antes de alterar dados da conta.
- Não envie dados de consumidores finais por e-mail ou WhatsApp.
- Acesso ao ambiente do cliente pelo recurso "Acesso assistido" só com autorização dele, que expira em 4 horas.
