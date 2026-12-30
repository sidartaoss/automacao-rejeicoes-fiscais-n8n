# PoC 2 v1.1.0 · Gmail e Telegram

## Homologação multicanal · 29/12/2026

**Três eventos do pedido 2 chegaram ao Gmail e ao Telegram.** Na rejeição 204, o Gmail recebeu o alerta enquanto o bot estava bloqueado. Após o desbloqueio, o n8n retomou o envio pelo Telegram e manteve o único e-mail original.

| Rejeição simulada | Origem | Tentativas | Criação até confirmação no Firebird |
|---|---|---:|---:|
| 203 · Emitente não habilitado | SQL | 1 | 9,571 s |
| 204 · Duplicidade de NF-e | SQL | 3 | 278,409 s |
| 539 · Duplicidade com chave diferente | Interface Delphi | 1 | 3,572 s |

Os tempos incluem a inicialização do worker quando aplicável e, no caso 204, a pausa para desbloquear o bot. Os reenvios sequenciais dos eventos 203 e 204 retornaram HTTP 200 com `duplicado=true`. O teste cobre um emissor por vez.

## Como os eventos foram gerados

ERP Delphi v2.11.0, Demo Win32, Firebird Embedded e workflow publicado no n8n local. O operador simulou a rejeição 539 pela interface. Para 203 e 204, inserimos os testes via SQL em `FISCAL_TESTES`. Nos três casos a trigger criou o evento na mesma transação e o worker Delphi enviou o JSON. Os dados eram fictícios. As notificações foram reais, sem transmissão à SEFAZ.

| Código | Evento | Criação → confirmação | Estado final |
|---|---|---|---|
| 203 | B9081151-6634-4372-80CC-F38990261A6E | 21:17:09.718 → 21:17:19.289 | ENVIADO |
| 204 | 0DD830B4-70D3-4D1F-BA1E-2204D798F6CE | 21:20:40.257 → 21:25:18.666 | ENVIADO |
| 539 | ACF26FFE-9AD0-473D-A76B-844D5363682E | 21:10:34.555 → 21:10:38.127 | ENVIADO |

## Recuperação da rejeição 204

1. Com o bot bloqueado, o Gmail aceitou o alerta. O webhook devolveu HTTP 503. O Firebird manteve o evento PENDENTE e o n8n registrou seu UUID somente em `gmailIds`.
2. Após o desbloqueio e a retomada do worker, o Delphi registrou `ENetHTTPClientException`. O UUID continuou ausente de `telegramIds`. A causa da exceção não foi determinada.
3. Na terceira tentativa, o Telegram confirmou o envio. O Firebird marcou ENVIADO e limpou o último erro. O Gmail manteve o mesmo identificador de mensagem antes e depois da recuperação e do reenvio de controle.

## Conferência independente

Compare o UUID da consulta abaixo com o rodapé de cada mensagem e com os IDs em minúsculas nos registros globais do workflow. Cada UUID apareceu uma vez por canal no n8n. Conferimos o Gmail por pesquisa do UUID e o Telegram pelas capturas da conversa. As capturas contêm dados pessoais e ficam fora do repositório.

```sql
SELECT e.evento_id, f.codigo, e.status, e.tentativas, e.ultimo_erro,
       DATEDIFF(MILLISECOND FROM e.data_criacao TO e.data_envio) AS tempo_ms
FROM integracao_eventos e
JOIN fiscal_testes f ON f.id = e.teste_id
WHERE e.evento_id IN (
  'B9081151-6634-4372-80CC-F38990261A6E',
  '0DD830B4-70D3-4D1F-BA1E-2204D798F6CE',
  'ACF26FFE-9AD0-473D-A76B-844D5363682E'
);
```

O teste não garante entrega única em concorrência, após expulsão do cache ou se a confirmação se perder entre a API e a persistência. Consulte o [guia de configuração](TELEGRAM.md) e a [homologação anterior, somente Gmail](HOMOLOGACAO-GMAIL.md).
