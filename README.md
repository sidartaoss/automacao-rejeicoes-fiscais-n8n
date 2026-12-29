# PoC 2 · Alertas de rejeições fiscais no n8n

O ERP Delphi registra simulações de NF-e no Firebird. O webhook local valida o evento e devolve uma mensagem para revisão. Esta etapa termina na resposta HTTP. Não há conexão com a SEFAZ, envio ao WhatsApp ou processamento por IA.

[Integração no ERP](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/tree/feature/notificacoes-fiscais-n8n) · [Workflow](workflows/notificacao-rejeicao-fiscal.json) · [Exemplos](exemplos)

## Executar localmente

1. Use uma instância local do n8n vinculada a 127.0.0.1, porta 5678. O teste foi feito com n8n 2.50.21 e Node 24 em Windows.
2. Importe o JSON em Workflows → Import from File. No nó Entrada, selecione uma credencial Header Auth com nome de cabeçalho `X-PoC2-Key` e uma chave aleatória de 32 bytes em 64 caracteres hexadecimais. O arquivo exportado contém apenas a referência à credencial.
3. Publique o workflow. Use o endereço de produção local abaixo. O nó Validar aceita somente a versão 1.0 e os campos dos exemplos, com simulação verdadeira e pedido inteiro positivo.
4. No PowerShell 7 na raiz deste repositório, execute o exemplo com a mesma chave.

```powershell
$chave = Read-Host 'Chave local' -MaskInput
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:5678/webhook/poc2-fiscal -ContentType application/json -Headers @{'X-PoC2-Key'=$chave} -InFile exemplos/rejeicao-539.json
```

Repita a chamada com o mesmo eventoId. O campo duplicado deve passar a true. Para uma nova ocorrência gere outro UUID. O histórico estático do workflow publicado retém os últimos 1.000 IDs distintos. É uma proteção para testes sequenciais com um único emissor. Para concorrência ou entrega externa é preciso deduplicação persistente e atômica no destino.

## Resultados locais

| Cenário | Resultado observado |
|---|---|
| Simulações 203, 204 e 539 geradas no Firebird | HTTP 200, mensagem e ID correspondente |
| Reenvio sequencial de cada ID | duplicado=true |
| Sem chave | HTTP 403 |
| Código 999 | HTTP 400 |
| Rollback ou geração de PDF | Sem evento na fila |
| Cinco falhas simuladas no banco | ERRO, sem nova tentativa |

O teste usou PowerShell 7 como cliente HTTP e Firebird Embedded em uma cópia descartável. A execução pelo binário Delphi e a entrega via Meta permanecem pendentes. Use apenas dados fictícios. Não publique segredos nem exportações de credenciais.
