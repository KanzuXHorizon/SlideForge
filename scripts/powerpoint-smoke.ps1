param(
  [string]$Deck = 'artifacts/export-slice/field-editable.pptx',
  [string]$Output = 'artifacts/export-slice/powerpoint',
  [ValidateSet('Chart', 'Table', 'DashedLine')]
  [string]$ExpectedShape = 'Chart',
  [ValidateRange(1, 200)]
  [int]$SlideNumber = 1
)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $Deck).Path
$destination = (New-Item -ItemType Directory -Force $Output).FullName
$wasRunning = [bool](Get-Process -Name POWERPNT -ErrorAction SilentlyContinue)
$viewer = $null
$presentation = $null
try {
  $viewer = New-Object -ComObject PowerPoint.Application
  $presentation = $viewer.Presentations.Open($source, -1, 0, 0)
  $slide = $presentation.Slides.Item($SlideNumber)
  $charts = @($slide.Shapes | Where-Object { $_.HasChart -eq -1 }).Count
  $tables = @($slide.Shapes | Where-Object { $_.HasTable -eq -1 }).Count
  $dashedLines = @($slide.Shapes | Where-Object { $_.Type -eq 9 -and $_.Line.DashStyle -gt 1 }).Count
  $image = Join-Path $destination "powerpoint-slide-$SlideNumber.png"
  $slide.Export($image, 'PNG', 1920, 1080)
  $result = [ordered]@{
    Version = $viewer.Version
    Slides = $presentation.Slides.Count
    InspectedSlide = $SlideNumber
    EditableChartsOnSlide = $charts
    EditableTablesOnSlide = $tables
    EditableDashedLinesOnSlide = $dashedLines
    MainSequenceCount = $slide.TimeLine.MainSequence.Count
    RenderSHA256 = (Get-FileHash -LiteralPath $image).Hash.ToLowerInvariant()
  }
  $viewerFile = "viewer-$SlideNumber.json"
  if ($SlideNumber -eq 1) {
    $viewerFile = 'viewer.json'
    $result.EditableChartsOnFirstSlide = $charts
    $result.EditableTablesOnFirstSlide = $tables
    $result.FirstSlideMainSequenceCount = $result.MainSequenceCount
  }
  $result | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $destination $viewerFile)
  $result | ConvertTo-Json
  if (($ExpectedShape -eq 'Chart' -and $charts -lt 1) -or ($ExpectedShape -eq 'Table' -and $tables -lt 1) -or
      ($ExpectedShape -eq 'DashedLine' -and $dashedLines -lt 1)) {
    throw "The sample lost its native $ExpectedShape object."
  }
} finally {
  if ($null -ne $presentation) { $presentation.Close() }
  if ($null -ne $viewer -and -not $wasRunning) { $viewer.Quit() }
}
