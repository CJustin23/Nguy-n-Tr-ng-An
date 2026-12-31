<#
.SYNOPSIS
  Deploy smartdine-ai to a Linux VPS over Tailscale SSH.
.EXAMPLE
  .\scripts\deploy-to-vps.ps1 -VpsHost "100.x.y.z" -VpsUser "root" -PublicMode "serve"
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$VpsHost,

  [string]$VpsUser = "root",

  [string]$RemoteDir = "/opt/smartdine-ai",

  [int]$AppPort = 3000,

  [ValidateSet("serve", "funnel", "none")]
  [string]$PublicMode = "serve"
)

$ErrorActionPreference = "Stop"
$projectDir = Split-Path -Parent $PSScriptRoot
$tarPath = Join-Path $env:TEMP "smartdine-ai-deploy.tar.gz"

Write-Host "1/4 Dong goi ma nguon smartdine-ai..." -ForegroundColor Cyan
if (Test-Path $tarPath) { Remove-Item $tarPath -Force }
tar -czf $tarPath `
  --exclude="node_modules" `
  --exclude=".next" `
  --exclude=".git" `
  --exclude="prisma/dev.db" `
  --exclude="prisma/dev.db-journal" `
  --exclude="prisma/test.db" `
  --exclude="prisma/test.db-journal" `
  --exclude=".env" `
  --exclude="uploads" `
  -C $projectDir .

Write-Host "2/4 Tai goi ma nguon len $VpsUser@$VpsHost ..." -ForegroundColor Cyan
ssh -o StrictHostKeyChecking=accept-new "$VpsUser@$VpsHost" "mkdir -p $RemoteDir"
scp "$tarPath" "${VpsUser}@${VpsHost}:/tmp/smartdine-ai-deploy.tar.gz"

Write-Host "3/4 Cai dat Node/PM2, Prisma va Next.js build tren VPS..." -ForegroundColor Cyan
$remoteScript = @"
set -euo pipefail
mkdir -p $RemoteDir
tar -xzf /tmp/smartdine-ai-deploy.tar.gz -C $RemoteDir
rm -f /tmp/smartdine-ai-deploy.tar.gz
cd $RemoteDir

if ! command -v node >/dev/null 2>&1; then
  echo "Installing Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

if ! command -v pm2 >/dev/null 2>&1; then
  sudo npm install -g pm2
fi

if [ ! -f .env ]; then
  SECRET=\$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  cat > .env <<EOF
DATABASE_URL="file:./dev.db"
JWT_SECRET="\$SECRET"
AI_PROVIDER_MODE="auto"
PORT=$AppPort
EOF
  echo "Created fresh production .env"
fi

npm ci
npx prisma generate
npx prisma db push

# Seed only if database has 0 users
USER_COUNT=\$(node -e 'const {PrismaClient}=require("@prisma/client");const p=new PrismaClient();p.user.count().then(c=>{console.log(c);p.\$disconnect()})')
if [ "\$USER_COUNT" = "0" ]; then
  echo "Seeding initial SmartDine database..."
  npx tsx prisma/seed.ts
fi

npm run build

if pm2 describe smartdine-ai >/dev/null 2>&1; then
  pm2 restart smartdine-ai --update-env
else
  PORT=$AppPort pm2 start npm --name smartdine-ai -- run start -- -p $AppPort
fi
pm2 save

if [ "$PublicMode" = "serve" ] && command -v tailscale >/dev/null 2>&1; then
  sudo tailscale serve --bg http://127.0.0.1:$AppPort || tailscale serve --bg http://127.0.0.1:$AppPort
elif [ "$PublicMode" = "funnel" ] && command -v tailscale >/dev/null 2>&1; then
  sudo tailscale funnel --bg http://127.0.0.1:$AppPort || tailscale funnel --bg http://127.0.0.1:$AppPort
fi

echo "DEPLOY_SUCCESS: SmartDine is running on port $AppPort"
"@

$remoteScriptUnix = $remoteScript -replace "`r`n", "`n"
$remoteScriptUnix | ssh "$VpsUser@$VpsHost" "bash -s"

Write-Host "4/4 Hoan tat deploy SmartDine len $VpsHost!" -ForegroundColor Green
if (Test-Path $tarPath) { Remove-Item $tarPath -Force }
