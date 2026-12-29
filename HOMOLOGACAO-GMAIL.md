# Homologação local do Gmail em 29/12/2026

Pedido 2, ambiente de demonstração, sem transmissão à SEFAZ. Os casos 203 e 204 foram inseridos via SQL em FISCAL_TESTES na base ERP_DEMO.FDB. A trigger TR_FISCAL_OUTBOX gerou os eventos e o worker do executável Delphi fez as entregas. O caso 539 já havia sido gerado pela interface.

| Código | Evento | Tentativas | Criação → confirmação no Firebird | Estado |
|---|---|---:|---:|---|
| 203 | 6C64C3EF-E5B9-4401-8270-454447145D59 | 1 | 1.166 ms | ENVIADO |
| 204 | FEECD139-485C-4366-9865-8B8301BF424A | 2 | 40.551 ms | ENVIADO |
| 539 | 6765ECE6-5A4F-4127-9179-7D96507041A8 | 1 | 1.220 ms | ENVIADO |

O 204 recebeu HTTP 403 com uma chave fictícia somente no processo de teste. Ficou PENDENTE com nova tentativa marcada para 16:20:51,147. Após reiniciar o ERP com a chave válida, o mesmo evento foi confirmado às 16:21:01,473. O erro e o agendamento foram limpos. O intervalo inclui espera e reinício. Não mede a latência do Gmail.

Cada UUID foi reapresentado uma vez ao webhook. Os três retornaram HTTP 200 com duplicado=true e o ID original. Após os reenvios, havia uma ocorrência por UUID no cache global gmailIds e uma mensagem por UUID no Gmail, com marcadores SENT e INBOX.

Resultado aprovado para envio, repetição sequencial e recuperação de falha de autenticação do webhook. Não cobre concorrência, indisponibilidade do Gmail ou perda da confirmação após o envio. O cache mantém até 1.000 IDs.
