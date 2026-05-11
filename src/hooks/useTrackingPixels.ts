import { useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

const STOREFRONT_COMPANY_ID = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';

interface PixelConfig {
  fbPixelId: string | null;
  tiktokPixelId: string | null;
}

let pixelConfig: PixelConfig | null = null;
let configLoaded = false;

// SHA-256 hash for PII data
async function sha256(value: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(value.trim().toLowerCase());
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Load pixel config once
async function loadPixelConfig(): Promise<PixelConfig> {
  if (configLoaded && pixelConfig) return pixelConfig;

  const { data } = await supabase
    .from('ecommerce_settings')
    .select('fb_pixel_id, tiktok_pixel_id')
    .eq('company_id', STOREFRONT_COMPANY_ID)
    .single();

  pixelConfig = {
    fbPixelId: data?.fb_pixel_id || null,
    tiktokPixelId: data?.tiktok_pixel_id || null,
  };
  configLoaded = true;
  return pixelConfig;
}

// Inject Facebook Pixel script
function injectFbPixel(pixelId: string) {
  if (document.getElementById('fb-pixel-script')) return;
  const script = document.createElement('script');
  script.id = 'fb-pixel-script';
  script.innerHTML = `
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
    document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init','${pixelId}');
    fbq('track','PageView');
  `;
  document.head.appendChild(script);
  const ns = document.createElement('noscript');
  ns.innerHTML = `<img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1"/>`;
  document.body.appendChild(ns);
}

// Inject TikTok Pixel script
function injectTiktokPixel(pixelId: string) {
  if (document.getElementById('tt-pixel-script')) return;
  const script = document.createElement('script');
  script.id = 'tt-pixel-script';
  script.innerHTML = `
    !function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=
    ["page","track","identify","instances","debug","on","off","once","ready","alias",
    "group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],
    ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};
    for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);
    ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)
    ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",
    o=n&&n.partner;ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=r;ttq._t=ttq._t||{};
    ttq._t[e+"-"+o]=+new Date;var a=d.createElement("script");a.type="text/javascript";
    a.async=!0;a.src=r+"?sdkid="+e+"&lib="+t;var s=d.getElementsByTagName("script")[0];
    s.parentNode.insertBefore(a,s)};
    ttq.load('${pixelId}');
    ttq.page();
    }(window,document,'ttq');
  `;
  document.head.appendChild(script);
}

// Initialize pixels on page load
export function usePixelInit() {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    loadPixelConfig().then(config => {
      if (config.fbPixelId) injectFbPixel(config.fbPixelId);
      if (config.tiktokPixelId) injectTiktokPixel(config.tiktokPixelId);
    });
  }, []);
}

// Identify user for TikTok (hashed PII)
export function useTiktokIdentify() {
  const identify = useCallback(async (userData: {
    email?: string;
    phone?: string;
    externalId?: string;
  }) => {
    const config = await loadPixelConfig();
    if (!config.tiktokPixelId || typeof window === 'undefined' || !(window as any).ttq) return;

    const identifyData: any = {};
    if (userData.email) {
      identifyData.email = await sha256(userData.email);
    }
    if (userData.phone) {
      identifyData.phone_number = await sha256(userData.phone);
    }
    if (userData.externalId) {
      identifyData.external_id = await sha256(userData.externalId);
    }

    if (Object.keys(identifyData).length > 0) {
      (window as any).ttq.identify(identifyData);
    }
  }, []);

  return { identify };
}

// Product content for TikTok events
export interface TrackingProductContent {
  content_id: string;
  content_type?: 'product' | 'product_group';
  content_name?: string;
  content_category?: string;
  price?: number;
  num_items?: number;
  brand?: string;
}

export interface TrackEventData {
  currency?: string;
  value?: number;
  contentIds?: string[];
  contentType?: string;
  contentName?: string;
  numItems?: number;
  orderId?: string;
  // Enhanced TikTok fields
  contents?: TrackingProductContent[];
  searchString?: string;
  description?: string;
  status?: string;
}

// Track events (client-side + server-side)
export function useTrackEvent() {
  const trackEvent = useCallback(async (
    eventName: string,
    eventData: TrackEventData = {}
  ) => {
    const config = await loadPixelConfig();

    // Client-side Facebook
    if (config.fbPixelId && typeof window !== 'undefined' && (window as any).fbq) {
      const fbData: any = {};
      if (eventData.currency) fbData.currency = eventData.currency;
      if (eventData.value) fbData.value = eventData.value;
      if (eventData.contentIds) fbData.content_ids = eventData.contentIds;
      if (eventData.contentType) fbData.content_type = eventData.contentType;
      if (eventData.contentName) fbData.content_name = eventData.contentName;
      if (eventData.numItems) fbData.num_items = eventData.numItems;
      (window as any).fbq('track', eventName, fbData);
    }

    // Client-side TikTok with full event data
    if (config.tiktokPixelId && typeof window !== 'undefined' && (window as any).ttq) {
      const ttData: any = {};
      if (eventData.currency) ttData.currency = eventData.currency;
      if (eventData.value) ttData.value = eventData.value;
      if (eventData.searchString) ttData.search_string = eventData.searchString;
      if (eventData.description) ttData.description = eventData.description;
      if (eventData.status) ttData.status = eventData.status;

      // Use detailed contents if provided, otherwise build from contentIds
      if (eventData.contents && eventData.contents.length > 0) {
        ttData.contents = eventData.contents.map(c => ({
          content_id: c.content_id,
          content_type: c.content_type || 'product',
          content_name: c.content_name,
          content_category: c.content_category,
          price: c.price,
          num_items: c.num_items,
          brand: c.brand,
        }));
      } else if (eventData.contentIds) {
        ttData.contents = eventData.contentIds.map(id => ({
          content_id: id,
          content_type: eventData.contentType || 'product',
          content_name: eventData.contentName,
          num_items: eventData.numItems,
        }));
      }

      // Map event names for TikTok compatibility
      const ttEventMap: Record<string, string> = {
        'Purchase': 'CompletePayment',
      };
      const ttEventName = ttEventMap[eventName] || eventName;

      (window as any).ttq.track(ttEventName, ttData);
    }

    // Server-side events (fire and forget)
    const sendServerEvent = async (platform: 'facebook' | 'tiktok') => {
      try {
        await supabase.functions.invoke('tracking-events', {
          body: {
            platform,
            event_name: eventName,
            company_id: STOREFRONT_COMPANY_ID,
            event_data: {
              currency: eventData.currency || 'EUR',
              value: eventData.value,
              content_ids: eventData.contentIds,
              content_type: eventData.contentType || 'product',
              content_name: eventData.contentName,
              num_items: eventData.numItems,
              order_id: eventData.orderId,
              contents: eventData.contents,
              search_string: eventData.searchString,
            },
            user_data: {
              user_agent: navigator.userAgent,
              fbc: getCookie('_fbc'),
              fbp: getCookie('_fbp'),
              page_url: window.location.href,
              ttclid: new URLSearchParams(window.location.search).get('ttclid') || undefined,
            },
          },
        });
      } catch (e) {
        console.warn(`Server-side ${platform} event failed:`, e);
      }
    };

    if (config.fbPixelId) sendServerEvent('facebook');
    if (config.tiktokPixelId) sendServerEvent('tiktok');
  }, []);

  return { trackEvent };
}

function getCookie(name: string): string | undefined {
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? match[2] : undefined;
}
