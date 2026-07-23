import fs from 'fs';
import path from 'path';
import { createWorker } from 'tesseract.js';
import { distance } from 'fastest-levenshtein';

/**
 * Clean and normalize a string by removing non-alphabetic chars, collapsing whitespace, and uppercasing.
 */
function normalizeName(name) {
  if (!name) return '';
  return name
    .replace(/[^a-zA-Z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

/**
 * OCR heuristic to extract Name and Father Name from raw text.
 */
export function extractNameAndFatherName(text) {
  if (!text) return { name: '', fatherName: '' };
  
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  
  let name = '';
  let fatherName = '';
  
  const nameRegexes = [
    /name\s*[:\-–]?\s*([a-zA-Z\s]{3,30})/i,
    /full\s*name\s*[:\-–]?\s*([a-zA-Z\s]{3,30})/i,
    /holder\s*name\s*[:\-–]?\s*([a-zA-Z\s]{3,30})/i
  ];
  
  const fatherRegexes = [
    /father(?:\s*s)?\s*name\s*[:\-–]?\s*([a-zA-Z\s]{3,30})/i,
    /father\s*[:\-–]?\s*([a-zA-Z\s]{3,30})/i,
    /\bs\/o\b\s*[:\-–]?\s*([a-zA-Z\s]{3,30})/i,
    /\bd\/o\b\s*[:\-–]?\s*([a-zA-Z\s]{3,30})/i,
    /\bw\/o\b\s*[:\-–]?\s*([a-zA-Z\s]{3,30})/i,
    /walad\s*[:\-–]?\s*([a-zA-Z\s]{3,30})/i
  ];

  for (const line of lines) {
    if (!name) {
      for (const rx of nameRegexes) {
        const m = line.match(rx);
        if (m && m[1] && !line.toLowerCase().includes('father')) {
          name = m[1].trim();
          break;
        }
      }
    }
    if (!fatherName) {
      for (const rx of fatherRegexes) {
        const m = line.match(rx);
        if (m && m[1]) {
          fatherName = m[1].trim();
          break;
        }
      }
    }
  }

  if (!name) {
    for (let i = 0; i < lines.length - 1; i++) {
      if (/^name$/i.test(lines[i]) || /^name\s*[:\-]$/i.test(lines[i])) {
        const nextLine = lines[i + 1];
        if (nextLine && /^[a-zA-Z\s]{3,30}$/.test(nextLine)) {
          name = nextLine.trim();
          break;
        }
      }
    }
  }
  
  if (!fatherName) {
    for (let i = 0; i < lines.length - 1; i++) {
      if (/^father\s*name$/i.test(lines[i]) || /^father$/i.test(lines[i])) {
        const nextLine = lines[i + 1];
        if (nextLine && /^[a-zA-Z\s]{3,30}$/.test(nextLine)) {
          fatherName = nextLine.trim();
          break;
        }
      }
    }
  }

  // If the extracted name contains a father name connector, strip it and anything after it
  if (name) {
    const splitMatch = name.match(/\s+(?:s\/o|d\/o|w\/o|walad|bin)\s+/i);
    if (splitMatch) {
      name = name.substring(0, splitMatch.index).trim();
    }
  }

  return {
    name: normalizeName(name),
    fatherName: normalizeName(fatherName)
  };
}

/**
 * Extracts text from a PDF file using pdfjs-dist (loaded via dynamic import to support ESM).
 */
async function extractPdfText(filePath) {
  try {
    // Dynamic import so Electron CJS loader doesn't choke on the ESM-only pdfjs package
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjsLib.GlobalWorkerOptions.workerSrc = '';

    const data = new Uint8Array(fs.readFileSync(filePath));
    const loadingTask = pdfjsLib.getDocument({ data, useSystemFonts: true, disableFontFace: true });
    const pdf = await loadingTask.promise;
    let fullText = '';
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map(item => item.str).join(' ');
      fullText += pageText + '\n';
    }
    
    return fullText.trim();
  } catch (err) {
    console.error(`Error reading PDF text for ${filePath}:`, err.message);
    return '';
  }
}

/**
 * OCR scanner using Tesseract.js.
 */
async function runOcrOnImage(filePath) {
  let worker = null;
  try {
    worker = await createWorker('eng');
    const { data: { text } } = await worker.recognize(filePath);
    return text;
  } catch (err) {
    console.error(`OCR failed on ${filePath}:`, err);
    return '';
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
}

/**
 * Group files into clusters based on fuzzy string matching of names.
 */
function groupFilesIntoClusters(filesList) {
  const clusters = [];
  const unmatched = [];
  
  for (const item of filesList) {
    const { extractedName, extractedFatherName } = item;
    
    if (!extractedName) {
      unmatched.push(item);
      continue;
    }
    
    // Attempt fuzzy match with existing clusters
    let bestCluster = null;
    let minDistance = 999;
    
    const combinedKey = `${extractedName}|${extractedFatherName}`;
    
    for (const cluster of clusters) {
      const clusterKey = `${cluster.guessedName}|${cluster.guessedFatherName}`;
      const dist = distance(combinedKey, clusterKey);
      
      // If names are highly similar (Levenshtein distance threshold relative to length)
      const maxLen = Math.max(combinedKey.length, clusterKey.length);
      const relativeDist = dist / maxLen;
      
      if (relativeDist < 0.25 && dist < minDistance) {
        bestCluster = cluster;
        minDistance = dist;
      }
    }
    
    if (bestCluster) {
      bestCluster.files.push(item);
    } else {
      // Create new cluster
      clusters.push({
        tempId: 'c_' + Math.random().toString(36).substr(2, 9),
        guessedName: extractedName,
        guessedFatherName: extractedFatherName,
        files: [item]
      });
    }
  }
  
  return { clusters, unmatched };
}

/**
 * Scan a directory, perform text extraction/OCR, and group files.
 */
export async function scanEmployeeDocsFolder(folderPath, onProgress) {
  if (!fs.existsSync(folderPath)) {
    throw new Error('Folder does not exist');
  }
  
  const files = fs.readdirSync(folderPath)
    .map(file => path.join(folderPath, file))
    .filter(filePath => {
      const stat = fs.statSync(filePath);
      return stat.isFile(); // Accept all file types now
    });
    
  const total = files.length;
  const processedFiles = [];
  
  for (let i = 0; i < total; i++) {
    const filePath = files[i];
    const fileName = path.basename(filePath);
    const ext = path.extname(filePath).toLowerCase();
    
    if (onProgress) {
      onProgress({ current: i + 1, total, currentFile: fileName });
    }
    
    let text = '';
    
    try {
      if (ext === '.pdf') {
        text = await extractPdfText(filePath);
      } else if (['.png', '.jpg', '.jpeg'].includes(ext)) {
        text = await runOcrOnImage(filePath);
      } else {
        // For other file types, use the filename as text to extract name heuristics
        text = fileName.replace(ext, '').replace(/[-_]/g, ' ');
      }
    } catch (e) {
      console.error(`Error processing file ${fileName}:`, e);
    }
    
    const { name, fatherName } = extractNameAndFatherName(text);
    
    processedFiles.push({
      path: filePath,
      name: fileName,
      ocrText: text,
      extractedName: name,
      extractedFatherName: fatherName
    });
  }
  
  const { clusters, unmatched } = groupFilesIntoClusters(processedFiles);
  return { clusters, unmatched };
}
