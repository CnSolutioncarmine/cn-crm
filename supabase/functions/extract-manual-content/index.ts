import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ExtractedImage {
  name: string;
  path: string;
  url: string;
  size: number;
  context?: string;
}

// Hard limits to keep the function within compute/memory budget
const MAX_IMAGES_TO_EXTRACT = 40;
const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2MB per image
const MAX_TOTAL_IMAGE_BYTES = 25 * 1024 * 1024; // 25MB total
const TAIL_SCAN_BYTES = 66_000; // EOCD is within last 65,557 bytes

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  let manualId: string | undefined

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    ;({ manualId } = await req.json())
    if (!manualId) {
      return json({ error: 'Manual ID required' }, 400)
    }

    const { data: manual, error: manualError } = await supabase
      .from('machine_manuals')
      .select('*')
      .eq('id', manualId)
      .single()

    if (manualError || !manual) {
      return json({ error: 'Manual not found' }, 404)
    }

    await supabase
      .from('machine_manuals')
      .update({ extraction_status: 'processing' })
      .eq('id', manualId)

    const fileName = String(manual.file_name || '').toLowerCase()
    let extractedImages: ExtractedImage[] = []
    let parsedContent = ''

    if (fileName.endsWith('.zip')) {
      const { data: signedUrlData, error: signedError } = await supabase.storage
        .from('machine-manuals')
        .createSignedUrl(manual.file_path, 3600)

      if (signedError || !signedUrlData?.signedUrl) {
        throw new Error('Failed to create signed URL')
      }

      const zipUrl = signedUrlData.signedUrl

      // HEAD for size
      const headRes = await fetch(zipUrl, { method: 'HEAD' })
      if (!headRes.ok) throw new Error('Failed to read ZIP metadata')

      const sizeHeader = headRes.headers.get('content-length')
      const zipSize = sizeHeader ? Number(sizeHeader) : NaN
      if (!Number.isFinite(zipSize) || zipSize <= 0) throw new Error('ZIP size not available')

      // Fetch tail chunk to find EOCD
      const tailStart = Math.max(0, zipSize - TAIL_SCAN_BYTES)
      const tail = await fetchRange(zipUrl, tailStart, zipSize - 1)

      const eocdRel = findEOCD(tail)
      if (eocdRel === -1) throw new Error('Invalid ZIP: EOCD not found')

      const eocd = new DataView(tail.buffer, tail.byteOffset + eocdRel, tail.byteLength - eocdRel)
      // EOCD layout
      // 0..3  signature 0x06054b50
      // 10..11 total entries
      // 12..15 cd size
      // 16..19 cd offset
      const totalEntries = eocd.getUint16(10, true)
      const cdSize = eocd.getUint32(12, true)
      const cdOffset = eocd.getUint32(16, true)

      // ZIP64 not supported in this lightweight extractor
      if (cdSize === 0xffffffff || cdOffset === 0xffffffff) {
        throw new Error('ZIP64 non supportato: comprimi il file in ZIP standard')
      }

      // Fetch Central Directory only
      const cdEnd = cdOffset + cdSize - 1
      const centralDir = await fetchRange(zipUrl, cdOffset, cdEnd)

      const entries = parseCentralDirectory(centralDir)

      // Select candidates
      const htmlEntries = entries
        .filter((e) => e.fileName.toLowerCase().match(/\.(html?|txt)$/) && !e.fileName.startsWith('__MACOSX'))
        .slice(0, 5)

      const imageEntries = entries
        .filter((e) =>
          e.fileName.toLowerCase().match(/\.(jpg|jpeg|png|gif|webp)$/) &&
          !e.fileName.startsWith('__MACOSX') &&
          e.uncompressedSize > 1000 &&
          e.uncompressedSize <= MAX_IMAGE_SIZE &&
          e.compressionMethod === 0 // stored only (no decompression)
        )
        .slice(0, MAX_IMAGES_TO_EXTRACT)

      // Extract small HTML (stored only) to get context/text
      let htmlContent = ''
      for (const e of htmlEntries) {
        if (e.compressionMethod !== 0) continue

        const localHeader = await readLocalHeader(zipUrl, e.localHeaderOffset)
        const data = await fetchRange(zipUrl, localHeader.dataOffset, localHeader.dataOffset + e.uncompressedSize - 1)
        htmlContent += new TextDecoder().decode(data) + '\n\n'
      }
      parsedContent = extractTextFromHtml(htmlContent)

      // Extract images via range reads
      let totalBytes = 0
      for (const e of imageEntries) {
        if (totalBytes >= MAX_TOTAL_IMAGE_BYTES) break

        const localHeader = await readLocalHeader(zipUrl, e.localHeaderOffset)

        // Safety: ensure file fits
        if (e.uncompressedSize <= 0 || e.uncompressedSize > MAX_IMAGE_SIZE) continue

        const imgBytes = await fetchRange(
          zipUrl,
          localHeader.dataOffset,
          localHeader.dataOffset + e.uncompressedSize - 1
        )

        const safeName =
          e.fileName.split('/').pop()?.replace(/[^a-zA-Z0-9._-]/g, '_') || `image-${Date.now()}.jpg`
        const imagePath = `${manual.machine_id}/extracted/${manualId}/${Date.now()}-${safeName}`

        const { error: uploadError } = await supabase.storage
          .from('machine-manuals')
          .upload(imagePath, imgBytes, { contentType: getContentType(e.fileName), upsert: true })

        if (!uploadError) {
          const { data: urlData } = supabase.storage.from('machine-manuals').getPublicUrl(imagePath)

          extractedImages.push({
            name: safeName,
            path: imagePath,
            url: urlData.publicUrl,
            size: e.uncompressedSize,
            context: findImageContext(htmlContent, e.fileName),
          })

          totalBytes += e.uncompressedSize
        }
      }

    } else if (fileName.endsWith('.pdf')) {
      parsedContent = '[PDF - Contenuto da inserire manualmente]'
    } else {
      parsedContent = '[Documento - Contenuto da inserire manualmente]'
    }

    // HEAD + TAIL strategy: include first 50k + last 50k characters
    // This ensures maintenance tables (often at end of manuals) are included
    const MAX_HEAD = 50_000;
    const MAX_TAIL = 50_000;
    let finalContent = '';
    
    if (parsedContent.length <= MAX_HEAD + MAX_TAIL) {
      finalContent = parsedContent;
    } else {
      const head = parsedContent.substring(0, MAX_HEAD);
      const tail = parsedContent.substring(parsedContent.length - MAX_TAIL);
      finalContent = head + '\n\n=== [CONTENUTO INTERMEDIO OMESSO] ===\n\n' + tail;
    }

    await supabase
      .from('machine_manuals')
      .update({
        parsed_content: finalContent.substring(0, 100_000), // Allow up to 100k
        extracted_images: extractedImages,
        extraction_status: 'completed',
        is_parsed: parsedContent.length > 0,
      })
      .eq('id', manualId)

    return json({ success: true, imagesCount: extractedImages.length }, 200)
  } catch (err: any) {
    console.error('extract-manual-content error:', err)

    if (manualId) {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!
        const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
        const supabase = createClient(supabaseUrl, supabaseServiceKey)
        await supabase.from('machine_manuals').update({ extraction_status: 'failed' }).eq('id', manualId)
      } catch (e) {
        console.error('Failed to update status:', e)
      }
    }

    return json({ error: err?.message || 'Unknown error' }, 500)
  }
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

