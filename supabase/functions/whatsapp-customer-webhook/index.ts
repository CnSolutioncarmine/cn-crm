import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface WhatsAppMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: { body: string };
  image?: { id: string; mime_type: string; sha256: string };
}

interface WhatsAppWebhookPayload {
  object: string;
  entry: Array<{
    id: string;
    changes: Array<{
      value: {
        messaging_product: string;
        metadata: { phone_number_id: string };
        messages?: WhatsAppMessage[];
        statuses?: Array<{
          id: string;
          status: string;
          timestamp: string;
        }>;
      };
    }>;
  }>;
}

serve(async (req) => {
  // Handle verification (GET request from Meta)
  if (req.method === "GET") {
    const url = new URL(req.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");

    // Verify token should be configured in app_settings
    const verifyToken = Deno.env.get("WHATSAPP_VERIFY_TOKEN") || "cnsolution_whatsapp_verify";

    if (mode === "subscribe" && token === verifyToken) {
      console.log("Webhook verified");
      return new Response(challenge, { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // --- HMAC Signature Verification ---
    const appSecret = Deno.env.get("WHATSAPP_APP_SECRET");
    if (appSecret) {
      const sigHeader = req.headers.get("x-hub-signature-256") || "";
      const bodyText = await req.text();

      const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(appSecret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(bodyText));
      const expected = "sha256=" + Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");

      if (sigHeader !== expected) {
        console.error("Invalid HMAC signature");
        return new Response("Forbidden", { status: 403 });
      }

      // Parse the body we already read
      var payload: WhatsAppWebhookPayload = JSON.parse(bodyText);
    } else {
      console.warn("WHATSAPP_APP_SECRET not set — skipping HMAC verification");
      var payload: WhatsAppWebhookPayload = await req.json();
    }
    // --- End HMAC Verification ---

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log("WhatsApp webhook received:", JSON.stringify(payload, null, 2));

    // Get WhatsApp settings
    const { data: settings } = await supabase
      .from("app_settings")
      .select("key, value")
      .in("key", ["whatsapp_token", "whatsapp_phone_number_id"]);

    const settingsMap: Record<string, string> = {};
    settings?.forEach((s: { key: string; value: string | null }) => {
      settingsMap[s.key] = s.value || "";
    });

    const whatsappToken = settingsMap["whatsapp_token"];
    const whatsappPhoneNumberId = settingsMap["whatsapp_phone_number_id"];

    // Process messages
    for (const entry of payload.entry || []) {
      for (const change of entry.changes || []) {
        const value = change.value;

        // Handle status updates
        if (value.statuses) {
          for (const status of value.statuses) {
            await supabase
              .from("whatsapp_messages")
              .update({ status: status.status })
              .eq("whatsapp_message_id", status.id);
          }
        }

        // Handle incoming messages
        if (value.messages) {
          for (const message of value.messages) {
            await processIncomingMessage(
              supabase,
              message,
              whatsappToken,
              whatsappPhoneNumberId
            );
          }
        }
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error processing webhook:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function processIncomingMessage(
  supabase: ReturnType<typeof createClient>,
  message: WhatsAppMessage,
  whatsappToken: string,
  phoneNumberId: string
) {
  const phoneNumber = message.from;
  const messageText = message.text?.body || "";

  console.log(`Processing message from ${phoneNumber}: ${messageText}`);

  // Find or create conversation
  let { data: conversation } = await supabase
    .from("whatsapp_customer_conversations")
    .select("*, client:clients(*)")
    .eq("phone_number", phoneNumber)
    .single();

  if (!conversation) {
    // Try to find client by phone
    const { data: clients } = await supabase
      .from("clients")
      .select("id, company_id")
      .or(`phone.ilike.%${phoneNumber.slice(-10)}%,mobile.ilike.%${phoneNumber.slice(-10)}%`)
      .limit(1);

    const client = clients?.[0];

    // Create new conversation
    const { data: newConv, error } = await supabase
      .from("whatsapp_customer_conversations")
      .insert({
        phone_number: phoneNumber,
        client_id: client?.id || null,
        company_id: client?.company_id || null,
        last_message_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating conversation:", error);
      return;
    }
    conversation = newConv;
  } else {
    // Update last message time
    await supabase
      .from("whatsapp_customer_conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", conversation.id);
  }

  // Save incoming message
  await supabase.from("whatsapp_messages").insert({
    conversation_id: conversation.id,
    whatsapp_message_id: message.id,
    direction: "inbound",
    message_type: message.type,
    content: messageText,
    media_url: message.image?.id ? `media:${message.image.id}` : null,
  });

  // Call customer-support-ai for response
  const aiResponse = await getAIResponse(supabase, messageText, conversation);

  // Send response via WhatsApp
  if (aiResponse && whatsappToken && phoneNumberId) {
    await sendWhatsAppMessage(
      phoneNumber,
      aiResponse,
      whatsappToken,
      phoneNumberId,
      conversation.id,
      supabase
    );
  }
}

async function getAIResponse(
  supabase: ReturnType<typeof createClient>,
  userMessage: string,
  conversation: Record<string, unknown>
): Promise<string> {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;

    // Build context from conversation
    const context: Record<string, unknown> = {
      channel: "whatsapp",
      phone_number: conversation.phone_number,
    };

    if (conversation.client_id) {
      // Get client info
      const { data: client } = await supabase
        .from("clients")
        .select("company_name")
        .eq("id", conversation.client_id)
        .single();

      if (client) {
        context.company_name = client.company_name;
      }
    }

    // Call customer-support-ai function
    const response = await fetch(`${supabaseUrl}/functions/v1/customer-support-ai`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
      body: JSON.stringify({
        message: userMessage,
        conversationId: conversation.ai_conversation_id || null,
        channel: "whatsapp",
        context,
      }),
    });

    if (!response.ok) {
      console.error("AI response error:", await response.text());
      return "Mi dispiace, si è verificato un errore. Riprova più tardi o contatta l'assistenza.";
    }

    const data = await response.json();

    // Update AI conversation ID if new
    if (data.conversationId && !conversation.ai_conversation_id) {
      await supabase
        .from("whatsapp_customer_conversations")
        .update({ ai_conversation_id: data.conversationId })
        .eq("id", conversation.id);
    }

    return data.response || "Grazie per il messaggio. Un operatore ti risponderà a breve.";
  } catch (error) {
    console.error("Error getting AI response:", error);
    return "Grazie per averci contattato. Un operatore ti risponderà a breve.";
  }
}

async function sendWhatsAppMessage(
  to: string,
  message: string,
  token: string,
  phoneNumberId: string,
  conversationId: string,
  supabase: ReturnType<typeof createClient>
) {
  try {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body: message },
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("WhatsApp send error:", result);
      await supabase.from("whatsapp_messages").insert({
        conversation_id: conversationId,
        direction: "outbound",
        content: message,
        status: "failed",
        error_message: result.error?.message,
      });
      return;
    }

    // Save outbound message
    await supabase.from("whatsapp_messages").insert({
      conversation_id: conversationId,
      whatsapp_message_id: result.messages?.[0]?.id,
      direction: "outbound",
      content: message,
      status: "sent",
    });

    console.log("WhatsApp message sent:", result.messages?.[0]?.id);
  } catch (error) {
    console.error("Error sending WhatsApp message:", error);
  }
}
