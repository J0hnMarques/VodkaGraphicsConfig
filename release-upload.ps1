# Criar Release v1.2.0 via PowerShell WebRequest

# Token precisa ser de: Settings > Developer settings > Personal access tokens (Classic) > Generate new token (classic)
# Ativar scopes: repo (tudo)
$token = Read-Host -AsSecureString "Cole o PAT (input oculto): "
$pat = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($token))

$owner = "J0hnMarques"
$repo = "VodkaGraphicsConfig"
$exePath = "src-tauri\target\release\vodka-graphics-control.exe"
$shaPath = "src-tauri\target\release\SHA256SUMS.txt"

Write-Host "Token iniciado --insecure 5 chars  $($( $pat.Substring(0,4))))***"

$v1_body = @{
  tag_name = "v1.2.0"
  name = "VODKA Graphics Control v1.2.0"
  body = @"
## v1.2.0

### Novidades
- Nova aba "Meu PC" - Painel estilo AMD com specs reais
- 3 tiers de recomendações (Low/Medium/High)
- Aplica settings direto no ini

---

# Assets
- vodka-graphics-control.exe
- SHA256SUMS.txt
"@
    draft = $false
    prerelease = $false
} | ConvertTo-Json

$headers = @{
  "Authorization" = "token " + $pat
  "Accept" = "application/vnd.github.v3+json"
  "Content-Type" = "application/json"
}

###
$releaseUrl = "https://api.github.com/repos/$owner/$repo/releases"
$createWebResponse = 
    Invoke-RestMethod -Method Post -Uri $releaseUrl -Headers $headers -Body $v1_body

Write-Host "Release criada! ID:" $createWebResponse.id

###
foreach ($path in @($exePath, $shaPath)) {
  $content = [System.IO.File]::ReadAllBytes((Resolve-Path ./$path))
  $fileName = Split-Path ./$path -Leaf
  $uploadUrl = "https://uploads.github.com/repos/$owner/$repo/releases/$($createWebResponse.id)/assets?name=" + $fileName

  Write-Host "Enviando" $fileName "..."
  $uploadHeaders = @{
    "Authorization" = "token " + $pat
    "Content-Type" = "application/octet-stream"
  }

  try {
    Invoke-RestMethod -Method Post -Uri $uploadUrl -Headers $uploadHeaders -Body $content
    Write-Host "Sucesso:" $fileName
  }
  catch {
    Write-Error "Falha ao enviar" $fileName
    Console.Error.WriteLine("Erro completo:" $_.Exception.Message)
    Write-Host "" Write-Host "Erro completo:" $_.Exception.Message
  }
}

Write-Host ""
Write-Host "Release v1.2.0 publicada com sucesso!"
$release_url = "https://github.com/$owner/$repo/releases/tag/v1.2.0"
Write-Host $release_url