# PramaanSetu Phase 0 Verification Script (Windows PowerShell)
$ErrorActionPreference = "Stop"

Write-Host "==> Checking Frontend..." -ForegroundColor Cyan
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run test
npm.cmd --prefix frontend run build

Write-Host "==> Checking Backend..." -ForegroundColor Cyan
& "backend\.venv\Scripts\python.exe" -m ruff check backend\app backend\tests
& "backend\.venv\Scripts\python.exe" -m pytest backend\tests

Write-Host "==> Checking Blockchain..." -ForegroundColor Cyan
npm.cmd --prefix blockchain run typecheck
npm.cmd --prefix blockchain run compile
npm.cmd --prefix blockchain run test

Write-Host "==> All Phase 0 checks completed." -ForegroundColor Green
