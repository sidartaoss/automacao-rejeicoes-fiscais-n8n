# Alertas de rejeições de NF-e com n8n

[![Versão 1.0.0](https://img.shields.io/badge/release-v1.0.0-18334e?style=flat-square)](https://github.com/sidartaoss/automacao-rejeicoes-fiscais-n8n/releases/tag/v1.0.0)
![Gmail](https://img.shields.io/badge/Gmail-3_de_3_entregues-08765A?style=flat-square)

![Delphi 13](https://img.shields.io/badge/Delphi-13-B91C32?style=flat-square&logo=delphi)
![Firebird Embedded](https://img.shields.io/badge/Firebird-Embedded-C2410C?style=flat-square)
![n8n 2.50.21](https://img.shields.io/badge/n8n-2.50.21-B42354?style=flat-square&logo=n8n&logoColor=white)
![Node.js 24](https://img.shields.io/badge/Node.js-24-356B36?style=flat-square&logo=nodedotjs&logoColor=white)
![11 de 11 cenários locais aprovados](https://img.shields.io/badge/Homologa%C3%A7%C3%A3o_local-11_de_11-08765A?style=flat-square)

**PoC 2 do ERP Empresarial Delphi** · O que acontece com um alerta fiscal quando o serviço de notificações está indisponível? Nesta demonstração, o Firebird grava a ocorrência e o evento na mesma transação. O ERP pode concluir a operação local e tentar entregar o alerta depois.

[Portal do ERP](https://sidartaoss.github.io/erp-gestao-empresarial-delphi/) · [Workflow do n8n](workflows/notificacao-rejeicao-fiscal.json) · [Código Delphi](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/blob/199c2c29f936e400a5239667e26323e9ab33c6df/Source/Services/uNotificacaoFiscal.pas) · [Resultados](#homologação-local)

## Homologação com Gmail · 29/12/2026

**Três alertas recebidos e nenhum e-mail duplicado após três reenvios sequenciais.** O worker Delphi Win32 processou os eventos do pedido 2. O mesmo identificador foi conferido no Firebird, no n8n e na caixa de entrada. As rejeições são simuladas e os e-mails foram enviados pela Gmail API com OAuth 2.0.

| Rejeição | Origem | Tentativas | Criação até confirmação no Firebird | Resultado |
|---|---|---:|---:|---|
| 203 · Emitente não habilitado | SQL | 1 | 1,166 s | Recebido |
| 204 · Duplicidade de NF-e | SQL | 2 | 40,551 s | Recebido após HTTP 403 |
| 539 · Duplicidade com chave diferente | Interface Delphi | 1 | 1,220 s | Recebido |

No teste 204, o webhook recusou uma chave fictícia. O evento permaneceu `PENDENTE` no Firebird e a fila agendou nova tentativa para 30 segundos depois. Após reiniciar o ERP com a chave correta, o worker confirmou o mesmo evento como `ENVIADO`. O tempo inclui espera e reinício. As medições não representam o tempo até a caixa de entrada.

Cada reenvio retornou HTTP 200 e `duplicado=true`. O teste não cobre concorrência, indisponibilidade do Gmail ou falha entre o envio e a gravação da confirmação.

[Configurar Gmail](GMAIL.md) · [Importar workflow](workflows/gmail.json) · [Consultar evidências](HOMOLOGACAO-GMAIL.md)

Para testar a lógica sem enviar mensagens, execute `node testar-gmail.cjs` na raiz do projeto. O script simula as respostas da API.

## Demonstração do webhook original

Ao simular a [rejeição 539](exemplos/rejeicao-539.json) no pedido 2, o webhook devolve o identificador do evento, o indicador de duplicidade e a seguinte mensagem para revisão.

> DEMONSTRAÇÃO | Pedido 2 | NF-e 539 - Duplicidade com chave diferente | Sem transmissão à SEFAZ. https://assistente-ia-suporte-erp.streamlit.app/

A mensagem inclui um link para o assistente da PoC 1. O fluxo local termina na resposta HTTP, sem consultar um modelo de IA, transmitir uma nota à SEFAZ ou enviar uma mensagem pelo WhatsApp.

## Arquitetura do fluxo Gmail

```mermaid
flowchart LR
    subgraph FB["Firebird Embedded · mesma transação"]
        A["FISCAL_TESTES"] -->|Trigger| B["INTEGRACAO_EVENTOS"]
    end
    B -->|Após commit| C["Worker Delphi"]
    subgraph N["n8n local"]
        E["Entrada · Header Auth"] --> F["Validar evento e verificar ID"]
        F -->|Novo| H["Gmail API · OAuth 2.0"]
        H -->|ID recebido| G["Registrar ID e responder 200"]
        H -->|Falha| I["Responder 503"]
        F -->|Duplicado| J["Responder 200 sem reenviar"]
        F -->|Inválido| K["Responder 400"]
    end
    C -->|POST JSON| E
    style B fill:#134e4a,color:#fff
    style E fill:#9f1239,color:#fff
    style H fill:#f1f5f9,color:#334155,stroke-dasharray:5 5
```

O worker Delphi e o script PowerShell são **clientes alternativos**. A suíte original usou PowerShell. A homologação com Gmail usou o worker Delphi. O n8n recebe apenas o JSON e dispensa acesso direto ao banco.

| Tecnologia | Responsabilidade |
|---|---|
| Delphi 13, FireDAC e THTTPClient | Consultar a fila em uma thread com conexão própria e enviar o evento fora da transação fiscal |
| Firebird Embedded e SQL | [Implementar o Transactional Outbox](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/blob/199c2c29f936e400a5239667e26323e9ab33c6df/Data/Migrations/18_OUTBOX_DEMO.sql) com trigger, chave única por teste e procedimento de atualização da fila |
| n8n 2.50.21, Node.js 24 e JavaScript | Autenticar o POST, validar a simulação, identificar reenvios e montar a mensagem |
| PowerShell 7 | Exercitar o fluxo com uma cópia descartável do banco e conferir os resultados |

### Entrega e recuperação de falhas

- **PENDENTE** — O evento aguarda processamento. Se a transação fiscal sofrer rollback, o evento também é desfeito.
- **ENVIADO** — O cliente recebeu HTTP 200 com o mesmo `eventoId`. No fluxo Gmail, a confirmação depende do ID retornado pela API ou de um evento já confirmado no cache. A entrega é verificada separadamente na caixa de entrada.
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

**WhatsApp** · A entrega pela Cloud API permanece pendente e está fora do escopo da v1.0.0.

> Os dois workflows usam a mesma rota. Publique somente um por vez. Para testar sem enviar e-mail, use o webhook original descrito abaixo.

## Como reproduzir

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

No [repositório do ERP](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/tree/feature/notificacoes-fiscais-n8n), siga o [guia de preparação da PoC 2](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/blob/199c2c29f936e400a5239667e26323e9ab33c6df/docs/poc2.md). Com o modelo Win64 preparado e a credencial local configurada, execute [TestarOutbox.ps1](https://github.com/sidartaoss/erp-gestao-empresarial-delphi/blob/199c2c29f936e400a5239667e26323e9ab33c6df/Tests/TestarOutbox.ps1) na raiz do ERP.

```powershell
./Tests/TestarOutbox.ps1
```

O teste usa uma cópia temporária do modelo. A demonstração Win32 utiliza uma base separada em `Bin\PoC2`.
