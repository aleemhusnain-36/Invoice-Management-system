const fs = require('fs');
const path = require('path');

const iconPath = path.join(__dirname, '../assets/icon_small.png');
const svgPath = path.join(__dirname, '../icon.svg');

if (fs.existsSync(iconPath)) {
    const base64 = fs.readFileSync(iconPath).toString('base64');
    const svgContent = `<svg width="256" height="256" viewBox="0 0 256 256" fill="none" xmlns="http://www.w3.org/2000/svg">
    <image href="data:image/png;base64,${base64}" width="256" height="256" />
</svg>`;
    fs.writeFileSync(svgPath, svgContent);
    console.log('Updated icon.svg with embedded PNG logo.');
} else {
    console.error('icon_small.png not found');
}
