import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import pako from 'https://esm.sh/pako@2.1.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

function jsonError(code: string, message: string, hint: string, status: number) {
  return new Response(JSON.stringify({ code, message, hint }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

const TAIL_SCAN_BYTES = 66000

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const reqUrl = new URL(req.url)
    const manualId = reqUrl.searchParams.get('manualId')
    const filePath = reqUrl.searchParams.get('path') || 'index.html'

    if (!manualId) {
      return jsonError('BAD_REQUEST', 'manualId required', 'Passa il parametro manualId nella query string.', 400)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !supabaseServiceKey) {
      return jsonError('SERVER_ERROR', 'Server config error', 'Variabili SUPABASE_URL o SERVICE_ROLE_KEY mancanti.', 500)
    }
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Try machine_manuals first, then model_manuals
    let filePathDb = ''
    let storageBucket = 'machine-manuals'

    const { data: mm } = await supabase.from('machine_manuals').select('id, file_path, file_name').eq('id', manualId).single()
    if (mm) {
      filePathDb = mm.file_path
      storageBucket = 'machine-manuals'
    } else {
      const { data: mdl } = await supabase.from('model_manuals').select('id, file_path, file_name').eq('id', manualId).single()
      if (mdl) {
        filePathDb = mdl.file_path
        storageBucket = 'model-documents'
      }
    }

    if (!filePathDb) {
      return jsonError('MANUAL_NOT_FOUND', 'Manuale non trovato', 'Nessun manuale con ID: ' + manualId, 404)
    }

    const { data: signedUrlData, error: signedError } = await supabase.storage.from(storageBucket).createSignedUrl(filePathDb, 3600)
    if (signedError || !signedUrlData?.signedUrl) {
      return jsonError('STORAGE_ERROR', 'Impossibile accedere al file', 'Errore creazione signed URL: ' + (signedError?.message || 'unknown'), 500)
    }
    const zipUrl = signedUrlData.signedUrl

    const headRes = await fetch(zipUrl, { method: 'HEAD' })
    if (!headRes.ok) {
      return jsonError('STORAGE_ERROR', 'File ZIP non raggiungibile', 'HEAD request failed: ' + headRes.status, 500)
    }
    const zipSize = Number(headRes.headers.get('content-length') || '0')
    if (zipSize <= 0) {
      return jsonError('STORAGE_ERROR', 'ZIP size non disponibile', 'Content-Length header mancante o zero.', 500)
    }

    // Find EOCD
    const tailStart = Math.max(0, zipSize - TAIL_SCAN_BYTES)
    const tail = await fetchRange(zipUrl, tailStart, zipSize - 1)
    const eocdRel = findEOCD(tail)
    if (eocdRel === -1) {
      return jsonError('ZIP_INVALID', 'File ZIP non valido', 'End of Central Directory non trovato.', 400)
    }

    const eocd = new DataView(tail.buffer, tail.byteOffset + eocdRel, tail.byteLength - eocdRel)
    const cdSize = eocd.getUint32(12, true)
    const cdOffset = eocd.getUint32(16, true)

    const centralDir = await fetchRange(zipUrl, cdOffset, cdOffset + cdSize - 1)
    const entries = parseCentralDirectory(centralDir)

    const normalizedPath = filePath.replace(/^\/+/, '').toLowerCase()
    let entry = entries.find((e) => {
      const ep = e.fileName.replace(/^\/+/, '').toLowerCase()
      return ep === normalizedPath || ep.endsWith('/' + normalizedPath)
    })

    // Fallback: find any index.html
    if (!entry && normalizedPath === 'index.html') {
      entry = entries.find((e) => {
        const lower = e.fileName.toLowerCase()
        return lower === 'index.html' || lower.endsWith('/index.html')
      })
    }

    if (!entry) {
      return jsonError('FILE_NOT_FOUND', 'File non trovato nello ZIP', 'Il file "' + filePath + '" non esiste nell\'archivio. File disponibili: ' + entries.slice(0, 10).map(e => e.fileName).join(', '), 404)
    }

    // Read local header to find data offset
    const lhFixed = await fetchRange(zipUrl, entry.localHeaderOffset, entry.localHeaderOffset + 29)
    const lhView = new DataView(lhFixed.buffer, lhFixed.byteOffset, lhFixed.byteLength)
    if (lhView.getUint32(0, true) !== 0x04034b50) {
      return jsonError('ZIP_INVALID', 'Local header non valido', 'Signature mismatch nel local file header.', 400)
    }
    const fnLen = lhView.getUint16(26, true)
    const exLen = lhView.getUint16(28, true)
    const dataOffset = entry.localHeaderOffset + 30 + fnLen + exLen

    // Handle data descriptor (bit 3 of general purpose flag)
    const gpFlag = lhView.getUint16(6, true)
    let compressedSize = entry.compressedSize
    let uncompressedSize = entry.uncompressedSize

    // If sizes are 0 in central dir and data descriptor flag is set, try local header sizes
    if (compressedSize === 0 && (gpFlag & 0x08)) {
      // Sizes will be in data descriptor after compressed data - use central dir values which should be correct
      compressedSize = entry.compressedSize
      uncompressedSize = entry.uncompressedSize
    }

    let fileBytes: Uint8Array
    if (entry.compressionMethod === 0) {
      // Stored (no compression)
      fileBytes = await fetchRange(zipUrl, dataOffset, dataOffset + uncompressedSize - 1)
    } else if (entry.compressionMethod === 8) {
      // Deflate - use 'deflate-raw' which handles raw deflate data directly
      const compressed = await fetchRange(zipUrl, dataOffset, dataOffset + compressedSize - 1)
      try {
        fileBytes = decompressRawDeflate(compressed)
      } catch (err) {
        console.error('Decompression error for', entry.fileName, ':', err)
        return jsonError('DECOMPRESS_ERROR', 'Errore decompressione', 'Impossibile decomprimere "' + entry.fileName + '": ' + String(err), 500)
      }
    } else {
      return jsonError('UNSUPPORTED_COMPRESSION', 'Compressione non supportata', 'Metodo di compressione ' + entry.compressionMethod + ' non supportato. Solo stored (0) e deflate (8).', 400)
    }

    const contentType = getContentType(entry.fileName)
    const baseUrl = supabaseUrl + '/functions/v1/serve-manual-html?manualId=' + manualId
    const currentDir = entry.fileName.includes('/') ? entry.fileName.substring(0, entry.fileName.lastIndexOf('/') + 1) : ''

    if (contentType === 'text/html') {
      let html = new TextDecoder().decode(fileBytes)
      html = rewritePaths(html, baseUrl, currentDir)
      return new Response(html, { status: 200, headers: { ...corsHeaders, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'Content-Security-Policy': "default-src * 'unsafe-inline' 'unsafe-eval' data: blob:; img-src * data: blob:; media-src * data: blob:;", 'X-Frame-Options': 'ALLOWALL' } })
    }

    if (contentType === 'text/css') {
      let css = new TextDecoder().decode(fileBytes)
      css = rewriteCssUrls(css, baseUrl, currentDir)
      return new Response(css, { status: 200, headers: { ...corsHeaders, 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } })
    }

    return new Response(fileBytes, { status: 200, headers: { ...corsHeaders, 'Content-Type': contentType, 'Cache-Control': 'public, max-age=86400' } })

  } catch (err) {
    console.error('serve-manual-html error:', err)
    return jsonError('INTERNAL_ERROR', 'Errore interno del server', String(err), 500)
  }
})

