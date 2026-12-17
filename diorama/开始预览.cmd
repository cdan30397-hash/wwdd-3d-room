@echo off
chcp 65001 >nul
setlocal
set ROOT=%~dp0
set NODE=C:\Users\15333\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe

echo 启动本地预览：http://127.0.0.1:4173/
start "" "%NODE%" "%ROOT%tools\serve.mjs" "%ROOT:~0,-1%" 4173
timeout /t 2 >nul
start "" "http://127.0.0.1:4173/"
echo.
echo 服务器在后台运行，关闭这个窗口不会停止它；要停止请关掉 node 进程。
timeout /t 3 >nul
