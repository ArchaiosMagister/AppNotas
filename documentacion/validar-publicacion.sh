#!/usr/bin/env bash
# Gate local reproducible. It does NOT deploy or use a real notebook.
set -euo pipefail
cd "$(dirname "$0")/.."
if command -v sha256sum >/dev/null 2>&1; then sha256sum -c SHA256SUMS; else shasum -a 256 -c SHA256SUMS; fi
python3 -m py_compile documentacion/browser-smoke.py
node --test documentacion/regression.mjs documentacion/parity-r06.mjs documentacion/parity-r07.mjs documentacion/parity-r08.mjs documentacion/parity-r09.mjs documentacion/parity-r10.mjs documentacion/parity-r11.mjs documentacion/parity-r12.mjs documentacion/parity-r13.mjs
node --test documentacion/deploy-fq.test.mjs
node documentacion/repetir-paridad.mjs
find dist-fq -name '*.js' -print0 | xargs -0 -n1 node --check
python3 documentacion/extractores/audit-pages-r11.py
# Browser runner must return zero, never accept 'blocked'. Writes report outside dist-fq.
python3 documentacion/browser-smoke.py "$@"
printf '\nValidación automatizada superada. Antes de desplegar, completar ACEPTACION.md, cotejo curricular literal y comprobaciones de dispositivos reales.\n'
