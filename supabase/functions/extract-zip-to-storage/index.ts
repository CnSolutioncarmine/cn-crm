import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import pako from 'https://esm.sh/pako@2.1.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { manualId, manualType } = await req.json()
    if (!manualId) {
      return new Response(JSON.stringify({ error: 'manualId required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Determine table and bucket
    let tableName = 'machine_manuals'
    let storageBucket = 'machine-manuals'
    let filePathDb = ''

    if (manualType === 'model') {
      tableName = 'model_manuals'
      storageBucket = 'model-documents'
    }

    const { data: manual, error: manualError } = await supabase
      .from(tableName)
      .select('id, file_path, file_name')
      .eq('id', manualId)
      .single()

    if (manualError || !manual) {
      const altTable = tableName === 'machine_manuals' ? 'model_manuals' : 'machine_manuals'
      const altBucket = tableName === 'machine_manuals' ? 'model-documents' : 'machine-manuals'
      const { data: altManual, error: altError } = await supabase
        .from(altTable)
        .select('id, file_path, file_name')
        .eq('id', manualId)
        .single()
      
      if (altError || !altManual) {
        return new Response(JSON.stringify({ error: 'Manual not found' }), {
          status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      tableName = altTable
      storageBucket = altBucket
      filePathDb = altManual.file_path
    } else {
      filePathDb = manual.file_path
    }

    // Update status
    await supabase.from(tableName).update({ extraction_status: 'extracting' }).eq('id', manualId)

    // Download entire ZIP
    const { data: signedUrlData, error: signedError } = await supabase.storage
      .from(storageBucket)
      .createSignedUrl(filePathDb, 3600)

    if (signedError || !signedUrlData?.signedUrl) {
      throw new Error('Failed to create signed URL: ' + signedError?.message)
    }

    console.log(`Downloading ZIP from ${storageBucket}/${filePathDb}...`)
    const zipRes = await fetch(signedUrlData.signedUrl)
    if (!zipRes.ok) throw new Error(`Failed to download ZIP: ${zipRes.status}`)
    const zipBuffer = new Uint8Array(await zipRes.arrayBuffer())
    console.log(`ZIP downloaded: ${(zipBuffer.length / 1024 / 1024).toFixed(2)}MB`)

    // Parse ZIP
    const entries = parseZip(zipBuffer)
    console.log(`Found ${entries.length} files in ZIP`)

    const extractBucket = storageBucket
    const extractBasePath = `extracted/${manualId}`

    let extractedCount = 0
    let errorCount = 0

    // Collect search index entries for HTML files
    const searchIndex: { path: string; title: string; text: string }[] = []

    for (const entry of entries) {
      try {
        let fileBytes: Uint8Array
        if (entry.compressionMethod === 0) {
          fileBytes = zipBuffer.slice(entry.dataOffset, entry.dataOffset + entry.uncompressedSize)
        } else if (entry.compressionMethod === 8) {
          const compressed = zipBuffer.slice(entry.dataOffset, entry.dataOffset + entry.compressedSize)
          fileBytes = pako.inflateRaw(compressed)
        } else {
          console.warn(`Skipping ${entry.fileName}: unsupported compression ${entry.compressionMethod}`)
          continue
        }

        const targetPath = `${extractBasePath}/${entry.fileName}`
        const contentType = getContentType(entry.fileName)

        // Build search index for HTML files
        const ext = entry.fileName.toLowerCase().split('.').pop() || ''
        if (ext === 'html' || ext === 'htm') {
          try {
            const htmlText = new TextDecoder().decode(fileBytes)
            const title = extractTitle(htmlText)
            const plainText = stripHtmlTags(htmlText)
            // Limit to ~50KB per page
            const truncatedText = plainText.length > 50000 ? plainText.substring(0, 50000) : plainText
            if (truncatedText.trim().length > 0) {
              searchIndex.push({ path: entry.fileName, title, text: truncatedText })
            }
          } catch (e) {
            console.warn(`Failed to index ${entry.fileName}:`, e)
          }
        }

        // Upload to storage
        const { error: uploadError } = await supabase.storage
          .from(extractBucket)
          .upload(targetPath, fileBytes, {
            contentType,
            upsert: true,
            cacheControl: '86400',
          })

        if (uploadError) {
          console.error(`Upload error for ${entry.fileName}:`, uploadError.message)
          errorCount++
        } else {
          extractedCount++
        }
      } catch (err) {
        console.error(`Error processing ${entry.fileName}:`, err)
        errorCount++
      }
    }

    // Upload search index
    if (searchIndex.length > 0) {
      const indexJson = JSON.stringify(searchIndex)
      const indexBytes = new TextEncoder().encode(indexJson)
      const indexPath = `${extractBasePath}/_search_index.json`
      const { error: indexError } = await supabase.storage
        .from(extractBucket)
        .upload(indexPath, indexBytes, {
          contentType: 'application/json',
          upsert: true,
          cacheControl: '86400',
        })
      if (indexError) {
        console.error('Failed to upload search index:', indexError.message)
      } else {
        console.log(`Search index uploaded with ${searchIndex.length} pages`)
      }
    }

    console.log(`Extraction complete: ${extractedCount} files uploaded, ${errorCount} errors`)

    // Update database record
    await supabase.from(tableName).update({
      extracted_base_path: extractBasePath,
      is_extracted: true,
      extraction_status: 'completed',
    }).eq('id', manualId)

    return new Response(JSON.stringify({
      success: true,
      extractedCount,
      errorCount,
      basePath: extractBasePath,
      searchIndexPages: searchIndex.length,
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    console.error('extract-zip-to-storage error:', err)
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

// ---- Helper Functions ----

interface ZipEntry {
  fileName: string
  compressedSize: number
  uncompressedSize: number
  compressionMethod: number
  dataOffset: number
}

function parseZip(buffer: Uint8Array): ZipEntry[] {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  
  let eocdOffset = -1
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 66000); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i
      break
    }
  }
  if (eocdOffset === -1) throw new Error('EOCD not found')

  const cdSize = view.getUint32(eocdOffset + 12, true)
  const cdOffset = view.getUint32(eocdOffset + 16, true)

  const entries: ZipEntry[] = []
  let offset = cdOffset
  while (offset + 46 <= cdOffset + cdSize) {
    if (view.getUint32(offset, true) !== 0x02014b50) break
    const compressionMethod = view.getUint16(offset + 10, true)
    const compressedSize = view.getUint32(offset + 20, true)
    const uncompressedSize = view.getUint32(offset + 24, true)
    const fileNameLength = view.getUint16(offset + 28, true)
    const extraFieldLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    const localHeaderOffset = view.getUint32(offset + 42, true)

    const nameBytes = buffer.slice(offset + 46, offset + 46 + fileNameLength)
    const fileName = new TextDecoder().decode(nameBytes)

    if (!fileName.startsWith('__MACOSX') && !fileName.endsWith('/')) {
      const lhFnLen = view.getUint16(localHeaderOffset + 26, true)
      const lhExLen = view.getUint16(localHeaderOffset + 28, true)
      const dataOffset = localHeaderOffset + 30 + lhFnLen + lhExLen

      entries.push({ fileName, compressedSize, uncompressedSize, compressionMethod, dataOffset })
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

function stripHtmlTags(html: string): string {
  // Remove script and style contents entirely
  let text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
  text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
  // Remove all HTML tags
  text = text.replace(/<[^>]+>/g, ' ')
  // Decode common HTML entities
  text = text.replace(/&nbsp;/g, ' ')
  text = text.replace(/&amp;/g, '&')
  text = text.replace(/&lt;/g, '<')
  text = text.replace(/&gt;/g, '>')
  text = text.replace(/&quot;/g, '"')
  text = text.replace(/&#39;/g, "'")
  // Collapse whitespace
  text = text.replace(/\s+/g, ' ').trim()
  return text
}

function extractTitle(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (titleMatch && titleMatch[1].trim()) {
    return titleMatch[1].trim()
  }
  // Fallback: first h1
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
  if (h1Match) {
    return h1Match[1].replace(/<[^>]+>/g, '').trim()
  }
  return ''
}
