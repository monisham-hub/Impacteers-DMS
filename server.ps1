# Run the same DMS server on Windows, including the Legal Assistant endpoint.
$ErrorActionPreference = 'Stop'
& node (Join-Path $PSScriptRoot 'server.mjs')
exit $LASTEXITCODE
