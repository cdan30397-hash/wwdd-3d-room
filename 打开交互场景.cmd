@echo off
chcp 65001 >nul
setlocal
set ROOT=%~dp0
set NODE=C:\Users\15333\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
set URL=http://127.0.0.1:4173/viewer/index.html

start "" "%NODE%" "%ROOT%diorama\tools\serve.mjs" "%ROOT:~0,-1%" 4173
timeout /t 2 >nul
start "" "%URL%"
echo 已打开可交互场景：%URL%
echo 服务器在后台运行；要停止请关掉 node 进程。
timeout /t 3 >nul
