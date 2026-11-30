# Publishes the portfolio to Cloudflare Pages at https://keyur-hirpara.pages.dev,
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
  [string]$Project = 'keyur-hirpara',
  [string]$Folder = ''
)
$ErrorActionPreference = 'Stop'
$env:WRANGLER_SEND_METRICS = 'false'

# The wedding invitation sites (keyur-weds-vaibhavi, jensi-weds-rushikesh, ...) are
# separate Cloudflare projects. Never upload the portfolio over one of them.
if ($Project -match 'weds|kankotri') { throw "$Project is a wedding invitation site: the portfolio is never uploaded there." }

if (-not $Folder) {
  Set-Location (Split-Path $PSScriptRoot -Parent)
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

# Creates the Cloudflare project the first time. Later runs print "already exists"; that is fine.
npx wrangler@4 pages project create $Project --production-branch main --force

# --branch main makes this upload the live version. Only changed files are sent.
npx wrangler@4 pages deploy $Folder --project-name $Project --branch main --commit-dirty=true
if ($LASTEXITCODE -ne 0) { throw 'The upload failed: the live site is unchanged.' }

Write-Host ""
Write-Host "Live at https://$Project.pages.dev (it updates within about a minute)."
