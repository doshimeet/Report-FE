<#
.SYNOPSIS
  Installs the frontend's dependencies on Windows, and logs why the install fails or stalls.

.DESCRIPTION
  1. Checks the machine: project path, Node and npm versions, npm registry and proxy
     settings, network access to the npm registry (IPv4 and IPv6), long-path support,
     antivirus, disk space and files copied from another OS.
  2. Runs "npm ci", which installs exactly the versions in package-lock.json.
  3. Watches the install. If npm prints nothing for -StallMinutes, it stops npm and
     reports where it stopped.
  4. Writes everything to setup-logs\<date-time>\ and prints a summary of likely causes.

  Run it from the frontend folder:
    powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1

.PARAMETER StallMinutes
  Minutes without any npm output before the install counts as stalled. Default 5.

.PARAMETER CheckOnly
  Run the checks and skip the install.
#>
[CmdletBinding()]
param(
  [int]$StallMinutes = 5,
  [switch]$CheckOnly
)

$ErrorActionPreference = 'Continue'
$ProjectDir = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectDir

$Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$LogDir = Join-Path $ProjectDir "setup-logs\$Stamp"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$LogFile = Join-Path $LogDir 'setup.log'
$NpmLog = Join-Path $LogDir 'npm-output.log'

$Problems = New-Object System.Collections.Generic.List[string]
$Warnings = New-Object System.Collections.Generic.List[string]

function Log([string]$Message, [string]$Color = 'Gray') {
  $line = '[{0}] {1}' -f (Get-Date -Format 'HH:mm:ss'), $Message
  Write-Host $line -ForegroundColor $Color
  Add-Content -Path $LogFile -Value $line -Encoding UTF8
}
function Section([string]$Title) { Log ''; Log "== $Title ==" 'Cyan' }
function Ok([string]$m) { Log "OK    $m" 'Green' }
function Warn([string]$m) { Log "WARN  $m" 'Yellow'; $Warnings.Add($m) }
function Fail([string]$m) { Log "FAIL  $m" 'Red'; $Problems.Add($m) }

# Runs a program and returns its trimmed output (stdout and stderr).
function Run([string]$Exe, [string[]]$ArgList) {
  try { $out = & $Exe @ArgList 2>&1 } catch { return "error: $_" }
  if ($null -eq $out) { return '' }
  return (($out | Out-String).Trim())
}
function ToVersion([string]$Text) {
  try { return [version]($Text.TrimStart('v') -replace '[^0-9.].*$', '') } catch { return [version]'0.0' }
}

Log "Development Data Workbench frontend setup, log folder: $LogDir" 'Cyan'
Log ("Windows {0}, PowerShell {1}" -f [Environment]::OSVersion.Version, $PSVersionTable.PSVersion)

# ---------------------------------------------------------------- project folder
Section 'Project folder'
Log "Path: $ProjectDir"
if (-not (Test-Path (Join-Path $ProjectDir 'package.json'))) {
  Fail 'No package.json here. The script must sit in frontend\scripts of the repo.'
}
if (-not (Test-Path (Join-Path $ProjectDir 'package-lock.json'))) {
  Fail 'package-lock.json is missing. Restore it from git: npm ci needs it.'
} else { Ok 'package-lock.json present' }

if ($ProjectDir.Length -gt 60) {
  Warn "Project path is $($ProjectDir.Length) characters long. Move the repo to a short path such as C:\dev\Report-FE."
} else { Ok "Path length $($ProjectDir.Length)" }

$oneDriveRoots = @($env:OneDrive, $env:OneDriveCommercial, $env:OneDriveConsumer) | Where-Object { $_ }
$inOneDrive = $false
foreach ($root in $oneDriveRoots) {
  if ($ProjectDir.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) { $inOneDrive = $true }
}
if ($inOneDrive -or $ProjectDir -match 'OneDrive') {
  Fail 'The project is inside a OneDrive folder. OneDrive locks and uploads files during the install. Move it to C:\dev or C:\Users\<you>\dev.'
} else { Ok 'Not in a OneDrive folder' }

try {
  $longPaths = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' -Name LongPathsEnabled -ErrorAction Stop).LongPathsEnabled
  if ($longPaths -eq 1) { Ok 'Windows long paths enabled' }
  else { Warn 'Windows long paths are off. Keep the project path short (this is why).' }
} catch { Log 'Could not read the long-paths setting' }

$drive = Get-PSDrive -Name ($ProjectDir.Substring(0, 1)) -ErrorAction SilentlyContinue
if ($drive) {
  $freeGb = [math]::Round($drive.Free / 1GB, 1)
  if ($freeGb -lt 2) { Fail "Only $freeGb GB free on $($drive.Name):. The install needs about 1 GB plus cache." }
  else { Ok "$freeGb GB free on $($drive.Name):" }
}

