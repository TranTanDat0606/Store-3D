$env:RATE_LIMIT_MAX = "5000"
$env:AUTH_RATE_LIMIT_MAX = "100"
Set-Location (Join-Path $PSScriptRoot "server")
npx tsx src/server.ts
