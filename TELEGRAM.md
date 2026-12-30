# Gmail e Telegram | PoC 2

[Configure o OAuth do Gmail](GMAIL.md) antes de importar a variante dupla. Se já usa Gmail, reutilize a credencial existente. Não publique dois fluxos na mesma rota.

Variante local de demonstração para eventos novos. Usa o mesmo POST /webhook/poc2-fiscal da versão Gmail e mantém o contrato do Delphi. O n8n só precisa de acesso HTTPS de saída ao Telegram.

1. No Telegram, abra o @BotFather verificado, use /newbot, escolha um nome e um usuário disponível terminado em bot. Abra o link do novo bot e pressione Iniciar. Use um bot exclusivo, sem webhook de entrada.
2. No Windows PowerShell, na raiz deste repositório, rode `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\ObterChatId.ps1`. Envie o comando aleatório ao seu bot em conversa privada antes de colar o token no prompt oculto. O script consulta getUpdates na API oficial e exibe o nome do bot e o ID correspondente. Não compartilhe o token.
3. Em um workflow novo no n8n, importe [gmail-telegram.json](workflows/gmail-telegram.json). Em Entrada escolha Header Auth da PoC 2 local. Em Gmail selecione Gmail account e seu endereço de teste em To. Em Telegram crie a credencial Telegram API com Access Token, mantenha a URL oficial e informe o Chat ID fixo. Preserve Send Message, HTML e a expressão de texto. Não versione a exportação personalizada.
4. Com ERP fechado e fila sem pendências, despublique Gmail e publique somente a variante dupla. Se falhar, republique o original. Os caches são independentes entre workflows. Não reapresente eventos históricos.
5. Abra o ERP por Scripts/IniciarPoC2.ps1 e simule 539 uma vez no pedido 2. Compare o novo UUID no Gmail, Telegram e Firebird. Confirme ENVIADO. O HTTP 200 indica aceitação pelas APIs ou duplicata já confirmada. Verifique a chegada nos dois aplicativos.
6. Em falha do Gmail, a tentativa termina sem chamar Telegram. Em falha do Telegram após Gmail confirmado, HTTP 503 solicita nova tentativa. Com o cache salvo, o próximo envio pula o Gmail. Até 1.000 IDs por canal no workflow ativo. A execução manual não valida persistência. Um emissor por vez. O timeout do Delphi é de 4 s para os dois canais juntos. Concorrência, expiração do cache e perda da resposta podem causar duplicação.

Testes locais sem rede: node testar-telegram.cjs. As APIs são simuladas. Consulte os [resultados com entregas reais](HOMOLOGACAO-MULTICANAL.md).