if (Test-Path (Join-Path $ProjectDir '.next')) {
  Remove-Item -Recurse -Force (Join-Path $ProjectDir '.next') -ErrorAction SilentlyContinue
  Log 'Removed .next (build cache, possibly from another machine; it is rebuilt by npm run dev)'
}
$macBinary = Get-ChildItem (Join-Path $ProjectDir 'node_modules\@next') -Filter 'swc-darwin-*' -Directory -ErrorAction SilentlyContinue
if ($macBinary) {
  Warn 'node_modules was copied from a Mac. npm ci replaces it, do not copy node_modules between machines.'
} elseif (Test-Path (Join-Path $ProjectDir 'node_modules')) {
  Log 'node_modules exists. npm ci deletes and reinstalls it.'
}

if (Test-Path (Join-Path $ProjectDir '.env.local')) { Ok '.env.local present' }
else { Warn '.env.local is missing (git does not track it). The app runs on sample data until you copy it from your other machine.' }

# ---------------------------------------------------------------- node and npm
Section 'Node.js and npm'
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Fail 'Node.js is not installed or not on PATH. Install Node 22 LTS from https://nodejs.org and open a new terminal.'
} else {
  $nodeVersion = Run 'node' @('-v')
  Log "node $nodeVersion at $($nodeCmd.Source)"
  $v = ToVersion $nodeVersion
  if ($v -lt [version]'20.9.0') {
    Fail "Node $nodeVersion is too old. Next.js 16 needs 20.9 or newer. Install Node 22 LTS."
  } elseif ($v.Major % 2 -eq 1) {
    Warn "Node $nodeVersion is not an LTS release. Node 22 LTS is the tested version."
  } else { Ok "Node $nodeVersion" }
}

$npmVersion = Run 'npm.cmd' @('-v')
if (-not $npmVersion -or $npmVersion -notmatch '^\d') {
  Fail "npm does not run: $npmVersion"
} else {
  Log "npm $npmVersion"
  if ((ToVersion $npmVersion) -lt [version]'9.0.0') {
    Fail "npm $npmVersion is too old for this lockfile. Install Node 22 LTS, which ships npm 10."
  } else { Ok "npm $npmVersion" }
}

# ---------------------------------------------------------------- npm settings
Section 'npm settings'
$registry = Run 'npm.cmd' @('config', 'get', 'registry')
Log "registry    = $registry"
if ($registry -notmatch '^https://registry\.npmjs\.org/?$') {
  Fail "npm registry is $registry. Every package in the lockfile comes from https://registry.npmjs.org/. Fix: npm config set registry https://registry.npmjs.org/"
} else { Ok 'Public npm registry' }

foreach ($key in 'proxy', 'https-proxy', 'strict-ssl', 'cafile') {
  $value = Run 'npm.cmd' @('config', 'get', $key)
  Log ("{0,-11} = {1}" -f $key, $value)
}
foreach ($name in 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'NODE_OPTIONS', 'NODE_EXTRA_CA_CERTS') {
  $value = [Environment]::GetEnvironmentVariable($name)
  if ($value) { Log "env $name = $value" }
}
$proxy = Run 'npm.cmd' @('config', 'get', 'https-proxy')
if ($proxy -and $proxy -ne 'null') { Warn "npm uses the proxy $proxy. If that proxy is gone, run: npm config delete https-proxy" }

# ---------------------------------------------------------------- network
Section 'Network access to the npm registry'
$probe = Join-Path $LogDir 'probe.js'
@'
const started = Date.now();
fetch('https://registry.npmjs.org/react', { signal: AbortSignal.timeout(15000) })
  .then(r => { console.log('OK ' + r.status + ' in ' + (Date.now() - started) + ' ms'); })
  .catch(e => {
    const code = (e.cause && (e.cause.code || e.cause.message)) || e.name || String(e);
    console.log('FAIL ' + code + ' after ' + (Date.now() - started) + ' ms');
    process.exitCode = 1;
  });
'@ | Set-Content -Path $probe -Encoding ASCII

