import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

let workerConfigured = false

function ensureWorker(): void {
  if (workerConfigured) return
  GlobalWorkerOptions.workerSrc = workerUrl
  workerConfigured = true
}

/**
 * Renders the first page of a PDF to a PNG data URL for use as a full-page invoice background.
 */
export async function renderPdfFirstPageToDataUrl(pdfUrl: string, scale = 2): Promise<string> {
  ensureWorker()
  const loadingTask = getDocument({
    url: pdfUrl,
    withCredentials: false
  })
  const pdf = await loadingTask.promise
  const page = await pdf.getPage(1)
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D not available')
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  const renderTask = page.render({
    canvasContext: ctx,
    viewport
  })
  await renderTask.promise
  return canvas.toDataURL('image/png')
}
