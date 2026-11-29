@echo off
rem Typecheck + test + build. Run before declaring work done.
cd /d "%~dp0"
call npm run typecheck || exit /b 1
call npm test || exit /b 1
call npx vite build || exit /b 1
rem Sprite regression: the front poses must keep a 2-row neck (see tools/check_neck.py)
python -E -P tools\check_neck.py src\assets\player.png src\assets\player.json || exit /b 1
echo.
echo OK: typecheck, test e build passati.
