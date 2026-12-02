param(
  [string]$Deck = 'artifacts/export-slice/field-editable.pptx',
  [string]$Output = 'artifacts/export-slice/powerpoint-playback',
  [switch]$ExpectExit
)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $Deck).Path
$sourceHash = (Get-FileHash -LiteralPath $source).Hash.ToLowerInvariant()
$destination = (New-Item -ItemType Directory -Force -Path $Output).FullName
$wasRunning = [bool](Get-Process -Name POWERPNT -ErrorAction SilentlyContinue)
$viewer = $null
$presentation = $null
$show = $null

function Wait-ShowState($view, [string]$step, [int]$slide, [int]$click, [int]$count) {
  $clock = [Diagnostics.Stopwatch]::StartNew()
  do {
    $state = [ordered]@{
      step = $step
      slide = [int]$view.Slide.SlideIndex
      click = [int]$view.GetClickIndex()
      clickCount = [int]$view.GetClickCount()
    }
    if ($state.slide -eq $slide -and $state.click -eq $click -and $state.clickCount -eq $count) {
      return $state
    }
    Start-Sleep -Milliseconds 50
  } while ($clock.ElapsedMilliseconds -lt 3000)
  throw "Unexpected slide-show state at ${step}: $($state | ConvertTo-Json -Compress)"
}

try {
  $viewer = New-Object -ComObject PowerPoint.Application
  if ($viewer.Presentations | Where-Object { $_.FullName -eq $source }) {
    throw 'Close the open playback specimen before running this check.'
  }
  $presentation = $viewer.Presentations.Open($source, -1, 0, 0)
  if ($presentation.Slides.Count -ne 2) { throw 'Use the two-slide editable export specimen.' }
  $sequence = $presentation.Slides.Item(1).TimeLine.MainSequence
  if ($sequence.Count -ne 1) { throw 'Expected a single native animation on slide 1.' }
  $effect = $sequence.Item(1)
  $animation = [ordered]@{
    effectType = [int]$effect.EffectType
    triggerType = [int]$effect.Timing.TriggerType
    isExit = [int]$effect.Exit -eq -1
    durationMs = [int][math]::Round(1000 * $effect.Timing.Duration)
    targetId = [int]$effect.Shape.Id
    targetText = [string]$effect.Shape.TextFrame.TextRange.Text
  }
  $transition = [int]$presentation.Slides.Item(2).SlideShowTransition.EntryEffect
  # msoAnimEffectFade, msoAnimTriggerOnPageClick and ppEffectFadeSmoothly.
  if ($animation.effectType -ne 10 -or $animation.triggerType -ne 1 -or $animation.isExit -ne $ExpectExit.IsPresent -or
      $animation.durationMs -ne 400 -or !$animation.targetText.Trim() -or $transition -ne 3849) {
    throw 'PowerPoint did not recognize the expected effect, timing, target and incoming transition.'
  }

  $config = $presentation.SlideShowSettings
  $config.ShowType = 2
  $config.AdvanceMode = 1
  $config.RangeType = 1
  $show = $config.Run()
  $view = $show.View
  $states = @(
    Wait-ShowState $view 'start' 1 0 1
    $view.Next()
    Wait-ShowState $view 'after-build' 1 1 1
    # The click index starts changing while the fade is still playing.
    Start-Sleep -Milliseconds ($animation.durationMs + 250)
    $view.Next()
    Wait-ShowState $view 'after-slide-advance' 2 0 0
    Start-Sleep -Milliseconds 1000
    $view.GotoSlide(1, -1)
    Wait-ShowState $view 'after-reset' 1 0 1
    Start-Sleep -Milliseconds 1000
    $view.Next()
    Wait-ShowState $view 'after-replay' 1 1 1
    Start-Sleep -Milliseconds ($animation.durationMs + 250)
  )

  if ((Get-FileHash -LiteralPath $source).Hash.ToLowerInvariant() -ne $sourceHash) {
    throw 'The source PPTX changed during playback.'
  }
  $report = [ordered]@{
    viewer = 'Microsoft PowerPoint'
    version = [string]$viewer.Version
    sourceSha256 = $sourceHash
    animation = $animation
    slide2EntryEffect = $transition
    states = $states
  } | ConvertTo-Json -Depth 5
  [IO.File]::WriteAllText((Join-Path $destination 'playback.json'), $report, [Text.UTF8Encoding]::new($false))
  $report
} finally {
  if ($null -ne $show -and $viewer.SlideShowWindows.Count -gt 0) { $show.View.Exit() }
  # Exiting a show started from a hidden presentation can close that presentation.
  if ($null -ne $presentation -and $null -ne $viewer) {
    $open = $viewer.Presentations | Where-Object { $_.FullName -eq $source } | Select-Object -First 1
    if ($null -ne $open) { $open.Close() }
  }
  if ($null -ne $viewer -and !$wasRunning) { $viewer.Quit() }
}
