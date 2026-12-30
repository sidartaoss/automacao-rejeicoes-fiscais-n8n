# Alertas de rejeições de NF-e com n8n

[![Versão 1.1.0](https://img.shields.io/badge/release-v1.1.0-18334e?style=flat-square)](https://github.com/sidartaoss/automacao-rejeicoes-fiscais-n8n/releases/tag/v1.1.0)
![Gmail](https://img.shields.io/badge/Gmail-3_de_3_entregues-08765A?style=flat-square)

![Delphi 13](https://img.shields.io/badge/Delphi-13-B91C32?style=flat-square&logo=delphi)
![Firebird Embedded](https://img.shields.io/badge/Firebird-Embedded-C2410C?style=flat-square)
![n8n 2.50.21](https://img.shields.io/badge/n8n-2.50.21-B42354?style=flat-square&logo=n8n&logoColor=white)
![Node.js 24](https://img.shields.io/badge/Node.js-24-356B36?style=flat-square&logo=nodedotjs&logoColor=white)
![11 de 11 cenários locais aprovados](https://img.shields.io/badge/Homologa%C3%A7%C3%A3o_local-11_de_11-08765A?style=flat-square)

**PoC 2 do ERP Empresarial Delphi** · O que acontece com um alerta fiscal quando o serviço de notificações está indisponível? Nesta demonstração, o Firebird grava a ocorrência e o evento na mesma transação. O ERP pode concluir a operação local e tentar entregar o alerta depois.

[Portal do ERP](https://sidartaoss.github.io/erp-gestao-empresarial-delphi/) · [Workflow multicanal](workflows/gmail-telegram.json) · [Código Delphi](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/blob/v2.11.0/Source/Services/uNotificacaoFiscal.pas) · [Resultados](#homologação-local)

## Homologação multicanal · 29/12/2026

**Três eventos do pedido 2 chegaram ao Gmail e ao Telegram.** Na rejeição 204, o Gmail recebeu o alerta enquanto o bot estava bloqueado. Após o desbloqueio, o n8n retomou o envio pelo Telegram e manteve o único e-mail original.

| Rejeição simulada | Origem | Tentativas | Criação até confirmação no Firebird |
|---|---|---:|---:|
| 203 · Emitente não habilitado | SQL | 1 | 9,571 s |
| 204 · Duplicidade de NF-e | SQL | 3 | 278,409 s |
| 539 · Duplicidade com chave diferente | Interface Delphi | 1 | 3,572 s |

Os tempos incluem a inicialização do worker quando aplicável e, no caso 204, a pausa para desbloquear o bot. Os reenvios sequenciais dos eventos 203 e 204 retornaram HTTP 200 com `duplicado=true`. O teste cobre um emissor por vez.

[Configurar Gmail e Telegram](TELEGRAM.md) · [Importar workflow](workflows/gmail-telegram.json) · [Relatório multicanal](HOMOLOGACAO-MULTICANAL.md) · [Histórico v1.0.0](HOMOLOGACAO-GMAIL.md)

Execute `node testar-telegram.cjs` para os 21 cenários simulados e `node testar-gmail.cjs` para a variante anterior. Os testes locais não enviam mensagens.

## Demonstração do webhook original

Ao simular a [rejeição 539](exemplos/rejeicao-539.json) no pedido 2, o webhook devolve o identificador do evento, o indicador de duplicidade e a seguinte mensagem para revisão.

> DEMONSTRAÇÃO | Pedido 2 | NF-e 539 - Duplicidade com chave diferente | Sem transmissão à SEFAZ. https://assistente-ia-suporte-erp.streamlit.app/

A mensagem inclui um link para o assistente da PoC 1. O fluxo local termina na resposta HTTP, sem consultar um modelo de IA, transmitir uma nota à SEFAZ ou enviar uma mensagem pelo WhatsApp.

## Arquitetura do fluxo Gmail e Telegram

```mermaid
flowchart LR
    subgraph FB["Firebird Embedded · mesma transação"]
        A["FISCAL_TESTES"] -->|Trigger| B["INTEGRACAO_EVENTOS"]
    end
    B -->|Após commit| C["Worker Delphi"]
    subgraph N["n8n local"]
        E["Entrada · Header Auth"] --> F["Validar evento e verificar ID"]
        F -->|Novo| H["Gmail API · OAuth 2.0"]
        H -->|Registrar ID do Gmail| T["Telegram Bot API"]
        F -->|Gmail já confirmado| T
        T -->|Registrar ID do Telegram| G["Responder 200"]
        T -->|Falha| I
        H -->|Falha| I["Responder 503"]
        F -->|Duplicado| J["Responder 200 sem reenviar"]
        F -->|Inválido| K["Responder 400"]
    end
    C -->|POST JSON| E
    style B fill:#134e4a,color:#fff
    style E fill:#9f1239,color:#fff
    style H fill:#f1f5f9,color:#334155,stroke-dasharray:5 5
```

O worker Delphi e o script PowerShell são **clientes alternativos**. A suíte original usou PowerShell. A homologação multicanal usou o worker Delphi. O n8n recebe apenas o JSON e dispensa acesso direto ao banco.

| Tecnologia | Responsabilidade |
|---|---|
| Delphi 13, FireDAC e THTTPClient | Consultar a fila em uma thread com conexão própria e enviar o evento fora da transação fiscal |
| Firebird Embedded e SQL | [Implementar o Transactional Outbox](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/blob/v2.11.0/Data/Migrations/18_OUTBOX_DEMO.sql) com trigger, chave única por teste e procedimento de atualização da fila |
| n8n 2.50.21, Node.js 24 e JavaScript | Autenticar o POST, validar a simulação, identificar reenvios e montar a mensagem |
| PowerShell 7 | Exercitar o fluxo com uma cópia descartável do banco e conferir os resultados |

### Entrega e recuperação de falhas

- **PENDENTE** — O evento aguarda processamento. Se a transação fiscal sofrer rollback, o evento também é desfeito.
- **ENVIADO** — O cliente recebeu HTTP 200 com o mesmo `eventoId`. No fluxo duplo, ambos os canais precisam de confirmação ou registro prévio. A entrega é verificada separadamente na caixa de entrada.
- **ERRO** — Após cinco tentativas sem sucesso, o processamento automático para. Entre falhas, a fila agenda uma nova tentativa após 30 segundos.

O workflow publicado guarda os últimos 1.000 IDs distintos. Reenvios sequenciais do mesmo ID retornam `duplicado=true`. Para múltiplos emissores concorrentes, a próxima etapa é implementar deduplicação persistente e atômica no destino.

## Homologação local

**Webhook original sem Gmail · 11 de 11 cenários aprovados** em Windows com Firebird Embedded Win64, PowerShell 7 e o webhook publicado no n8n local. O selo registra essa execução manual da suíte.

| Cenário | Casos | Resultado observado |
|---|---:|---|
| [203 · Emitente não habilitado](exemplos/rejeicao-203.json), [204 · Duplicidade de NF-e](exemplos/rejeicao-204.json) e [539 · Chave diferente](exemplos/rejeicao-539.json) | 3 | HTTP 200, ID correspondente e mensagem com o código |
| Reenvio de cada um dos três eventos | 3 | HTTP 200 e `duplicado=true` |
| Requisição sem chave | 1 | HTTP 403 |
| Código 999 | 1 | HTTP 400 |
| Rollback da simulação | 1 | Fila vazia |
| Registro de PDF demonstrativo | 1 | Fila vazia |
| Cinco falhas simuladas no banco | 1 | Estado `ERRO` e próxima tentativa vazia |

**WhatsApp** · A entrega pela Cloud API permanece pendente e está fora do escopo da v1.1.0.

> Os três workflows usam a mesma rota. Publique somente um por vez. Para testar sem enviar e-mail, use o webhook original descrito abaixo.

## Como reproduzir o webhook original sem notificações

### 1. Configurar o webhook

1. Execute uma instância local do n8n em `127.0.0.1:5678`. Importe o [arquivo JSON](workflows/notificacao-rejeicao-fiscal.json) pelo menu **Import from File**.
2. No nó **Entrada**, selecione uma credencial **Header Auth**. Use o cabeçalho `X-PoC2-Key` e uma chave aleatória de 32 bytes representada por 64 caracteres hexadecimais.
3. Publique o workflow. O comando abaixo usa a rota publicada `/webhook/`. Mantenha a chave fora do repositório e use apenas dados fictícios.

### 2. Enviar um evento e repetir a chamada

Na raiz deste repositório, execute no PowerShell 7. O script gera um ID novo e envia duas vezes o mesmo evento.

```powershell
$chave = Read-Host 'Chave local' -MaskInput
$evento = Get-Content ./exemplos/rejeicao-539.json -Raw | ConvertFrom-Json
$evento.eventoId = [guid]::NewGuid().ToString()
$params = @{
    Uri = 'http://127.0.0.1:5678/webhook/poc2-fiscal'
    Method = 'Post'
    Headers = @{ 'X-PoC2-Key' = $chave }
    ContentType = 'application/json'
    Body = ($evento | ConvertTo-Json -Compress)
}
Invoke-RestMethod @params
Start-Sleep -Seconds 1
Invoke-RestMethod @params
```

Confira se o mesmo ID aparece nas duas respostas e se `duplicado` passa de `false` para `true`.

### 3. Executar a suíte com Firebird

No [repositório do ERP](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/tree/v2.11.0), siga o [guia de preparação da PoC 2](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/blob/v2.11.0/docs/poc2.md). Com o modelo Win64 preparado e a credencial local configurada, execute [TestarOutbox.ps1](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/blob/v2.11.0/Tests/TestarOutbox.ps1) na raiz do ERP.

```powershell
./Tests/TestarOutbox.ps1
```

O teste usa uma cópia temporária do modelo. A demonstração Win32 utiliza uma base separada em `Bin\PoC2`.
