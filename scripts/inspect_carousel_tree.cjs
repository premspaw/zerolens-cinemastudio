const fs = require('fs');

const src = fs.readFileSync('src/components/pages/CarouselStudio.jsx', 'utf8').split('\n');

for (let i = 1555; i < src.length; i++) {
  const line = src[i];
  if (line.match(/^(\s{8,16})<[a-zA-Z]/) || line.match(/^(\s{8,16})<\/[a-zA-Z]/) || line.includes('hasImages') || line.includes('carouselData')) {
    console.log((i + 1) + ': ' + line.substring(0, 80));
  }
}

