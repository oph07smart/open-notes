@echo off
echo ========================================================
echo Building Open Notes Windows .exe (Target: 100-250MB RAM)
echo ========================================================
npm install
npm run build:exe
echo Built successfully! Check dist/Open Notes Setup.exe
pause
