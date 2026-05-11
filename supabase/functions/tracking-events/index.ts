import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { crypto } from "https://deno.land/std@0.168.0/crypto/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface TrackingEvent {
  platform: 'facebook' | 'tiktok';
  event_name: string;
  company_id: string;
  event_data: {
    currency?: string;
    value?: number;
    content_ids?: string[];
    content_type?: string;
    content_name?: string;
    num_items?: number;
    order_id?: string;
  };
  user_data?: {
    email?: string;
    phone?: string;
    ip?: string;
    user_agent?: string;
    fbc?: string;
    fbp?: string;
    ttclid?: string;
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: TrackingEvent = await req.json();
    const { platform, event_name, company_id, event_data, user_data } = body;

    if (!platform || !event_name || !company_id) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Get pixel settings
    const { data: settings } = await supabase
      .from('ecommerce_settings')
      .select('fb_pixel_id, fb_access_token, tiktok_pixel_id, tiktok_access_token')
      .eq('company_id', company_id)
      .single();

    if (!settings) {
      return new Response(JSON.stringify({ error: 'Settings not found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const results: Record<string, any> = {};

    if (platform === 'facebook' || platform === 'tiktok') {
      // Get tokens - DB first, then env fallback
      const fbToken = settings.fb_access_token || Deno.env.get('FACEBOOK_ACCESS_TOKEN');
      const ttToken = settings.tiktok_access_token || Deno.env.get('TIKTOK_ACCESS_TOKEN');

      if (platform === 'facebook' && settings.fb_pixel_id && fbToken) {
        results.facebook = await sendFacebookEvent(settings.fb_pixel_id, fbToken, event_name, event_data, user_data);
      }
      if (platform === 'tiktok' && settings.tiktok_pixel_id && ttToken) {
        results.tiktok = await sendTiktokEvent(settings.tiktok_pixel_id, ttToken, event_name, event_data, user_data);
      }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Tracking error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

async function hashSHA256(value: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(value.trim().toLowerCase());
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function sendFacebookEvent(pixelId: string, accessToken: string, eventName: string, eventData: any, userData: any) {
  const eventTime = Math.floor(Date.now() / 1000);
  
  // Facebook CAPI requires sufficient user_data for matching
  // Generate a hashed external_id as fallback when no email/phone available
  const fbUserData: Record<string, any> = {};
  if (userData?.email) fbUserData.em = [await hashSHA256(userData.email)];
  if (userData?.phone) fbUserData.ph = [await hashSHA256(userData.phone)];
  if (userData?.ip) fbUserData.client_ip_address = userData.ip;
  if (userData?.user_agent) fbUserData.client_user_agent = userData.user_agent;
  if (userData?.fbc) fbUserData.fbc = userData.fbc;
  if (userData?.fbp) fbUserData.fbp = userData.fbp;
  
  // Always provide external_id as fallback for matching
  const externalId = userData?.fbp || userData?.fbc || `anon_${eventTime}_${Math.random().toString(36).substring(2, 10)}`;
  fbUserData.external_id = [await hashSHA256(externalId)];

  const fbEvent: any = {
    event_name: eventName,
    event_time: eventTime,
    event_id: `evt_${eventTime}_${Math.random().toString(36).substring(2, 10)}`,
    action_source: 'website',
    event_source_url: userData?.page_url || 'https://shop.cnsolution.it',
    user_data: fbUserData,
  };

  if (eventData.value || eventData.content_ids) {
    fbEvent.custom_data = {};
    if (eventData.currency) fbEvent.custom_data.currency = eventData.currency;
    if (eventData.value) fbEvent.custom_data.value = eventData.value;
    if (eventData.content_ids) fbEvent.custom_data.content_ids = eventData.content_ids;
    if (eventData.content_type) fbEvent.custom_data.content_type = eventData.content_type;
    if (eventData.content_name) fbEvent.custom_data.content_name = eventData.content_name;
    if (eventData.num_items) fbEvent.custom_data.num_items = eventData.num_items;
    if (eventData.order_id) fbEvent.custom_data.order_id = eventData.order_id;
  }

  const response = await fetch(
    `https://graph.facebook.com/v21.0/${pixelId}/events`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: [fbEvent],
        access_token: accessToken,
      }),
    }
  );

  const result = await response.json();
  if (!response.ok) {
    console.error('Facebook CAPI error:', result);
    throw new Error(`Facebook CAPI failed [${response.status}]: ${JSON.stringify(result)}`);
  }
  return result;
}

async function sendTiktokEvent(pixelCode: string, accessToken: string, eventName: string, eventData: any, userData: any) {
  // Map event names to TikTok format
  const tiktokEventMap: Record<string, string> = {
    'PageView': 'Pageview',
    'ViewContent': 'ViewContent',
    'AddToCart': 'AddToCart',
    'InitiateCheckout': 'InitiateCheckout',
    'Purchase': 'CompletePayment',
    'Search': 'Search',
  };

  const ttEvent: any = {
    pixel_code: pixelCode,
    event: tiktokEventMap[eventName] || eventName,
    timestamp: new Date().toISOString(),
  };

  const context: any = {};
  if (userData?.ip) context.ip = userData.ip;
  if (userData?.user_agent) context.user_agent = userData.user_agent;
  if (userData?.ttclid) context.ad = { callback: userData.ttclid };
  
  const user: any = {};
  if (userData?.email) user.email = await hashSHA256(userData.email);
  if (userData?.phone) user.phone_number = await hashSHA256(userData.phone);
  context.user = user;
  ttEvent.context = context;

  if (eventData.value || eventData.content_ids) {
    ttEvent.properties = {};
    if (eventData.currency) ttEvent.properties.currency = eventData.currency;
    if (eventData.value) ttEvent.properties.value = eventData.value;
    if (eventData.content_ids) {
      ttEvent.properties.contents = eventData.content_ids.map((id: string) => ({
        content_id: id,
        content_type: eventData.content_type || 'product',
      }));
    }
    if (eventData.order_id) ttEvent.properties.order_id = eventData.order_id;
  }

  const response = await fetch('https://business-api.tiktok.com/open_api/v1.3/event/track/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Access-Token': accessToken,
    },
    body: JSON.stringify({
      event_source: 'web',
      event_source_id: pixelCode,
      data: [ttEvent],
    }),
  });

  const result = await response.json();
  if (!response.ok) {
    console.error('TikTok Events API error:', result);
    throw new Error(`TikTok Events API failed [${response.status}]: ${JSON.stringify(result)}`);
  }
  return result;
}
