$ErrorActionPreference = 'SilentlyContinue'

$projectRoot = 'D:\My-Software-pro\invoice-management-app'
$targets = @(
  (Join-Path $projectRoot 'release'),
  (Join-Path $projectRoot 'release-fixed')
)

foreach ($target in $targets) {
  if (Test-Path $target) {
    Remove-Item $target -Recurse -Force -ErrorAction SilentlyContinue
  }
}

