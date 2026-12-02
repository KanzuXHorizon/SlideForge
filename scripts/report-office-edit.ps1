param(
  [string]$Deck = 'artifacts/report-demo/december.pptx',
  [string]$Output = 'artifacts/report-demo/office'
)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $Deck).Path
$inputHash = (Get-FileHash -LiteralPath $source).Hash
$destination = (New-Item -ItemType Directory -Force -Path $Output).FullName
$edit = Join-Path $destination 'december-office-edited.pptx'
if ($source -eq $edit) { throw 'Select the original Studio export as input.' }
Copy-Item -LiteralPath $source -Destination $edit -Force
$wasRunning = [bool](Get-Process -Name POWERPNT -ErrorAction SilentlyContinue)
$viewer = $null
$presentation = $null
$workbook = $null
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Read-Part($archive, $name) {
  $entry = $archive.GetEntry($name)
  if ($null -eq $entry) { throw "Missing Office part: $name" }
  $reader = [System.IO.StreamReader]::new($entry.Open())
  try { return [xml]$reader.ReadToEnd() }
  finally { $reader.Dispose() }
}

try {
  $clock = [Diagnostics.Stopwatch]::StartNew()
  $viewer = New-Object -ComObject PowerPoint.Application
  $presentation = $viewer.Presentations.Open($edit, 0, 0, 0)
  $slide = $presentation.Slides.Item(1)
  $chartShape = $slide.Shapes | Where-Object { $_.HasChart -eq -1 } | Select-Object -First 1
  if ($null -eq $chartShape) { throw 'No native chart was found on the first slide.' }
  $chartData = $chartShape.Chart.ChartData
  if ($chartData.IsLinked) { throw 'Expected an embedded chart workbook.' }
  $beforeImage = Join-Path $destination 'chart-before-edit.png'
  $slide.Export($beforeImage, 'PNG', 1920, 1080)
  $chartData.Activate()
  $workbook = $chartData.Workbook
  $cell = $workbook.Worksheets.Item(1).Range('B3')
  $before = $cell.Value2
  if ($null -eq $before -or $before -ne 0) { throw "Expected a numeric zero in B3. Found: $before" }
  $cell.Value2 = 7.0
  $sheetName = $workbook.Worksheets.Item(1).Name
  $chartShape.Chart.SetSourceData(('=''' + $sheetName + '''!$A$1:$B$4'), 2)
  $chartShape.Chart.Refresh()
  $workbook.Close($true)
  $workbook = $null
  $presentation.Save()
  $afterImage = Join-Path $destination 'chart-after-edit.png'
  $slide.Export($afterImage, 'PNG', 1920, 1080)
  $version = $viewer.Version
  $slides = $presentation.Slides.Count
  $presentation.Close()
  $presentation = $null

  $package = [System.IO.Compression.ZipFile]::OpenRead($edit)
  try {
    $embedded = $package.Entries | Where-Object FullName -Like 'ppt/embeddings/*.xlsx' | Select-Object -First 1
    if ($null -eq $embedded) { throw 'No embedded workbook in the saved Office copy.' }
    $stream = $embedded.Open()
    $memory = [System.IO.MemoryStream]::new()
    try { $stream.CopyTo($memory) } finally { $stream.Dispose() }
    $memory.Position = 0
    $archive = [System.IO.Compression.ZipArchive]::new($memory)
    try {
      $worksheet = Read-Part $archive 'xl/worksheets/sheet1.xml'
      $after = $worksheet.SelectSingleNode('//*[local-name()="c" and @r="B3"]/*[local-name()="v"]').InnerText
    } finally { $archive.Dispose() }
    $chart = Read-Part $package 'ppt/charts/chart1.xml'
    $cached = $chart.SelectSingleNode('//*[local-name()="numCache"]/*[local-name()="pt" and @idx="1"]/*[local-name()="v"]').InnerText
  } finally { $package.Dispose() }
  if ([double]$after -ne 7 -or [double]$cached -ne 7) { throw "Office edit did not persist in both parts. Workbook: $after. Chart: $cached." }
  $clock.Stop()
  if ((Get-FileHash -LiteralPath $source).Hash -ne $inputHash) { throw 'The source export changed.' }
  [ordered]@{
    version = $version
    slides = $slides
    embeddedCell = 'B3'
    before = $before
    after = [double]$after
    chartCacheAfter = [double]$cached
    sourceSha256 = $inputHash.ToLowerInvariant()
    editedSha256 = (Get-FileHash -LiteralPath $edit).Hash.ToLowerInvariant()
    beforeImageSha256 = (Get-FileHash -LiteralPath $beforeImage).Hash.ToLowerInvariant()
    afterImageSha256 = (Get-FileHash -LiteralPath $afterImage).Hash.ToLowerInvariant()
    elapsedMs = $clock.ElapsedMilliseconds
  } | ConvertTo-Json | Tee-Object -FilePath (Join-Path $destination 'office-edit.json')
} finally {
  if ($null -ne $workbook) { $workbook.Close($false) }
  if ($null -ne $presentation) { $presentation.Close() }
  if ($null -ne $viewer -and -not $wasRunning) { $viewer.Quit() }
}
