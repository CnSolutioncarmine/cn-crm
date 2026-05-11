import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Generate Twilio Video Access Token
// Use Twilio's official helper (ensures correct issuer/subject + signing)
import twilio from "npm:twilio@5.5.1";

const { AccessToken } = twilio.jwt;
const { VideoGrant } = AccessToken;

const maskSid = (value: string) => {
  if (value.length <= 10) return "***";
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
};

function generateTwilioVideoToken(params: {
  accountSid: string;
  apiKeySid: string;
  apiKeySecret: string;
  identity: string;
  roomName: string;
}): string {
  const token = new AccessToken(
    params.accountSid,
    params.apiKeySid,
    params.apiKeySecret,
    {
      ttl: 3600,
      identity: params.identity,
    }
  );

  token.addGrant(
    new VideoGrant({
      room: params.roomName,
    })
  );

  return token.toJwt();
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get Twilio credentials from environment
    const accountSid = Deno.env.get('TWILIO_ACCOUNT_SID');
    const apiKeySid = Deno.env.get('TWILIO_API_KEY_SID');
    const apiKeySecret = Deno.env.get('TWILIO_API_KEY_SECRET');

    if (!accountSid) {
      throw new Error('TWILIO_ACCOUNT_SID not configured');
    }
    if (!apiKeySid) {
      throw new Error('TWILIO_API_KEY_SID not configured');
    }
    if (!apiKeySecret) {
      throw new Error('TWILIO_API_KEY_SECRET not configured');
    }

    console.log(
      `[Twilio Token] Using accountSid=${maskSid(accountSid)} apiKeySid=${maskSid(apiKeySid)}`
    );

    // Parse request body
    const { roomName, identity } = await req.json();

    if (!roomName) {
      throw new Error('roomName is required');
    }
    if (!identity) {
      throw new Error('identity is required');
    }

    console.log(`[Twilio Token] Generating token for room: ${roomName}, identity: ${identity}`);

    // Generate the access token
    const token = generateTwilioVideoToken({
      accountSid,
      apiKeySid,
      apiKeySecret,
      identity,
      roomName,
    });

    console.log('[Twilio Token] Token generated successfully');

    return new Response(
      JSON.stringify({ 
        token,
        roomName,
        identity
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Twilio Token] Error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
