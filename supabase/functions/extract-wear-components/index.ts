import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface WearComponent {
  component_name: string;
  component_type: string;
  lifecycle_pages: number | null;
  lifecycle_jobs: number | null;
  lifecycle_months: number | null;
  replacement_notes: string | null;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { modelId, companyId } = await req.json();

    if (!modelId || !companyId) {
      return new Response(
        JSON.stringify({ success: false, error: 'modelId e companyId sono richiesti' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch manuals with parsed content
    const { data: manuals, error: manualsError } = await supabase
      .from('model_manuals')
      .select('id, file_name, parsed_content')
      .eq('model_id', modelId)
      .not('parsed_content', 'is', null);

    if (manualsError) {
      console.error('Error fetching manuals:', manualsError);
      return new Response(
        JSON.stringify({ success: false, error: 'Errore nel recupero dei manuali' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!manuals || manuals.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          count: 0, 
          components: [],
          message: 'Nessun manuale con contenuto estratto trovato. Estrai prima il contenuto dei manuali.'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Combine all parsed content
    const combinedContent = manuals
      .map(m => `=== ${m.file_name} ===\n${m.parsed_content}`)
      .join('\n\n');

    // Limit content to avoid token limits (approximately 100k characters)
    const truncatedContent = combinedContent.slice(0, 100000);

    // Call OpenAI API
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    if (!OPENAI_API_KEY) {
      return new Response(
        JSON.stringify({ success: false, error: 'OPENAI_API_KEY non configurata' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const systemPrompt = `Sei un esperto tecnico di stampanti e multifunzione. Analizza il contenuto del manuale tecnico e identifica TUTTI i componenti soggetti a usura periodica (consumables, periodic replacement parts).

Per ogni componente, estrai:
- component_name: nome del componente in italiano (es. "Tamburo Nero", "Fusore", "Kit Manutenzione 200K")
- component_type: uno tra questi valori esatti: drum, fuser, transfer_belt, maintenance_kit, developer, cleaning_unit, toner, waste_toner, pickup_roller, separation_pad, other
- lifecycle_pages: durata in PAGINE/SHEETS stampate (numero intero, null se non indicato)
- lifecycle_jobs: durata in LAVORI/JOBS di stampa (numero intero, null se non indicato)
- lifecycle_months: durata in mesi (numero intero, null se non indicato)  
- replacement_notes: note sulla sostituzione (opzionale, breve)

IMPORTANTE:
- Cerca tabelle con "LIFE", "CYCLE", "REPLACEMENT", "MAINTENANCE", "PERIODIC", "CONSUMABLES", "Life/Periodical"
- Converti valori come "200K" in 200000, "100K pages" in 100000, "50K jobs" in 50000
- Valori come "150,000 sheets" o "50000 sheets" vanno convertiti (150000) e mappati a lifecycle_pages
- Se il ciclo vita è espresso in "jobs" o "lavori", usa lifecycle_jobs
- Se il ciclo vita è espresso in "pages", "pagine", "impressions" o "SHEETS", usa lifecycle_pages
- Non includere toner e cartucce di stampa standard (solo parti di manutenzione)
- Restituisci SOLO un array JSON valido, senza markdown, commenti o testo aggiuntivo
- Se non trovi componenti, restituisci un array vuoto: []`;

    const userPrompt = `Analizza questo contenuto di manuale tecnico ed estrai i componenti soggetti a usura:

${truncatedContent}`;

    console.log('Calling OpenAI for wear components extraction...');
    
    const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-5-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
      })
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('AI Gateway error:', errorText);
      return new Response(
        JSON.stringify({ success: false, error: 'Errore nella chiamata AI' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const aiData = await aiResponse.json();
    const aiContent = aiData.choices?.[0]?.message?.content || '';
    
    console.log('AI Response:', aiContent.slice(0, 500));

    // Parse AI response
    let extractedComponents: WearComponent[] = [];
    try {
      // Clean the response - remove markdown code blocks if present
      let cleanedContent = aiContent.trim();
      if (cleanedContent.startsWith('```json')) {
        cleanedContent = cleanedContent.slice(7);
      } else if (cleanedContent.startsWith('```')) {
        cleanedContent = cleanedContent.slice(3);
      }
      if (cleanedContent.endsWith('```')) {
        cleanedContent = cleanedContent.slice(0, -3);
      }
      cleanedContent = cleanedContent.trim();

      extractedComponents = JSON.parse(cleanedContent);
      
      if (!Array.isArray(extractedComponents)) {
        extractedComponents = [];
      }
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError);
      console.log('Raw content:', aiContent);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Errore nel parsing della risposta AI',
          rawResponse: aiContent.slice(0, 500)
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (extractedComponents.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          count: 0, 
          components: [],
          message: 'Nessun componente usura trovato nei manuali'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate and normalize component types
    const validTypes = ['drum', 'fuser', 'transfer_belt', 'maintenance_kit', 'developer', 'cleaning_unit', 'toner', 'waste_toner', 'pickup_roller', 'separation_pad', 'other'];
    
    const normalizedComponents = extractedComponents.map(c => ({
      ...c,
      component_type: validTypes.includes(c.component_type) ? c.component_type : 'other'
    }));

    // Check for existing components - fetch with lifecycle data to decide update vs skip
    const { data: existingComponents } = await supabase
      .from('model_wear_components')
      .select('id, component_name, lifecycle_pages, lifecycle_jobs, lifecycle_months')
      .eq('model_id', modelId);

    // Build a map for quick lookup
    const existingMap = new Map(
      (existingComponents || []).map(c => [c.component_name.toLowerCase().trim(), c])
    );

    // Categorize components: new inserts vs updates (when existing has no lifecycle but new does)
    const toInsert: typeof normalizedComponents = [];
    const toUpdate: Array<{ id: string; lifecycle_pages: number | null; lifecycle_jobs: number | null; lifecycle_months: number | null; replacement_notes: string | null }> = [];

    for (const component of normalizedComponents) {
      const key = component.component_name.toLowerCase().trim();
      const existing = existingMap.get(key);

      if (!existing) {
        // New component - insert
        toInsert.push(component);
      } else {
        // Existing component - check if we should update lifecycle data
        const existingHasNoLifecycle = !existing.lifecycle_pages && !existing.lifecycle_jobs && !existing.lifecycle_months;
        const newHasLifecycle = component.lifecycle_pages || component.lifecycle_jobs || component.lifecycle_months;
        
        if (existingHasNoLifecycle && newHasLifecycle) {
          // Update existing with new lifecycle data
          toUpdate.push({
            id: existing.id,
            lifecycle_pages: component.lifecycle_pages,
            lifecycle_jobs: component.lifecycle_jobs,
            lifecycle_months: component.lifecycle_months,
            replacement_notes: component.replacement_notes
          });
        }
        // else: already has lifecycle data, skip
      }
    }

    console.log(`To insert: ${toInsert.length}, To update: ${toUpdate.length}`);

    // Perform inserts
    if (toInsert.length > 0) {
      const componentsToInsert = toInsert.map(c => ({
        model_id: modelId,
        company_id: companyId,
        component_name: c.component_name,
        component_type: c.component_type,
        lifecycle_pages: c.lifecycle_pages,
        lifecycle_jobs: c.lifecycle_jobs,
        lifecycle_months: c.lifecycle_months,
        alert_threshold_percent: 80,
        replacement_notes: c.replacement_notes,
        linked_part_id: null
      }));

      const { error: insertError } = await supabase
        .from('model_wear_components')
        .insert(componentsToInsert);

      if (insertError) {
        console.error('Error inserting components:', insertError);
        return new Response(
          JSON.stringify({ success: false, error: 'Errore nel salvataggio dei componenti' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Perform updates
    for (const upd of toUpdate) {
      const { error: updateError } = await supabase
        .from('model_wear_components')
        .update({
          lifecycle_pages: upd.lifecycle_pages,
          lifecycle_jobs: upd.lifecycle_jobs,
          lifecycle_months: upd.lifecycle_months,
          replacement_notes: upd.replacement_notes
        })
        .eq('id', upd.id);

      if (updateError) {
        console.error('Error updating component:', updateError);
      }
    }

    const totalChanges = toInsert.length + toUpdate.length;

    if (totalChanges === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          count: 0, 
          components: [],
          message: 'Tutti i componenti estratti esistono già con dati lifecycle completi'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Successfully processed: ${toInsert.length} inserted, ${toUpdate.length} updated`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        count: totalChanges,
        inserted: toInsert.length,
        updated: toUpdate.length,
        components: toInsert
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (err) {
    console.error('Unexpected error:', err);
    const errorMessage = err instanceof Error ? err.message : 'Errore interno';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