function decompressRawDeflate(compressed: Uint8Array): Uint8Array {
  return pako.inflateRaw(compressed)
}

function rewritePaths(html: string, baseUrl: string, currentDir: string): string {
  html = html.replace(/(src\s*=\s*["'])(?!https?:\/\/|data:|#|javascript:)([^"']+)(["'])/gi, (_m, pre, path, post) => {
    return pre + baseUrl + '&path=' + encodeURIComponent(resolvePath(currentDir, path)) + post
  })
  html = html.replace(/(href\s*=\s*["'])(?!https?:\/\/|data:|#|javascript:|mailto:)([^"']+)(["'])/gi, (_m, pre, path, post) => {
    return pre + baseUrl + '&path=' + encodeURIComponent(resolvePath(currentDir, path)) + post
  })
  html = html.replace(/(url\s*\(\s*["']?)(?!https?:\/\/|data:)([^"')]+)(["']?\s*\))/gi, (_m, pre, path, post) => {
    return pre + baseUrl + '&path=' + encodeURIComponent(resolvePath(currentDir, path)) + post
  })
  return html
}

function rewriteCssUrls(css: string, baseUrl: string, currentDir: string): string {
  return css.replace(/(url\s*\(\s*["']?)(?!https?:\/\/|data:)([^"')]+)(["']?\s*\))/gi, (_m, pre, path, post) => {
    return pre + baseUrl + '&path=' + encodeURIComponent(resolvePath(currentDir, path)) + post
  })
}

