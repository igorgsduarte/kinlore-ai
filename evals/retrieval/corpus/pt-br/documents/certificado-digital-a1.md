---
title: Certificado digital A1 no Ipê Gestão
description: Perguntas frequentes sobre a instalação, a renovação e os erros do certificado digital usado para emitir notas fiscais.
tags: [fiscal, certificado-digital, suporte, faq]
---

# Certificado digital A1 no Ipê Gestão

Para emitir NF-e e NFC-e, cada loja precisa de um certificado digital do tipo **e-CNPJ A1**. Este artigo responde às dúvidas mais comuns.

## Por que o Ipê Gestão aceita apenas o A1?

O certificado A1 é um arquivo (`.pfx` ou `.p12`) que fica guardado no servidor. Assim, todas as estações de caixa emitem notas sem um dispositivo físico conectado. O certificado A3, em cartão ou token USB, exige o dispositivo no computador que assina a nota, e isso não funciona em um sistema em nuvem.

## Como instalo o certificado?

1. Acesse **Fiscal > Certificado digital**.
2. Clique em **Enviar certificado** e escolha o arquivo `.pfx`.
3. Digite a senha do certificado.
4. Clique em **Validar**. O sistema mostra o CNPJ, a razão social e a data de validade.

O CNPJ do certificado precisa ser igual ao CNPJ da loja. Se a loja é uma filial, use o certificado da filial ou um certificado da matriz com o mesmo CNPJ raiz.

## A senha do certificado fica salva?

Sim, criptografada. Nenhum funcionário da Ipê Software consegue ver a senha. Por isso, o suporte nunca pede a senha por chat ou telefone.

## Quando o certificado vence?

O certificado A1 vale **12 meses**. O Ipê Gestão avisa os administradores da conta por e-mail e por um aviso no sistema **30, 15 e 5 dias** antes do vencimento. Depois do vencimento, a Sefaz rejeita todas as notas, e a loja não consegue vender com NFC-e.

Recomendação: renove com pelo menos 10 dias de antecedência e envie o novo arquivo assim que receber. O certificado novo substitui o antigo sem interromper as vendas.

## Erros comuns

| Mensagem                                         | Causa provável                              | O que fazer                                            |
| ------------------------------------------------ | ------------------------------------------- | ------------------------------------------------------ |
| "Senha do certificado inválida"                  | Senha digitada errada                       | Confirme a senha com a certificadora.                  |
| "Certificado não pertence ao CNPJ da loja"       | Arquivo de outra empresa ou de outra filial | Envie o certificado correto.                           |
| "Rejeição 280: certificado transmissor inválido" | Certificado vencido ou revogado             | Renove o certificado.                                  |
| "Arquivo inválido"                               | Arquivo `.cer` sem a chave privada          | Exporte de novo no formato `.pfx` com a chave privada. |

Se o erro continua depois destes passos, abra um ticket com a categoria "Fiscal". A equipe de implantação fiscal responde.