$NeedIpv4First = $false
if ($nodeCmd) {
  $savedNodeOptions = $env:NODE_OPTIONS
  $env:NODE_OPTIONS = ''
  $defaultResult = Run 'node' @($probe)
  $env:NODE_OPTIONS = '--dns-result-order=ipv4first'
  $ipv4Result = Run 'node' @($probe)
  $env:NODE_OPTIONS = $savedNodeOptions
  Log "Node, default DNS order: $defaultResult"
  Log "Node, IPv4 first:        $ipv4Result"

  if ($defaultResult -like 'OK*') {
    Ok 'Node reaches the npm registry'
  } elseif ($ipv4Result -like 'OK*') {
    Fail 'Node only reaches the registry over IPv4 (broken IPv6 makes npm wait forever). The script installs with IPv4 first. To make it permanent: setx NODE_OPTIONS --dns-result-order=ipv4first'
    $NeedIpv4First = $true
  } elseif ("$defaultResult $ipv4Result" -match 'CERT|certificate|SELF_SIGNED') {
    Fail 'HTTPS to the registry fails a certificate check: the network inspects HTTPS traffic. Ask IT for the root certificate (.pem) and run: npm config set cafile C:\path\to\cert.pem (and setx NODE_EXTRA_CA_CERTS C:\path\to\cert.pem)'
  } else {
    Fail 'Node cannot reach https://registry.npmjs.org. Check the internet connection, VPN or firewall, or ask IT whether the npm registry is blocked.'
  }
}

try {
  $tcp = Test-NetConnection -ComputerName 'registry.npmjs.org' -Port 443 -WarningAction SilentlyContinue
  if ($tcp.TcpTestSucceeded) { Ok "TCP 443 to registry.npmjs.org ($($tcp.RemoteAddress))" }
  else { Warn 'Windows cannot open a connection to registry.npmjs.org on port 443.' }
} catch { Log 'Test-NetConnection not available' }

# ---------------------------------------------------------------- antivirus
Section 'Antivirus'
try {
  $mp = Get-MpComputerStatus -ErrorAction Stop
  if ($mp.RealTimeProtectionEnabled) {
    Log 'Microsoft Defender real-time protection is on. It scans every installed file and can make the install very slow.'
    try {
      $excluded = (Get-MpPreference -ErrorAction Stop).ExclusionPath
      if ($excluded -and ($excluded | Where-Object { $ProjectDir.StartsWith($_, [StringComparison]::OrdinalIgnoreCase) })) {
        Ok 'The project folder is excluded from Defender scans'
      } else {
        Warn 'The project folder is not excluded from Defender scans. If the install is slow, add it under Windows Security > Virus & threat protection > Exclusions (or ask IT).'
      }
    } catch { Log 'Could not read Defender exclusions (needs admin rights). That is fine.' }
  } else { Ok 'Defender real-time protection is off' }
} catch { Log 'Defender status not available (another antivirus may be in use)' }

# ---------------------------------------------------------------- install
function Write-Summary([int]$ExitCode) {
  Section 'Summary'
  if ($Problems.Count -eq 0 -and $Warnings.Count -eq 0) { Ok 'No problems found' }
  foreach ($p in $Problems) { Log "PROBLEM  $p" 'Red' }
  foreach ($w in $Warnings) { Log "WARNING  $w" 'Yellow' }
  Log ''
  Log "Full log: $LogFile" 'Cyan'
  if (Test-Path $NpmLog) { Log "npm output: $NpmLog" 'Cyan' }
  exit $ExitCode
}

if ($CheckOnly) { Log 'CheckOnly: skipping the install'; Write-Summary 0 }

$blocking = $Problems | Where-Object { $_ -match 'package.json|package-lock|not installed|too old|does not run' }
if ($blocking) {
  Log 'Fix the problems above before installing.' 'Red'
  Write-Summary 1
}

Section 'Installing (npm ci)'
Log "Stops and reports if npm prints nothing for $StallMinutes minutes."
$savedNodeOptions = $env:NODE_OPTIONS
if ($NeedIpv4First) { $env:NODE_OPTIONS = '--dns-result-order=ipv4first' }

$npmArgs = 'ci --no-audit --no-fund --foreground-scripts --loglevel=http'
$process = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', "npm $npmArgs > `"$NpmLog`" 2>&1" `
  -WorkingDirectory $ProjectDir -NoNewWindow -PassThru
$null = $process.Handle  # without this, Windows PowerShell loses the exit code
$env:NODE_OPTIONS = $savedNodeOptions

