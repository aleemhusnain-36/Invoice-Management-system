import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { PDFDocument } from 'pdf-lib';

/**
 * Sanitize strings for Windows filenames by replacing invalid characters.
 */
export function sanitizeFilename(name) {
  if (!name) return 'Unknown';
  return name.replace(/[\\/:*?"<>|]/g, '_').trim();
}

/**
 * Merges a list of image and PDF paths into a single PDF file.
 */
export async function mergeDocumentsForEmployee(employeeName, fatherName, filePaths) {
  try {
    const mergedDoc = await PDFDocument.create();
    const nonEmbeddableFiles = [];
    
    for (const filePath of filePaths) {
      if (!fs.existsSync(filePath)) {
        console.warn(`File does not exist: ${filePath}, skipping.`);
        continue;
      }
      
      const ext = path.extname(filePath).toLowerCase();
      
      if (ext === '.pdf') {
        const fileBytes = fs.readFileSync(filePath);
        // Load PDF and copy all pages
        const srcDoc = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
        const copiedPages = await mergedDoc.copyPages(srcDoc, srcDoc.getPageIndices());
        copiedPages.forEach((page) => mergedDoc.addPage(page));
      } else if (['.jpg', '.jpeg', '.png'].includes(ext)) {
        const fileBytes = fs.readFileSync(filePath);
        // Embed image as a page
        let image;
        if (ext === '.png') {
          image = await mergedDoc.embedPng(fileBytes);
        } else {
          image = await mergedDoc.embedJpg(fileBytes);
        }
        
        // A4 Dimensions: 595.28 x 841.89 points
        const a4Width = 595.28;
        const a4Height = 841.89;
        const page = mergedDoc.addPage([a4Width, a4Height]);
        
        // Scale image to fit A4 layout
        const dims = image.scaleToFit(a4Width - 40, a4Height - 40); // 20pt margin
        
        page.drawImage(image, {
          x: (a4Width - dims.width) / 2,
          y: (a4Height - dims.height) / 2,
          width: dims.width,
          height: dims.height
        });
      } else {
        // Any other file type is treated as non-embeddable and copied alongside the PDF
        nonEmbeddableFiles.push(filePath);
      }
    }
    
    // Save to userData folder
    const userDataPath = app.getPath('userData');
    const folderName = sanitizeFilename(employeeName);
    const outputDir = path.join(userDataPath, 'employee-documents', folderName);
    
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    // Copy non-embeddable files directly
    for (const fp of nonEmbeddableFiles) {
      const dest = path.join(outputDir, path.basename(fp));
      try {
        fs.copyFileSync(fp, dest);
      } catch (err) {
        console.error(`Failed to copy file ${fp} to ${dest}:`, err);
      }
    }
    
    // If no PDF pages were generated because only non-embeddable files exist, create a summary guide page
    if (mergedDoc.getPageCount() === 0) {
      const page = mergedDoc.addPage([595.28, 841.89]);
      page.drawText(`Employee Documents Index: ${employeeName}`, { x: 50, y: 780, size: 18 });
      page.drawText(`Father's Name: ${fatherName || 'N/A'}`, { x: 50, y: 750, size: 12 });
      page.drawText('All files listed below have been copied directly to this folder:', { x: 50, y: 700, size: 11 });
      
      let y = 670;
      for (const fp of nonEmbeddableFiles) {
        page.drawText(`• ${path.basename(fp)}`, { x: 60, y, size: 10 });
        y -= 20;
      }
    }
    
    const pageCount = mergedDoc.getPageCount();
    const cleanFather = fatherName ? `_S-O_${sanitizeFilename(fatherName)}` : '';
    const timestamp = Date.now();
    const finalFilename = `${sanitizeFilename(employeeName)}${cleanFather}_${timestamp}.pdf`;
    const finalPath = path.join(outputDir, finalFilename);
    
    const pdfBytes = await mergedDoc.save();
    fs.writeFileSync(finalPath, pdfBytes);
    
    return { ok: true, combinedPdfPath: finalPath, pageCount };
  } catch (err) {
    console.error('Error merging PDFs:', err);
    return { ok: false, error: err.message };
  }
}
