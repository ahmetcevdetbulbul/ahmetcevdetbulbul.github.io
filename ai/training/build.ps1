# Rebuilds training.js + training.wasm. Needs Emscripten (https://emscripten.org).
#   .\build.ps1
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (-not (Get-Command em++ -ErrorAction SilentlyContinue)) { & "$HOME\emsdk\emsdk_env.ps1" }
em++ wasm.cpp -O3 -msimd128 -ffast-math -std=c++17 -o training.js `
    -sMODULARIZE=1 -sEXPORT_NAME=createTraining -sALLOW_MEMORY_GROWTH=1 `
    -sSTACK_SIZE=1MB "-sEXPORTED_RUNTIME_METHODS=ccall"
