# Rebuilds embedding.js + embedding.wasm. Needs Emscripten (https://emscripten.org).
#   .\build.ps1
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (-not (Get-Command em++ -ErrorAction SilentlyContinue)) { & "$HOME\emsdk\emsdk_env.ps1" }
em++ wasm.cpp -O2 -std=c++17 -o embedding.js `
    -sMODULARIZE=1 -sEXPORT_NAME=createEmbedding -sALLOW_MEMORY_GROWTH=1 `
    -sSTACK_SIZE=1MB -sINITIAL_MEMORY=32MB "-sEXPORTED_RUNTIME_METHODS=ccall"