$position = 0L
$lastOutput = Get-Date
$started = Get-Date
$stalled = $false
while (-not $process.HasExited) {
  Start-Sleep -Seconds 3
  if (Test-Path $NpmLog) {
    $stream = [System.IO.File]::Open($NpmLog, 'Open', 'Read', 'ReadWrite')
    try {
      if ($stream.Length -gt $position) {
        $stream.Seek($position, 'Begin') | Out-Null
        $reader = New-Object System.IO.StreamReader($stream)
        $text = $reader.ReadToEnd()
        $position = $stream.Length
        $lastOutput = Get-Date
        foreach ($line in ($text -split "`r?`n")) { if ($line) { Write-Host "  npm> $line" -ForegroundColor DarkGray } }
      }
    } finally { $stream.Dispose() }
  }
  if (((Get-Date) - $lastOutput).TotalMinutes -ge $StallMinutes) {
    $stalled = $true
    taskkill.exe /PID $process.Id /T /F | Out-Null
    break
  }
}
$elapsed = [math]::Round(((Get-Date) - $started).TotalMinutes, 1)
$process.WaitForExit()
$npmExit = $process.ExitCode

$tail = @()
if (Test-Path $NpmLog) { $tail = Get-Content $NpmLog -Tail 40 }
$tailText = ($tail -join "`n")
# Only error and warning lines: normal download lines name packages (sharp, ...) and would match by mistake.
$errorText = (($tail | Where-Object { $_ -match '(?i)npm (error|ERR!|warn)|gyp|Error:' }) -join "`n")
Log ''
Log 'Last lines of npm output:'
foreach ($line in $tail) { Log "  $line" }

# ---------------------------------------------------------------- diagnosis
Section 'Diagnosis'
if (-not $stalled -and $npmExit -eq 0) {
  Ok "Install finished in $elapsed minutes. Start the app with: npm run dev"
  Write-Summary 0
}

if ($stalled) { Fail "npm printed nothing for $StallMinutes minutes and was stopped (after $elapsed minutes in total)." }
else { Fail "npm ci failed with exit code $npmExit after $elapsed minutes." }

$found = $false
$rules = @(
  @{ Pattern = 'ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|ENOTFOUND|socket hang up|network'; Cause = 'Network: npm lost or could not open the connection to the registry. Check VPN, firewall or Wi-Fi, then run the script again.' },
  @{ Pattern = 'CERT|certificate|SELF_SIGNED'; Cause = 'HTTPS certificate check failed: the network inspects HTTPS. Ask IT for the root certificate and set it with npm config set cafile.' },
  @{ Pattern = 'EPERM|EBUSY|EACCES|operation not permitted|resource busy'; Cause = 'A file was locked: usually antivirus, OneDrive or an open editor or dev server. Close VS Code and terminals, exclude the folder from Defender, then run again.' },
  @{ Pattern = 'ENAMETOOLONG|path too long'; Cause = 'Path too long: move the repo to a short path such as C:\dev\Report-FE.' },
  @{ Pattern = 'EINTEGRITY|integrity checksum'; Cause = 'Corrupt npm cache: run npm cache clean --force, then run the script again.' },
  @{ Pattern = 'ENOSPC|no space'; Cause = 'Disk full: free some space.' },
  @{ Pattern = 'EBADENGINE|Unsupported engine'; Cause = 'Wrong Node version: install Node 22 LTS.' },
  @{ Pattern = 'node-gyp|gyp ERR|sharp.*(install|build)'; Cause = 'A native package (sharp) tried to build from source instead of downloading its Windows binary. Usually an old Node or npm, or a blocked download: install Node 22 LTS and run again.' },
  @{ Pattern = 'E401|E403|ENEEDAUTH|authentication'; Cause = 'The registry refused access: npm points at a private registry or has a stale login. Run npm config set registry https://registry.npmjs.org/' }
)
foreach ($rule in $rules) {
  if ($errorText -match $rule.Pattern) { Fail $rule.Cause; $found = $true }
}
if (-not $found) {
  if (-not $tailText) {
    Fail 'npm printed nothing at all. It is stuck before downloading: almost always the network or registry settings above.'
  } elseif ($stalled -and (($tail | Select-Object -Last 5) -match '^> |install|gyp')) {
    Fail 'npm was stuck running a package install script (usually sharp building from source). Install Node 22 LTS and run again.'
  } elseif ($stalled -and (($tail | Select-Object -Last 3) -match 'GET|fetch|http')) {
    Fail 'npm was waiting on a download. Network or IPv6 problem: see the network checks above.'
  } else {
    Fail 'No known pattern matched. Send setup.log and npm-output.log from the log folder.'
  }
}
$npmDebugDir = Join-Path $env:LOCALAPPDATA 'npm-cache\_logs'
$latestDebug = Get-ChildItem $npmDebugDir -Filter '*-debug-*.log' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($latestDebug) {
  Copy-Item $latestDebug.FullName $LogDir -ErrorAction SilentlyContinue
  Log "Copied npm's own debug log: $($latestDebug.Name)"
}
Write-Summary 1
