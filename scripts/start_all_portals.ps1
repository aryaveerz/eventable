<#
.SYNOPSIS
    Starts all EventAble services on separate ports simultaneously:
    - Backend API:      http://localhost:8000
    - User Portal:      http://localhost:5173
    - Admin Portal:     http://localhost:5174
    - Volunteer Portal: http://localhost:5175
#>

$frontendDir = "G:\PU-Hackathon\frontend"
$backendDir = "G:\PU-Hackathon\backend"

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$backendDir'; python -m uvicorn app.main:app --reload --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontendDir'; npm run dev:user"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontendDir'; npm run dev:admin"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontendDir'; npm run dev:volunteer"

Write-Host "Launched Backend (8000), User Portal (5173), Admin Portal (5174), and Volunteer Portal (5175)."
