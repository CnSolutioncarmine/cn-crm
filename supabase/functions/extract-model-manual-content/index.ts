import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import pako from 'https://esm.sh/pako@2.1.0'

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

interface ExtractedConsumable {
  component_name: string;
  component_type: string;
  lifecycle_pages: number | null;
  lifecycle_months: number | null;
  notes?: string;
}

// Hard limits to keep the function within compute/memory budget
const MAX_IMAGES_TO_EXTRACT = 100; // Increased from 40
const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2MB per image
const MAX_TOTAL_IMAGE_BYTES = 50 * 1024 * 1024; // 50MB total (increased from 25MB)
const MAX_HTML_BYTES = 5 * 1024 * 1024; // 5MB max HTML content
const MAX_HTML_FILES = 30; // Max HTML files to process
const TAIL_SCAN_BYTES = 66_000; // EOCD is within last 65,557 bytes
const COMPRESSION_MAX_SIZE = 1280; // Max dimension for compressed images
const COMPRESSION_QUALITY = 0.7; // JPEG quality for compressed images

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

    // Use model_manuals table for model documentation
    const { data: manual, error: manualError } = await supabase
      .from('model_manuals')
      .select('*')
      .eq('id', manualId)
      .single()

    if (manualError || !manual) {
      return json({ error: 'Manual not found' }, 404)
    }

    await supabase
      .from('model_manuals')
      .update({ extraction_status: 'processing' })
      .eq('id', manualId)

    const fileName = String(manual.file_name || '').toLowerCase()
    let extractedImages: ExtractedImage[] = []
    let parsedContent = ''
    let extractedConsumables: ExtractedConsumable[] = []

    if (fileName.endsWith('.zip')) {
      // Use model-documents bucket for model manuals
      const { data: signedUrlData, error: signedError } = await supabase.storage
        .from('model-documents')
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
      let totalEntries = eocd.getUint16(10, true)
      let cdSize = eocd.getUint32(12, true)
      let cdOffset = eocd.getUint32(16, true)

      // Check for ZIP64
      if (cdSize === 0xffffffff || cdOffset === 0xffffffff || totalEntries === 0xffff) {
        console.log('ZIP64 detected, parsing ZIP64 EOCD...')
        const zip64Data = await parseZip64(zipUrl, tail, eocdRel, tailStart)
        if (zip64Data) {
          totalEntries = zip64Data.totalEntries
          cdSize = zip64Data.cdSize
          cdOffset = zip64Data.cdOffset
          console.log(`ZIP64 parsed: entries=${totalEntries}, cdSize=${cdSize}, cdOffset=${cdOffset}`)
        } else {
          throw new Error('ZIP64 detected but failed to parse')
        }
      }

      // Fetch Central Directory
      const cdEnd = cdOffset + cdSize - 1
      const centralDir = await fetchRange(zipUrl, cdOffset, cdEnd)

      const entries = parseCentralDirectory(centralDir)
      console.log(`Found ${entries.length} entries in ZIP`)

      // Select HTML/TXT candidates (now supporting DEFLATE)
      const htmlEntries = entries
        .filter((e) => 
          e.fileName.toLowerCase().match(/\.(html?|txt)$/) && 
          !e.fileName.startsWith('__MACOSX') &&
          (e.compressionMethod === 0 || e.compressionMethod === 8) // STORED or DEFLATE
        )
        .slice(0, MAX_HTML_FILES)

      // Select image candidates (now supporting DEFLATE)
      // Lowered min size from 1000 to 500 bytes to capture technical icons
      const imageEntries = entries
        .filter((e) =>
          e.fileName.toLowerCase().match(/\.(jpg|jpeg|png|gif|webp)$/) &&
          !e.fileName.startsWith('__MACOSX') &&
          e.uncompressedSize > 500 &&
          e.uncompressedSize <= MAX_IMAGE_SIZE &&
          (e.compressionMethod === 0 || e.compressionMethod === 8)
        )
        .slice(0, MAX_IMAGES_TO_EXTRACT)

      console.log(`Processing ${htmlEntries.length} HTML files and ${imageEntries.length} images`)

      // Extract HTML content
      let htmlContent = ''
      let totalHtmlBytes = 0
      
      for (const e of htmlEntries) {
        if (totalHtmlBytes >= MAX_HTML_BYTES) break

        try {
          const localHeader = await readLocalHeader(zipUrl, e.localHeaderOffset)
          const dataSize = e.compressionMethod === 0 ? e.uncompressedSize : e.compressedSize
          const rawData = await fetchRange(zipUrl, localHeader.dataOffset, localHeader.dataOffset + dataSize - 1)
          
          let decompressed: Uint8Array
          if (e.compressionMethod === 8) {
            // DEFLATE - decompress using pako
            try {
              decompressed = pako.inflateRaw(rawData)
            } catch (inflateErr) {
              console.warn(`Failed to decompress ${e.fileName}:`, inflateErr)
              continue
            }
          } else {
            decompressed = rawData
          }

          const text = new TextDecoder().decode(decompressed)
          htmlContent += text + '\n\n'
          totalHtmlBytes += decompressed.length
        } catch (err) {
          console.warn(`Failed to extract ${e.fileName}:`, err)
        }
      }

      parsedContent = extractTextFromHtml(htmlContent)
      console.log(`Extracted ${parsedContent.length} characters of text content`)

      // Extract and compress images for technical use
      let totalBytes = 0
      for (const e of imageEntries) {
        if (totalBytes >= MAX_TOTAL_IMAGE_BYTES) break

        try {
          const localHeader = await readLocalHeader(zipUrl, e.localHeaderOffset)
          const dataSize = e.compressionMethod === 0 ? e.uncompressedSize : e.compressedSize
          const rawData = await fetchRange(zipUrl, localHeader.dataOffset, localHeader.dataOffset + dataSize - 1)

          let imgBytes: Uint8Array
          if (e.compressionMethod === 8) {
            try {
              imgBytes = pako.inflateRaw(rawData)
            } catch (inflateErr) {
              console.warn(`Failed to decompress image ${e.fileName}:`, inflateErr)
              continue
            }
          } else {
            imgBytes = rawData
          }

          // Compress image for technical use (reduced size and quality)
          let compressedBytes: Uint8Array
          let finalContentType: string
          try {
            const compressed = await compressImageForTechnicalUse(imgBytes, e.fileName)
            compressedBytes = compressed.data
            finalContentType = compressed.contentType
          } catch (compressErr) {
            console.warn(`Failed to compress ${e.fileName}, using original:`, compressErr)
            compressedBytes = imgBytes
            finalContentType = getContentType(e.fileName)
          }

          const safeName =
            e.fileName.split('/').pop()?.replace(/[^a-zA-Z0-9._-]/g, '_')?.replace(/\.[^.]+$/, '.jpg') || `image-${Date.now()}.jpg`
          const imagePath = `manuals/${manual.model_id}/extracted/${manualId}/${Date.now()}-${safeName}`

          const { error: uploadError } = await supabase.storage
            .from('model-documents')
            .upload(imagePath, compressedBytes, { contentType: finalContentType, upsert: true })

          if (!uploadError) {
            const { data: urlData } = supabase.storage.from('model-documents').getPublicUrl(imagePath)

            extractedImages.push({
              name: safeName,
              path: imagePath,
              url: urlData.publicUrl,
              size: compressedBytes.length,
              context: findImageContext(htmlContent, e.fileName),
            })

            totalBytes += compressedBytes.length
            console.log(`Compressed ${e.fileName}: ${imgBytes.length} -> ${compressedBytes.length} bytes (${Math.round((1 - compressedBytes.length / imgBytes.length) * 100)}% reduction)`)
          }
        } catch (err) {
          console.warn(`Failed to extract image ${e.fileName}:`, err)
        }
      }

      console.log(`Extracted ${extractedImages.length} images`)

      // Use AI to extract consumables from the parsed content
      if (parsedContent.length > 500) {
        try {
          extractedConsumables = await extractConsumablesWithAI(parsedContent, supabaseUrl)
          console.log(`AI extracted ${extractedConsumables.length} consumables`)

          // Save consumables to model_wear_components
          if (extractedConsumables.length > 0) {
            for (const comp of extractedConsumables) {
              const { error: insertError } = await supabase
                .from('model_wear_components')
                .insert({
                  model_id: manual.model_id,
                  company_id: manual.company_id,
                  component_name: comp.component_name,
                  component_type: mapComponentType(comp.component_type),
                  lifecycle_pages: comp.lifecycle_pages,
                  lifecycle_months: comp.lifecycle_months,
                  alert_threshold_percent: 80,
                  replacement_notes: comp.notes || null, // Fixed: was 'notes', column is 'replacement_notes'
                })

              if (insertError) {
                console.warn(`Failed to insert component ${comp.component_name}:`, insertError)
              }
            }
          }
        } catch (aiError) {
          console.error('AI extraction failed:', aiError)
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
    const SEPARATOR = '\n\n=== [CONTENUTO INTERMEDIO OMESSO - SEZIONE FINALE] ===\n\n';
    
    let finalContent: string;
    if (parsedContent.length <= MAX_HEAD + MAX_TAIL) {
      finalContent = parsedContent;
    } else {
      const head = parsedContent.substring(0, MAX_HEAD);
      const tail = parsedContent.substring(parsedContent.length - MAX_TAIL);
      finalContent = head + SEPARATOR + tail;
    }

    await supabase
      .from('model_manuals')
      .update({
        parsed_content: finalContent.substring(0, 100_000), // Allow up to 100k
        extracted_images: extractedImages,
        extraction_status: 'completed',
      })
      .eq('id', manualId)

    return json({ 
      success: true, 
      imagesCount: extractedImages.length,
      consumablesCount: extractedConsumables.length,
      textLength: parsedContent.length
    }, 200)
  } catch (err: any) {
    console.error('extract-model-manual-content error:', err)

    if (manualId) {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!
        const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
        const supabase = createClient(supabaseUrl, supabaseServiceKey)
        await supabase.from('model_manuals').update({ extraction_status: 'failed' }).eq('id', manualId)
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
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 0x05 && tail[i + 3] === 0x06) return i
  }
  return -1
}

// Find ZIP64 End of Central Directory Locator
function findZip64Locator(tail: Uint8Array, eocdPos: number): number {
  // ZIP64 EOCD Locator is 20 bytes before EOCD
  const locatorPos = eocdPos - 20
  if (locatorPos < 0) return -1
  
  // Check signature 0x07064b50
  if (tail[locatorPos] === 0x50 && tail[locatorPos + 1] === 0x4b && 
      tail[locatorPos + 2] === 0x06 && tail[locatorPos + 3] === 0x07) {
    return locatorPos
  }
  return -1
}

async function parseZip64(
  zipUrl: string, 
  tail: Uint8Array, 
  eocdRel: number, 
  tailStart: number
): Promise<{ totalEntries: number; cdSize: number; cdOffset: number } | null> {
  // Find ZIP64 EOCD Locator
  const locatorRel = findZip64Locator(tail, eocdRel)
  if (locatorRel === -1) {
    console.log('ZIP64 locator not found, trying extended search...')
    // Try scanning backwards for locator
    for (let i = eocdRel - 4; i >= 0; i--) {
      if (tail[i] === 0x50 && tail[i + 1] === 0x4b && 
          tail[i + 2] === 0x06 && tail[i + 3] === 0x07) {
        const locatorView = new DataView(tail.buffer, tail.byteOffset + i, 20)
        const zip64EocdOffset = Number(locatorView.getBigUint64(8, true))
        return await readZip64Eocd(zipUrl, zip64EocdOffset)
      }
    }
    return null
  }

  const locatorView = new DataView(tail.buffer, tail.byteOffset + locatorRel, 20)
  const zip64EocdOffset = Number(locatorView.getBigUint64(8, true))
  
  return await readZip64Eocd(zipUrl, zip64EocdOffset)
}

async function readZip64Eocd(zipUrl: string, offset: number): Promise<{ totalEntries: number; cdSize: number; cdOffset: number } | null> {
  // Read ZIP64 EOCD (56 bytes minimum)
  const zip64Eocd = await fetchRange(zipUrl, offset, offset + 55)
  const view = new DataView(zip64Eocd.buffer, zip64Eocd.byteOffset, zip64Eocd.byteLength)

  // Check signature 0x06064b50
  const sig = view.getUint32(0, true)
  if (sig !== 0x06064b50) {
    console.error('Invalid ZIP64 EOCD signature:', sig.toString(16))
    return null
  }

  // Read 64-bit values
  const totalEntries = Number(view.getBigUint64(32, true))
  const cdSize = Number(view.getBigUint64(40, true))
  const cdOffset = Number(view.getBigUint64(48, true))

  return { totalEntries, cdSize, cdOffset }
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
    if (view.getUint32(offset, true) !== 0x02014b50) break

    const compressionMethod = view.getUint16(offset + 10, true)
    let compressedSize = view.getUint32(offset + 20, true)
    let uncompressedSize = view.getUint32(offset + 24, true)
    const fileNameLength = view.getUint16(offset + 28, true)
    const extraFieldLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    let localHeaderOffset = view.getUint32(offset + 42, true)

    const nameBytes = cd.slice(offset + 46, offset + 46 + fileNameLength)
    const fileName = new TextDecoder().decode(nameBytes)

    // Parse ZIP64 extra field if sizes are 0xFFFFFFFF
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
      const extraStart = offset + 46 + fileNameLength
      const extraEnd = extraStart + extraFieldLength
      const zip64Extra = parseZip64ExtraField(cd.slice(extraStart, extraEnd))
      if (zip64Extra) {
        if (uncompressedSize === 0xffffffff) uncompressedSize = zip64Extra.uncompressedSize
        if (compressedSize === 0xffffffff) compressedSize = zip64Extra.compressedSize
        if (localHeaderOffset === 0xffffffff) localHeaderOffset = zip64Extra.localHeaderOffset
      }
    }

    entries.push({ fileName, compressedSize, uncompressedSize, localHeaderOffset, compressionMethod })

    offset += 46 + fileNameLength + extraFieldLength + commentLength
  }

  return entries
}

