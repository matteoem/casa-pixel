@echo off
rem Typecheck + test + build. Run before declaring work done.
cd /d "%~dp0"
call npm run typecheck || exit /b 1
call npm test || exit /b 1
call npx vite build || exit /b 1
echo.
echo OK: typecheck, test e build passati.
