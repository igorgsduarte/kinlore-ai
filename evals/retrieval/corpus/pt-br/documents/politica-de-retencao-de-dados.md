---
title: Política de retenção de dados
description: Por quanto tempo a Ipê Software guarda cada categoria de dado do Ipê Gestão e como elimina os dados no fim do prazo.
tags: [privacidade, lgpd, retencao, backup]
---

# Política de retenção de dados

Esta política define por quanto tempo a Ipê Software guarda cada categoria de dado e o que acontece no fim do prazo. Ela complementa a Política de privacidade e LGPD.

Princípio: guardamos um dado apenas enquanto ele é necessário para a finalidade ou enquanto a lei exige. Depois, eliminamos ou anonimizamos.

Dona da política: **Mariana Teixeira**, encarregada de dados. Revisão anual, em janeiro.

## Prazos por categoria

| Categoria                                         | Prazo de retenção                               | Base                                 |
| ------------------------------------------------- | ----------------------------------------------- | ------------------------------------ |
| Dados da conta ativa                              | Enquanto o contrato estiver ativo               | Execução de contrato                 |
| Dados da loja após o cancelamento                 | 60 dias, depois eliminação                      | Período para exportação e reativação |
| Documentos fiscais (XML de NF-e e NFC-e)          | 5 anos a partir do primeiro dia do ano seguinte | Código Tributário Nacional, art. 173 |
| Faturas e comprovantes de pagamento da assinatura | 5 anos                                          | Obrigação legal e fiscal             |
| Registros de acesso ao sistema (IP, data, hora)   | 6 meses                                         | Marco Civil da Internet, art. 15     |
| Logs técnicos da aplicação                        | 90 dias                                         | Legítimo interesse (segurança)       |
| Tickets de suporte                                | 2 anos após o fechamento                        | Legítimo interesse (qualidade)       |
| Gravações de chamadas de suporte                  | 6 meses                                         | Legítimo interesse (qualidade)       |
| Backups do banco de dados                         | 35 dias, em rotação                             | Continuidade do serviço              |
| Dados de leads que não viraram clientes           | 12 meses sem interação                          | Consentimento                        |
| Currículos de candidatos                          | 6 meses após o fim do processo seletivo         | Consentimento                        |

## Cancelamento de conta

Quando um cliente cancela o Ipê Gestão:

1. A conta passa para o estado **somente leitura** por 60 dias. O cliente pode exportar os dados em Configurações > Exportar dados (planilhas CSV e arquivos XML fiscais).
2. No dia 45, o sistema envia um e-mail de aviso: "Seus dados serão eliminados em 15 dias".
3. No dia 61, um processo automático elimina os dados de cadastro, de produtos, de clientes finais e de vendas.
4. Os XML fiscais ficam guardados em um arquivo separado e protegido até o fim do prazo legal de 5 anos, porque o lojista pode precisar deles em uma fiscalização. O lojista pode pedir uma cópia por e-mail durante esse período.

Se o cliente reativa a conta dentro dos 60 dias, todos os dados voltam sem perda.

## Backups

- Fazemos um backup completo por dia, às 3h, e backups incrementais a cada hora.
- Cada backup fica guardado por **35 dias**. Depois, ele é substituído.
- Um dado eliminado da base principal desaparece dos backups em até 35 dias. Não restauramos backups para recuperar dados que um titular pediu para eliminar. Se uma restauração for necessária por outro motivo, repetimos a eliminação logo após a restauração.
- Os backups ficam em uma segunda região de nuvem no Brasil, criptografados com AES-256.

## Como eliminamos

- **Banco de dados:** exclusão física dos registros, não apenas uma marca de "excluído".
- **Arquivos:** exclusão no armazenamento de objetos, com a versão anterior expirando em 7 dias.
- **Anonimização:** para estatísticas de uso, trocamos identificadores por códigos aleatórios sem tabela de correspondência. Um dado anonimizado não é mais um dado pessoal.

## Retenção por ordem legal

Quando recebemos uma ordem judicial ou um pedido de autoridade para preservar dados, suspendemos a eliminação dos dados citados. O jurídico registra a suspensão e o prazo. Ao fim do prazo, a eliminação normal volta a valer.

## Pedido de eliminação pelo titular

O titular pode pedir a eliminação antes do fim do prazo. Atendemos o pedido em até 15 dias corridos, exceto para dados que a lei obriga a guardar, como os documentos fiscais. Nesse caso, explicamos ao titular qual lei exige a guarda e por quanto tempo.