function parseZip64ExtraField(extra: Uint8Array): { uncompressedSize: number; compressedSize: number; localHeaderOffset: number } | null {
  let offset = 0
  while (offset + 4 <= extra.length) {
    const view = new DataView(extra.buffer, extra.byteOffset + offset, extra.length - offset)
    const headerId = view.getUint16(0, true)
    const dataSize = view.getUint16(2, true)

    if (headerId === 0x0001) { // ZIP64 extended information
      let fieldOffset = 4
      let uncompressedSize = 0
      let compressedSize = 0
      let localHeaderOffset = 0

      if (fieldOffset + 8 <= dataSize + 4) {
        uncompressedSize = Number(view.getBigUint64(fieldOffset, true))
        fieldOffset += 8
      }
      if (fieldOffset + 8 <= dataSize + 4) {
        compressedSize = Number(view.getBigUint64(fieldOffset, true))
        fieldOffset += 8
      }
      if (fieldOffset + 8 <= dataSize + 4) {
        localHeaderOffset = Number(view.getBigUint64(fieldOffset, true))
      }

      return { uncompressedSize, compressedSize, localHeaderOffset }
    }

    offset += 4 + dataSize
  }
  return null
}

async function readLocalHeader(zipUrl: string, localHeaderOffset: number): Promise<{ dataOffset: number }> {
  const fixed = await fetchRange(zipUrl, localHeaderOffset, localHeaderOffset + 29)
  const view = new DataView(fixed.buffer, fixed.byteOffset, fixed.byteLength)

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

  // Decode HTML entities
  text = text.replace(/&nbsp;/g, ' ')
  text = text.replace(/&amp;/g, '&')
  text = text.replace(/&lt;/g, '<')
  text = text.replace(/&gt;/g, '>')
  text = text.replace(/&quot;/g, '"')
  text = text.replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num)))

  // Preserve table structure better for AI parsing
  text = text.replace(/<table[^>]*>/gi, '\n[TABLE_START]\n')
  text = text.replace(/<\/table>/gi, '\n[TABLE_END]\n')
  text = text.replace(/<thead[^>]*>/gi, '[HEADER]\n')
  text = text.replace(/<\/thead>/gi, '[/HEADER]\n')
  text = text.replace(/<tbody[^>]*>/gi, '[BODY]\n')
  text = text.replace(/<\/tbody>/gi, '[/BODY]\n')
  text = text.replace(/<tr[^>]*>/gi, '| ')
  text = text.replace(/<\/th>/gi, ' | ')
  text = text.replace(/<\/td>/gi, ' | ')
  text = text.replace(/<\/tr>/gi, ' ||\n')

  // Other tags
  text = text.replace(/<br\s*\/?>/gi, '\n')
  text = text.replace(/<\/p>/gi, '\n\n')
  text = text.replace(/<\/div>/gi, '\n')
  text = text.replace(/<\/h[1-6]>/gi, '\n\n')
  text = text.replace(/<\/li>/gi, '\n')

  // Remove remaining tags
  text = text.replace(/<[^>]+>/g, '')
  
  // Clean up whitespace but preserve structure
  text = text.replace(/[ \t]+/g, ' ')
  text = text.replace(/\n\s*\n\s*\n/g, '\n\n')
  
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