async function fetchRange(url: string, start: number, end: number): Promise<Uint8Array> {
  const res = await fetch(url, {
    headers: {
      Range: `bytes=${start}-${end}`,
    },
  })
  if (!(res.status === 206 || res.status === 200)) {
    throw new Error(`Range request failed (${res.status})`)
  }
  const buf = await res.arrayBuffer()
  return new Uint8Array(buf)
}

function findEOCD(tail: Uint8Array): number {
  // EOCD signature: 50 4B 05 06
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 0x05 && tail[i + 3] === 0x06) return i
  }
  return -1
}

type CDEntry = {
  fileName: string
  compressedSize: number
  uncompressedSize: number
  localHeaderOffset: number
  compressionMethod: number
}

function parseCentralDirectory(cd: Uint8Array): CDEntry[] {
  const entries: CDEntry[] = []
  const view = new DataView(cd.buffer, cd.byteOffset, cd.byteLength)

  let offset = 0
  while (offset + 46 <= cd.length) {
    // Central dir header signature 0x02014b50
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

    entries.push({ fileName, compressedSize, uncompressedSize, localHeaderOffset, compressionMethod })

    offset += 46 + fileNameLength + extraFieldLength + commentLength
  }

  return entries
}

async function readLocalHeader(zipUrl: string, localHeaderOffset: number): Promise<{ dataOffset: number }> {
  // Local header is 30 bytes + variable name/extra
  const fixed = await fetchRange(zipUrl, localHeaderOffset, localHeaderOffset + 29)
  const view = new DataView(fixed.buffer, fixed.byteOffset, fixed.byteLength)

  // Local file header signature 0x04034b50
  const sig = view.getUint32(0, true)
  if (sig !== 0x04034b50) throw new Error('Invalid ZIP: local header signature mismatch')

  const fileNameLength = view.getUint16(26, true)
  const extraLength = view.getUint16(28, true)

  const dataOffset = localHeaderOffset + 30 + fileNameLength + extraLength
  return { dataOffset }
}

function extractTextFromHtml(html: string): string {
  if (!html) return ''

  let text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
  text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')

  text = text.replace(/&nbsp;/g, ' ')
  text = text.replace(/&amp;/g, '&')
  text = text.replace(/&lt;/g, '<')
  text = text.replace(/&gt;/g, '>')
  text = text.replace(/&quot;/g, '"')

  text = text.replace(/<br\s*\/?>/gi, '\n')
  text = text.replace(/<\/p>/gi, '\n\n')
  text = text.replace(/<\/div>/gi, '\n')
  text = text.replace(/<\/h[1-6]>/gi, '\n\n')
  text = text.replace(/<\/li>/gi, '\n')

  text = text.replace(/<[^>]+>/g, '')
  text = text.replace(/\n\s*\n\s*\n/g, '\n\n')
  text = text.replace(/[ \t]+/g, ' ')
  return text.trim()
}

function findImageContext(html: string, imageName: string): string {
  if (!html) return ''

  const imgName = imageName.split('/').pop() || imageName
  const escapedName = imgName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const imgRegex = new RegExp(`<img[^>]*${escapedName}[^>]*>`, 'i')
  const match = html.match(imgRegex)

  if (match && match.index !== undefined) {
    const start = Math.max(0, match.index - 300)
    const end = Math.min(html.length, match.index + match[0].length + 300)
    const surrounding = html.substring(start, end)

    const altMatch = match[0].match(/alt=["']([^"']*)["']/i)
    const alt = altMatch ? altMatch[1] : ''

    const context = extractTextFromHtml(surrounding).substring(0, 200)
    return alt ? `[${alt}] ${context}` : context
  }

  return ''
}

function getContentType(filename: string): string {
  const ext = filename.toLowerCase().split('.').pop()
  const types: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
  }
  return types[ext || ''] || 'application/octet-stream'
}
