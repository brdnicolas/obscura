# Installs or updates Obscura on Windows with Docker Desktop, in front of an existing Immich.
#
#   irm https://raw.githubusercontent.com/brdnicolas/obscura/main/scripts/install-windows.ps1 | iex
#
# First run: downloads the source, builds the image, asks for the Immich address, an Immich API key
# and the Obscura password, then starts Obscura on http://localhost:3500.
# Later runs: download the latest source, rebuild and restart, keeping the settings.
# To change the settings: delete %USERPROFILE%\obscura\obscura.env and run it again.
# Messages are kept ASCII so Windows PowerShell 5.1 shows them correctly.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Root = Join-Path $env:USERPROFILE 'obscura'
$Source = Join-Path $Root 'source'
$EnvFile = Join-Path $Root 'obscura.env'
$Port = 3500

function Step($text) { Write-Host "`n== $text" -ForegroundColor Cyan }
function Fail($text) { Write-Host "`nERREUR : $text" -ForegroundColor Red; throw $text }
# Windows PowerShell 5.1 turns a native command's redirected stderr into errors, which 'Stop'
# makes fatal: run the commands whose output we throw away with errors relaxed.
function Quiet([scriptblock]$command) {
  $previous = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { & $command *> $null } finally { $ErrorActionPreference = $previous }
  return $LASTEXITCODE
}
function Plain($secure) {
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

Step 'Verification de Docker'
if ((Quiet { docker info --format '{{.ServerVersion}}' }) -ne 0) { Fail 'Docker ne repond pas. Lance Docker Desktop, attends qu''il soit pret, puis relance ce script.' }

Step 'Telechargement du code (GitHub)'
New-Item -ItemType Directory -Force -Path $Root | Out-Null
$zip = Join-Path $Root 'obscura.zip'
Invoke-WebRequest -UseBasicParsing 'https://github.com/brdnicolas/obscura/archive/refs/heads/main.zip' -OutFile $zip
if (Test-Path $Source) { Remove-Item -Recurse -Force $Source }
$unpacked = Join-Path $Root 'unpacked'
if (Test-Path $unpacked) { Remove-Item -Recurse -Force $unpacked }
Expand-Archive -Path $zip -DestinationPath $unpacked
Move-Item (Join-Path $unpacked 'obscura-main') $Source
Remove-Item -Recurse -Force $unpacked, $zip

Step 'Construction de l''image (quelques minutes la premiere fois)'
docker build -f (Join-Path $Source 'docker/Dockerfile') -t obscura $Source
if ($LASTEXITCODE -ne 0) { Fail 'La construction de l''image a echoue (voir les messages au-dessus).' }

if (-not (Test-Path $EnvFile)) {
  Step 'Configuration'
  Write-Host 'Adresse de ton Immich, par exemple http://192.168.1.20:2283'
  Write-Host 'Si Immich tourne sur ce PC dans Docker : http://host.docker.internal:2283'
  $url = (Read-Host 'Immich').Trim().TrimEnd('/')
  if ($url -notmatch '^https?://') { Fail 'L''adresse doit commencer par http:// ou https://' }

  Write-Host "`nCle API Immich : Immich > Parametres du compte > Cles API > Nouvelle cle"
  $key = (Plain (Read-Host 'Cle API (masquee)' -AsSecureString)).Trim()

  # Check the key from this PC (host.docker.internal is only known inside containers).
  $check = $url -replace 'host\.docker\.internal', 'localhost'
  try {
    $me = Invoke-RestMethod -Uri "$check/api/users/me" -Headers @{ 'x-api-key' = $key } -TimeoutSec 10
    Write-Host "OK : Immich accepte la cle ($($me.email))" -ForegroundColor Green
  } catch {
    Write-Host "Attention : impossible de verifier la cle sur $check ($($_.Exception.Message))." -ForegroundColor Yellow
    if ((Read-Host 'Continuer quand meme ? (o/n)') -ne 'o') { Fail 'Configuration annulee.' }
  }

  Write-Host "`nMot de passe pour te connecter a Obscura (8 caracteres minimum)"
  $pw1 = Plain (Read-Host 'Mot de passe (masque)' -AsSecureString)
  $pw2 = Plain (Read-Host 'Encore une fois' -AsSecureString)
  if ($pw1 -ne $pw2) { Fail 'Les deux mots de passe sont differents.' }
  if ($pw1.Length -lt 8) { Fail 'Il faut au moins 8 caracteres.' }
  # Send the password to Docker as UTF-8 (5.1 would turn accents into '?').
  $OutputEncoding = New-Object Text.UTF8Encoding $false
  $out = $pw1 | docker run --rm -i --entrypoint node obscura src/scripts/hash-password.ts
  $hash = ($out | Select-String '^OWNER_PASSWORD_HASH=(.+)$').Matches.Groups[1].Value
  if (-not $hash) { Fail 'Le hash du mot de passe n''a pas pu etre calcule.' }
  Remove-Variable pw1, pw2

  $bytes = New-Object byte[] 48
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $secret = [Convert]::ToBase64String($bytes)

  @(
    "IMMICH_URL=$url"
    "IMMICH_API_KEY=$key"
    "OWNER_PASSWORD_HASH=$hash"
    "SESSION_SECRET=$secret"
    "PUBLIC_URL=http://localhost:$Port"
  ) | Set-Content -Path $EnvFile -Encoding ascii
  Remove-Variable key
  Write-Host "OK : reglages enregistres dans $EnvFile" -ForegroundColor Green
}

Step 'Demarrage d''Obscura'
Quiet { docker rm -f obscura } | Out-Null
docker run -d --name obscura --restart unless-stopped -p "${Port}:3000" `
  --add-host host.docker.internal:host-gateway --env-file $EnvFile obscura | Out-Null
if ($LASTEXITCODE -ne 0) { Fail 'Le conteneur n''a pas demarre.' }

$ready = $false
foreach ($i in 1..30) {
  Start-Sleep -Seconds 1
  try { Invoke-WebRequest -UseBasicParsing "http://localhost:$Port/healthz" -TimeoutSec 2 | Out-Null; $ready = $true; break } catch {}
}
if (-not $ready) {
  docker logs --tail 30 obscura
  Fail 'Obscura ne repond pas (voir les logs au-dessus).'
}

Write-Host "`nObscura tourne sur http://localhost:$Port" -ForegroundColor Green
Write-Host 'Logs : docker logs obscura   |   Arreter : docker rm -f obscura   |   Mettre a jour : relancer ce script'
Start-Process "http://localhost:$Port"