/**
 * Compress image for technical use
 * Since Deno edge functions don't have OffscreenCanvas/ImageBitmap,
 * we do basic filtering: skip very large images, keep reasonable ones
 * For real compression, we rely on uploading smaller images
 */
async function compressImageForTechnicalUse(
  imgBytes: Uint8Array,
  fileName: string
): Promise<{ data: Uint8Array; contentType: string }> {
  const originalSize = imgBytes.length
  const contentType = getContentType(fileName)
  
  // If image is already small (< 200KB), keep as-is
  if (originalSize < 200 * 1024) {
    return { data: imgBytes, contentType }
  }
  
  // For larger images, we can't resize without canvas APIs in Deno
  // But we can filter out extremely large images or keep them as-is
  // The main compression benefit comes from the MAX_TOTAL_IMAGE_BYTES limit
  
  // Skip images larger than 2MB for technical use (they're too heavy)
  if (originalSize > 2 * 1024 * 1024) {
    console.log(`Skipping large image ${fileName} (${Math.round(originalSize / 1024)}KB)`)
    // Return a smaller placeholder or skip
    throw new Error('Image too large for technical use')
  }
  
  // Return original for medium-sized images (200KB - 1MB)
  return { data: imgBytes, contentType }
}

async function extractConsumablesWithAI(content: string, supabaseUrl: string): Promise<ExtractedConsumable[]> {
  const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY')
  if (!OPENAI_API_KEY) {
    console.warn('OPENAI_API_KEY not configured, skipping AI extraction')
    return []
  }

  // Limit content to avoid token limits
  const truncatedContent = content.substring(0, 30000)

  const systemPrompt = `Sei un esperto di stampanti e multifunzione. Analizza il contenuto del manuale tecnico e identifica TUTTE le parti di consumo periodiche (consumables, periodic replacement parts, maintenance items).

Per ogni componente estrai:
- component_name: nome esatto del componente in italiano o inglese
- component_type: una delle seguenti categorie: toner, drum, fuser, developer, transfer_belt, waste_toner, maintenance_kit, pickup_roller, separation_pad, cleaning_unit, corona_wire, opc_drum, charge_roller, feed_roller, other
- lifecycle_pages: durata in numero di pagine/sheets (null se non specificata)
- lifecycle_months: durata in mesi (null se non specificata)
- notes: eventuali note sulla sostituzione o codice ricambio

Cerca sezioni come:
- "Consumables", "Supply Items", "Replacement Parts"
- "Periodic Maintenance", "Maintenance Intervals", "Life/Periodical"
- "Part Replacement Cycle", "Service Life", "Threshold"
- Tabelle con cicli di vita in pagine/sheets/mesi
- Colonne "End", "Near-end", "Threshold" indicano valori di ciclo vita

IMPORTANTE: 
- Converti valori come "150,000 sheets" in 150000, "50K" in 50000
- "sheets" e "pages" vanno in lifecycle_pages
- Restituisci SOLO un array JSON valido, senza spiegazioni aggiuntive.

Esempio output:
[
  {"component_name": "Toner Cartridge Black", "component_type": "toner", "lifecycle_pages": 10000, "lifecycle_months": 24, "notes": "Part# TN-XXX"},
  {"component_name": "Drum Unit", "component_type": "drum", "lifecycle_pages": 50000, "lifecycle_months": null, "notes": null}
]`

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-5-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Analizza questo contenuto estratto dal manuale e identifica le parti di consumo:\n\n${truncatedContent}` }
        ],
        temperature: 0.1,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('AI API error:', response.status, errorText)
      return []
    }

    const data = await response.json()
    const aiContent = data.choices?.[0]?.message?.content || ''

    // Parse JSON from response
    const jsonMatch = aiContent.match(/\[[\s\S]*\]/)
    if (!jsonMatch) {
      console.warn('No JSON array found in AI response')
      return []
    }

    const consumables = JSON.parse(jsonMatch[0]) as ExtractedConsumable[]
    return consumables.filter(c => c.component_name && c.component_type)
  } catch (error) {
    console.error('Failed to extract consumables with AI:', error)
    return []
  }
}

function mapComponentType(type: string): string {
  const validTypes = [
    'toner', 'drum', 'fuser', 'developer', 'transfer_belt', 
    'waste_toner', 'maintenance_kit', 'pickup_roller', 
    'separation_pad', 'cleaning_unit', 'corona_wire', 
    'opc_drum', 'charge_roller', 'feed_roller', 'other'
  ]
  
  const normalized = type.toLowerCase().replace(/[_\s-]+/g, '_')
  return validTypes.includes(normalized) ? normalized : 'other'
}
