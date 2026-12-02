param(
  [string]$Deck = 'artifacts/report-demo/november.pptx',
  [string]$Csv = 'fixtures/public/report-demo/december.csv',
  [string]$Output = 'artifacts/report-demo/pilot-rehearsal'
)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $Deck).Path
$destination = (New-Item -ItemType Directory -Force -Path $Output).FullName
$edited = Join-Path $destination 'office-baseline.pptx'
if ($source -eq $edited) { throw 'Select the original November demo as input.' }
Copy-Item -LiteralPath $source -Destination $edited -Force
$viewer = $null
$presentation = $null
$book = $null
$wasRunning = [bool](Get-Process -Name POWERPNT -ErrorAction SilentlyContinue)

function Find-Shape($slide, [scriptblock]$predicate) {
  $shape = $slide.Shapes | Where-Object $predicate | Select-Object -First 1
  if ($null -eq $shape) { throw "Expected an editable object on slide $($slide.SlideIndex)." }
  return $shape
}

try {
  $viewer = New-Object -ComObject PowerPoint.Application
  $presentation = $viewer.Presentations.Open($edited, 0, 0, 0)
  $clock = [Diagnostics.Stopwatch]::StartNew()
  $rows = @(Import-Csv -LiteralPath $Csv -Encoding UTF8)
  if ($rows.Count -ne 3) { throw 'The rehearsal expects three December regions.' }
  $headers = @($rows[0].PSObject.Properties.Name)
  $previous = 0
  $current = 0
  $byRegion = @{}
  foreach ($row in $rows) {
    $value = [double]$row.($headers[0])
    $byRegion.Add($row.($headers[1]), $value)
    $previous += [double]$row.($headers[2])
    $current += $value
  }
  if ($previous -ne 120 -or $current -ne 90) { throw 'The synthetic totals differ from the rehearsal.' }

  $opening = $presentation.Slides.Item(1)
  $chart = (Find-Shape $opening { $_.HasChart -eq -1 }).Chart
  $chart.ChartData.Activate()
  $book = $chart.ChartData.Workbook
  $sheet = $book.Worksheets.Item(1)
  for ($row = 2; $row -le 4; $row++) {
    $region = $sheet.Range("A$row").Value2
    if (!$byRegion.ContainsKey($region)) { throw "Unexpected chart key: $region" }
    $sheet.Range("B$row").Value2 = $byRegion[$region]
  }
  $chart.SetSourceData(('=''' + $sheet.Name + '''!$A$1:$B$4'), 2)
  $chart.Refresh()
  $book.Close($true)
  $book = $null

  $headline = Find-Shape $opening { $_.HasTextFrame -eq -1 -and $_.TextFrame.TextRange.Text -like 'Doanh thu t*' }
  $headline.TextFrame.TextRange.Text = "Revenue decreased from $previous to $current million VND"
  $kpi = Find-Shape ($presentation.Slides.Item(2)) { $_.HasTextFrame -eq -1 -and $_.TextFrame.TextRange.Text -eq '120' }
  $kpi.TextFrame.TextRange.Text = [string]$current
  $table = (Find-Shape ($presentation.Slides.Item(3)) { $_.HasTable -eq -1 }).Table
  for ($row = 2; $row -le 4; $row++) {
    $region = $table.Cell($row, 1).Shape.TextFrame.TextRange.Text.Trim()
    if (!$byRegion.ContainsKey($region)) { throw "Unexpected table key: $region" }
    $table.Cell($row, 2).Shape.TextFrame.TextRange.Text = [string]$byRegion[$region]
  }
  $presentation.Save()
  $elapsed = $clock.ElapsedMilliseconds
  $presentation.Close()
  $presentation = $viewer.Presentations.Open($edited, -1, 0, 0)
  $null = Find-Shape ($presentation.Slides.Item(1)) { $_.HasTextFrame -eq -1 -and $_.TextFrame.TextRange.Text -like 'Revenue decreased*' }
  $null = Find-Shape ($presentation.Slides.Item(2)) { $_.HasTextFrame -eq -1 -and $_.TextFrame.TextRange.Text -eq '90' }
  $table = (Find-Shape ($presentation.Slides.Item(3)) { $_.HasTable -eq -1 }).Table
  for ($row = 2; $row -le 4; $row++) {
    $region = $table.Cell($row, 1).Shape.TextFrame.TextRange.Text.Trim()
    if ([double]$table.Cell($row, 2).Shape.TextFrame.TextRange.Text -ne $byRegion[$region]) {
      throw "Saved table value differs for $region."
    }
  }
  [ordered]@{
    mode = 'synthetic Office rehearsal, automated operations'
    timeToSavedPptxMs = $elapsed
    officeVersion = $viewer.Version
    editedObjects = @('chart workbook', 'slide title', 'KPI text', 'table')
    verifiedSlides = $presentation.Slides.Count
    participants = 0
    retainedNextPeriod = $null
    sha256 = (Get-FileHash -LiteralPath $edited).Hash.ToLowerInvariant()
  } | ConvertTo-Json | Tee-Object -FilePath (Join-Path $destination 'office-baseline.json')
} finally {
  if ($null -ne $book) { $book.Close($false) }
  if ($null -ne $presentation) { $presentation.Close() }
  if ($null -ne $viewer -and -not $wasRunning) { $viewer.Quit() }
}
