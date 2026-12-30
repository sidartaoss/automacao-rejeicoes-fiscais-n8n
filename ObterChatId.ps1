# Para bot novo e exclusivo da PoC. Apenas consulta, sem enviar mensagens.
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Net.Http
$nonce='/poc2_'+[guid]::NewGuid().ToString('N').Substring(0,12)
Write-Host "Na conversa privada com seu bot, envie exatamente: $nonce"
$secret=Read-Host 'Depois cole o token do BotFather (oculto) e tecle Enter' -AsSecureString
$handler=[System.Net.Http.HttpClientHandler]::new()
$handler.AllowAutoRedirect=$false
$client=[System.Net.Http.HttpClient]::new($handler)
$client.Timeout=[TimeSpan]::FromSeconds(15)
try {
  $token=([System.Net.NetworkCredential]::new('', $secret)).Password.Trim()
  if($token -notmatch '^[0-9]+:[a-zA-Z0-9_-]+$'){Write-Warning 'Formato do token invalido';return}
  $base="https://api.telegram.org/bot$token"
  $bot=$client.GetStringAsync("$base/getMe").GetAwaiter().GetResult() | ConvertFrom-Json
  if(!$bot.ok -or !$bot.result.username){Write-Warning 'Bot nao identificado.';return}
  Write-Host "Bot consultado: @$($bot.result.username)"
  $info=$client.GetStringAsync("$base/getWebhookInfo").GetAwaiter().GetResult() | ConvertFrom-Json
  if($info.result.url){Write-Warning 'Webhook ativo. Consulta interrompida sem alterar o webhook.';return}
  for($i=0;$i -lt 3;$i++){
    $res=$client.GetStringAsync("$base/getUpdates?limit=100&timeout=2").GetAwaiter().GetResult() | ConvertFrom-Json
    if(!$res.ok){Write-Warning 'Telegram nao confirmou a consulta.';return}
    $privateMessages=@(foreach($update in $res.result){
      $m=$update.message
      if($m.chat.type -eq 'private' -and $m.chat.id -gt 0 -and $m.text){$m}
    })
    $ids=@($privateMessages | Where-Object {
      $value=($_.text -replace '[\u200B-\u200F\uFEFF]','').Trim()
      $value -ceq $nonce -or $value -ceq "$nonce@$($bot.result.username)"
    } | ForEach-Object {$_.chat.id} | Sort-Object -Unique)
    if($ids.Count -eq 1){Write-Host "Chat ID: $($ids[0])";return}
    if($ids.Count -gt 1){Write-Warning 'Codigo em varias conversas. Execute novamente com um codigo novo.';return}
    if($i -lt 2){Start-Sleep -Seconds 2}
  }
  Write-Warning "Atualizacoes: $(@($res.result).Count). Textos privados: $($privateMessages.Count). Codigo nao encontrado. Confira o bot e se outro processo le as mensagens. Repita com o mesmo bot e o novo codigo."
} catch {Write-Warning 'Consulta falhou. Confira a rede, o token e se o bot ja possui webhook.'}
finally {$client.Dispose();$secret.Dispose();$token=$null;$base=$null;$res=$null}
