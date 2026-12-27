# Launches Python FastAPI (8000), Node.js Express (5000), and React Vite (5173)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting AlgebraLab (Pure Algebraic Coding Theory Workbench)..." -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\python-api'; python -m uvicorn main:app --host 127.0.0.1 --port 8000"
Start-Sleep -Seconds 1
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\server'; npm start"
Start-Sleep -Seconds 1
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\client'; npm run dev"

Write-Host "Services launching:" -ForegroundColor Green
Write-Host "  - React UI:        http://localhost:5173"
Write-Host "  - Node.js API:     http://localhost:5000/api/health"
Write-Host "  - Python FastAPI:  http://127.0.0.1:8000/docs"
Write-Host "  - MongoDB:         mongodb://127.0.0.1:27017/algebralab"
