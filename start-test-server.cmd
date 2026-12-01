@echo off
set RATE_LIMIT_MAX=5000
set AUTH_RATE_LIMIT_MAX=100
cd /d "%~dp0server"
npx tsx src/server.ts
