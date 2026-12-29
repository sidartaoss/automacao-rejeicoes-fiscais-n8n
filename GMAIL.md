# Gmail | Homologação da PoC 2

A variante [gmail.json](workflows/gmail.json) substitui temporariamente o webhook local. O fluxo original permanece disponível. Os 11 cenários históricos do README são do fluxo original. Para testar a lógica da variante sem rede, execute `node testar-gmail.cjs`. Os testes usam um retorno simulado do Gmail.

## Configurar sem interromper o fluxo existente

1. Abra http://localhost:5678 e crie um workflow vazio. Em **Import from File**, importe workflows/gmail.json. Não importe sobre o fluxo antigo. Mantenha a variante sem publicar.
2. Em Entrada confira Header Auth e selecione a credencial existente **PoC 2 local**. Preserve POST e poc2-fiscal. Não inclua a chave em capturas ou exports.
3. Em Gmail, selecione **Create new credential** (Gmail OAuth2), copie a URL de redirecionamento mostrada pelo n8n e mantenha esta aba aberta.
4. Em https://console.cloud.google.com/ crie ou selecione um projeto de teste. Em APIs e serviços > Biblioteca, ative Gmail API.
5. Em Google Auth Platform configure nome e e-mails de suporte e contato. Para Gmail pessoal use público Externo, estado de teste e adicione seu Gmail em Público > Usuários de teste.
6. Em Clientes crie um cliente OAuth do tipo Aplicativo da Web. Adicione a URL copiada em URIs de redirecionamento autorizados, exatamente como exibida. Cole o ID e o segredo somente na credencial do n8n. Use Sign in with Google, confira conta, aplicativo e permissões e conclua a autorização. Se aparecer redirect_uri_mismatch compare protocolo, host, porta e caminho.
7. No Gmail selecione a credencial, preencha To com seu próprio endereço fixo. Preserve Message / Send, HTML e expressões. Salve. Não use destinatários vindos do webhook. Não publique credenciais ou um export contendo seu endereço.

## Ensaio a partir do Delphi

1. Feche o ERP e confira se não há eventos pendentes na base ativa de demonstração. Eventos pendentes também podem disparar mensagens quando o worker iniciar. Não use a cópia ERP_POC2_CONSULTA para acompanhar dados novos.
2. Despublique **PoC 2 - Webhook fiscal local** e publique **PoC 2 - Alertas fiscais Gmail**. Só um workflow por vez pode atender POST /webhook/poc2-fiscal. Não use a URL de teste. Se a publicação falhar, republique o original.
3. No Windows PowerShell abra o ERP preparado para a PoC pelo comando abaixo. A opção de execução vale apenas para esse processo.

```powershell
Set-Location C:\Projetos\ERP_Financeiro
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Scripts\IniciarPoC2.ps1
```

4. Abra a prévia XML do pedido 2 e selecione 539. Clique uma vez em Simular rejeição. Deixe o ERP aberto. Verifique Enviados, caixa de entrada e spam. Procure **[DEMO] NF-e 539 | Pedido 2** e confira a orientação e o UUID no rodapé. Uma nova simulação pode gerar outro UUID.
5. Compare com a consulta a seguir na base da PoC 2 (Bin/PoC2/Data/ERP_DEMO.FDB) ou em uma cópia atualizada após fechar o ERP. A base embedded pode estar em uso.

```sql
SELECT FIRST 5 E.EVENTO_ID, E.STATUS, E.TENTATIVAS, E.DATA_ENVIO, E.ULTIMO_ERRO
FROM INTEGRACAO_EVENTOS E JOIN FISCAL_TESTES F ON F.ID = E.TESTE_ID
WHERE F.PEDIDO_ID = 2 AND F.CODIGO = 539 ORDER BY E.ID DESC;
```

## Critérios e limites

- Nesta variante, HTTP 200 com o mesmo eventoId indica que o Gmail retornou um ID ou que o evento já estava confirmado no cache. Confirme separadamente a chegada à caixa de entrada. Registre o resultado antes de divulgar a homologação.
- Evento inválido retorna 400. Erro na saída do nó Gmail ou falta de ID retorna 503. Falhas de configuração também podem interromper a execução. Confira credencial, destinatário e publicação. O ERP agenda até cinco tentativas totais, com 30 segundos entre falhas. Evite gerar novas simulações durante as tentativas.
- O Delphi aguarda 4 segundos pela resposta. Um envio lento pode causar timeout. O cache global da variante guarda os últimos 1.000 IDs após sucesso do workflow publicado. Ele não é compartilhado com o original. Envios concorrentes ou falha entre envio e persistência podem duplicar mensagens. Use um único emissor na demo.
- Para voltar, feche o ERP, despublique a variante e republique o original. Confira os pendentes antes de reiniciar, pois o original pode confirmá-los sem enviar e-mail.

[OAuth no n8n](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/) · [API do Gmail](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send)
