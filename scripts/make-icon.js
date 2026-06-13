const sharp = require('sharp')
const fs = require('fs')
const toIco = require('to-ico')
const path = require('path')

async function generateIcons() {
  const rootDir = path.join(__dirname, '..')
  const buildDir = path.join(rootDir, 'build')
  const assetsDir = path.join(rootDir, 'assets')
  const rendererAssetsDir = path.join(rootDir, 'src/renderer/src/assets')

  if (!fs.existsSync(buildDir)) fs.mkdirSync(buildDir)
  if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir)

  // PROFESSIONAL CORPORATE DESIGN: "U" with Financial Growth Accent
  // Colors: Navy Blue (#1e3a8a) and Gold (#d4af37)
  const svgIcon = `
    <svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#0f172a;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#1e3a8a;stop-opacity:1" />
        </linearGradient>
        <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#fbbf24;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#d97706;stop-opacity:1" />
        </linearGradient>
      </defs>
      
      <!-- Premium Rounded Background -->
      <rect x="100" y="100" width="824" height="824" rx="200" fill="url(#bgGrad)"/>
      
      <!-- Stylized 'U' for Umer -->
      <path d="M350 350 V550 C350 650 400 700 512 700 C624 700 674 650 674 550 V350" fill="none" stroke="white" stroke-width="80" stroke-linecap="round"/>
      
      <!-- Financial Growth Accent (Diagonal Spark/Check) -->
      <path d="M450 800 L850 400" fill="none" stroke="url(#goldGrad)" stroke-width="40" stroke-linecap="round" filter="drop-shadow(0 5 10 rgba(0,0,0,0.5))"/>
      <path d="M750 400 L850 400 L850 500" fill="none" stroke="url(#goldGrad)" stroke-width="40" stroke-linecap="round"/>
      
      <!-- Subtle Border -->
      <rect x="100" y="100" width="824" height="824" rx="200" fill="none" stroke="white" stroke-width="10" stroke-opacity="0.2"/>
    </svg>
  `

  const svgBuffer = Buffer.from(svgIcon)
  const sizes = [256, 128, 64, 48, 32, 16]
  
  const icoBuffers = await Promise.all(
    sizes.map((size) => sharp(svgBuffer).resize(size, size).png().toBuffer())
  )
  const icoBuf = await toIco(icoBuffers)

  // Save to all locations
  fs.writeFileSync(path.join(rootDir, 'icon.ico'), icoBuf)
  fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoBuf)
  fs.writeFileSync(path.join(assetsDir, 'icon.ico'), icoBuf)

  const png512 = await sharp(svgBuffer).resize(512, 512).png().toBuffer()
  fs.writeFileSync(path.join(rootDir, 'icon.png'), png512)
  fs.writeFileSync(path.join(buildDir, 'icon.png'), png512)
  fs.writeFileSync(path.join(assetsDir, 'icon.png'), png512)
  fs.writeFileSync(path.join(rendererAssetsDir, 'logo.png'), png512)

  console.log('✅ HIGH-END CORPORATE LOGO GENERATED!')
}

generateIcons().catch(console.error)
