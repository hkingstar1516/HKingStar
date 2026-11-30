# Publishes the portfolio to Cloudflare Pages at https://keyur-hirpara-portfolio.pages.dev,
# the same way as the wedding sites: Wrangler uploads a folder, Cloudflare hosts it
# for free on a .pages.dev address. It stays online when this computer is off.
#
# One-time setup on this computer (already done for the wedding sites):
#   npx wrangler@4 login --scopes account:read user:read pages:write
#
# Build from this repo and publish:
#   powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1
# Publish a folder that is already built (for example an unzipped site):
#   powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1 -Folder "C:\path\to\site"
param(
  [string]$Project = 'keyur-hirpara-portfolio',
  [string]$Folder = ''
)
$ErrorActionPreference = 'Stop'
$env:WRANGLER_SEND_METRICS = 'false'

# The wedding invitation sites (keyur-weds-vaibhavi, jensi-weds-rushikesh, ...) are
# separate Cloudflare projects. Never upload the portfolio over one of them.
if ($Project -match 'weds|kankotri') { throw "$Project is a wedding invitation site: the portfolio is never uploaded there." }
# Cloudflare project names use lowercase letters, digits and dashes. This also keeps
# the name safe inside the cmd /c line below.
if ($Project -cnotmatch '^[a-z0-9][a-z0-9-]*$') { throw "$Project is not a Cloudflare Pages project name (lowercase letters, digits and dashes only): nothing was published." }

# Wrangler always runs from this repo. It remembers the last project name in a cache in
# the folder it runs from, so running it from a wedding site's folder would leave the
# portfolio's name there for that site's next upload.
if ($Folder) { $Folder = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Folder) }
Set-Location (Split-Path $PSScriptRoot -Parent)

if (-not $Folder) {
  # The site sits at the root of its own address, so every link starts at "/".
  $env:SITE_URL = "https://$Project.pages.dev"
  $env:BASE_PATH = '/'
  npm ci
  if ($LASTEXITCODE -ne 0) { throw 'npm ci failed: nothing was published.' }
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'The build failed: nothing was published.' }
  $Folder = 'dist'
}
if (-not (Test-Path (Join-Path $Folder 'index.html'))) { throw "No index.html in $Folder : nothing was published." }

# Creates the Cloudflare project the first time. Later runs fail with "already exists"
# (Cloudflare error 8000002), which is expected, so the upload goes ahead. Any other
# failure stops here: "pages deploy" would otherwise ask whether to create the project.
# --force is a hidden Wrangler flag. Without it, Wrangler sends a new project to Cloudflare
# Workers instead of Pages when an AI coding agent runs it. It does nothing to a project
# that already exists. cmd /c folds Wrangler's error output into its normal output, so
# Windows PowerShell 5.1 can read it without treating each line as a PowerShell error.
cmd /c "npx --yes wrangler@4 pages project create $Project --production-branch main --force 2>&1" |
  Tee-Object -Variable createLog | Out-Host
$createExit = $LASTEXITCODE
if ($createExit -ne 0) {
  $createText = $createLog | Out-String
  if ($createText -match 'already exists|\b8000002\b') {
    Write-Host "The Cloudflare project $Project already exists: uploading to it."
  } elseif ($createText -match 'CLOUDFLARE_API_TOKEN|wrangler login') {
    throw "Wrangler is not logged in on this computer (or its login expired). Run 'npx wrangler@4 login --scopes account:read user:read pages:write' once, then run this script again: nothing was published."
  } else {
    throw "Could not create the Cloudflare project $Project (Wrangler exit code $createExit, output above): nothing was published."
  }
}

# --branch main makes this upload the live version. Only changed files are sent.
npx --yes wrangler@4 pages deploy $Folder --project-name $Project --branch main --commit-dirty=true
if ($LASTEXITCODE -ne 0) { throw 'The upload failed: the live site is unchanged.' }

Write-Host ""
Write-Host "Live at https://$Project.pages.dev (it updates within about a minute)."