function resolvePath(currentDir: string, relativePath: string): string {
  if (relativePath.startsWith('/')) return relativePath.substring(1)
  const parts = (currentDir + relativePath).split('/')
  const resolved: string[] = []
  for (const part of parts) {
    if (part === '..') resolved.pop()
    else if (part !== '.' && part !== '') resolved.push(part)
  }
  return resolved.join('/')
}

async function fetchRange(url: string, start: number, end: number): Promise<Uint8Array> {
  const res = await fetch(url, { headers: { Range: 'bytes=' + start + '-' + end } })
  if (res.status !== 206 && res.status !== 200) throw new Error('Range request failed: ' + res.status)
  return new Uint8Array(await res.arrayBuffer())
}

function findEOCD(tail: Uint8Array): number {
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tail[i] === 0x50 && tail[i + 1] === 0x4B && tail[i + 2] === 0x05 && tail[i + 3] === 0x06) return i
  }
  return -1
}

function parseCentralDirectory(cd: Uint8Array) {
  const entries: Array<{
    fileName: string
    compressedSize: number
    uncompressedSize: number
    localHeaderOffset: number
    compressionMethod: number
  }> = []
  const view = new DataView(cd.buffer, cd.byteOffset, cd.byteLength)
  let offset = 0
  while (offset + 46 <= cd.length) {
    if (view.getUint32(offset, true) !== 0x02014b50) break
    const compressionMethod = view.getUint16(offset + 10, true)
    const compressedSize = view.getUint32(offset + 20, true)
    const uncompressedSize = view.getUint32(offset + 24, true)
    const fileNameLength = view.getUint16(offset + 28, true)
    const extraFieldLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    const localHeaderOffset = view.getUint32(offset + 42, true)
    const nameBytes = cd.slice(offset + 46, offset + 46 + fileNameLength)
    const fileName = new TextDecoder().decode(nameBytes)
    if (!fileName.startsWith('__MACOSX') && !fileName.endsWith('/')) {
      entries.push({ fileName, compressedSize, uncompressedSize, localHeaderOffset, compressionMethod })
    }
    offset += 46 + fileNameLength + extraFieldLength + commentLength
  }
  return entries
}

function getContentType(filename: string): string {
  const ext = filename.toLowerCase().split('.').pop() || ''
  const types: Record<string, string> = {
    html: 'text/html', htm: 'text/html', css: 'text/css',
    js: 'application/javascript', json: 'application/json',
    xml: 'application/xml', svg: 'image/svg+xml',
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    gif: 'image/gif', webp: 'image/webp', ico: 'image/x-icon',
    woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf',
    eot: 'application/vnd.ms-fontobject', otf: 'font/otf',
    pdf: 'application/pdf', txt: 'text/plain',
    mp4: 'video/mp4', webm: 'video/webm',
    mp3: 'audio/mpeg', wav: 'audio/wav',
  }
  return types[ext] || 'application/octet-stream'
}
