# 從已部署的 Apps Script 網址下載最新清單，覆寫 data/news.json
# 用法：powershell -ExecutionPolicy Bypass -File tools\update-news.ps1 -Url "https://script.google.com/macros/s/XXXX/exec"
param([Parameter(Mandatory = $true)][string]$Url)

$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'data\news.json'
$sep = if ($Url.Contains('?')) { '&' } else { '?' }
$resp = Invoke-WebRequest -Uri ($Url + $sep + 'fresh=1') -UseBasicParsing
$text = [System.Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray())
$data = $text | ConvertFrom-Json
if (-not $data.years) { throw '回傳內容沒有 years，請確認網址是否正確' }
[System.IO.File]::WriteAllText($out, $text, (New-Object System.Text.UTF8Encoding($false)))
$count = ($data.years | ForEach-Object { $_.items.Count } | Measure-Object -Sum).Sum
Write-Host "已更新 $out ：$($data.years.Count) 個年份、$count 個檔案"
