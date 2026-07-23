[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

$recommendedModels = @(
  "qwen3.6:27b",
  "gemma4:26b",
  "qwen3.5:27b",
  "mistral-small3.2:24b",
  "gpt-oss:20b",
  "glm-4.7-flash:q4_K_M",
  "lfm2:24b",
  "ministral-3:14b",
  "deepseek-r1:14b",
  "phi4-reasoning:14b",
  "magistral:24b",
  "cogito:14b",
  "qwen3-coder:30b",
  "devstral:24b",
  "qwen2.5-coder:14b",
  "codestral:22b",
  "qwen3-vl:8b",
  "llama3.2-vision:11b",
  "translategemma:27b",
  "aya-expanse:8b"
)

if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  throw "Ollama was not found on PATH."
}

$failedModels = [System.Collections.Generic.List[string]]::new()

foreach ($modelTag in $recommendedModels) {
  Write-Host ""
  Write-Host "Pulling $modelTag" -ForegroundColor Cyan

  & ollama pull $modelTag
  if ($LASTEXITCODE -ne 0) {
    Write-Warning "Retrying $modelTag once."
    & ollama pull $modelTag
  }

  if ($LASTEXITCODE -ne 0) {
    $failedModels.Add($modelTag)
    Write-Error "Failed to pull $modelTag after two attempts." -ErrorAction Continue
  }
}

Write-Host ""
Write-Host "Installed Ollama models:" -ForegroundColor Green
& ollama list

if ($failedModels.Count -gt 0) {
  throw "Failed models: $($failedModels -join ', ')"
}

Write-Host "All 20 RTX 3090 recommendations are installed." -ForegroundColor Green
