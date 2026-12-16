@echo off
call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat" >nul
cd /d C:\Users\jofut\Downloads\VodkaGraphicsConfig\src-tauri

REM `call` e obrigatorio: npx e um .cmd e, sem `call`, encerraria este batch.
call npx tauri build
if errorlevel 1 exit /b %ERRORLEVEL%

REM Atualiza o SHA256SUMS.txt usado pelo auto-update (precisa bater com o exe publicado).
powershell -NoProfile -Command "$exe = 'target\release\vodka-graphics-control.exe'; $hash = (Get-FileHash -Algorithm SHA256 $exe).Hash.ToLower(); $line = $hash + '  ' + (Split-Path $exe -Leaf); Set-Content -Path 'target\release\SHA256SUMS.txt' -Value $line -Encoding ASCII"
if errorlevel 1 exit /b %ERRORLEVEL%

echo Executavel pronto: src-tauri\target\release\vodka-graphics-control.exe
exit /b 0
