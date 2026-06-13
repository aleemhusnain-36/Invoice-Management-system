const pdfjsLib = require('pdfjs-dist');
const path = require('path');

const loadingTask = pdfjsLib.getDocument(path.join(__dirname, '../assets/INVOICE-24.pdf'));

loadingTask.promise.then(async (pdf) => {
  console.log(`PDF loaded. Pages: ${pdf.numPages}`);
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items.map(item => item.str);
    console.log(`--- Page ${i} ---`);
    console.log(strings.join(' '));
  }
}).catch(err => {
  console.error('Error loading PDF:', err);
});
