import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

const VAPID_PUBLIC_KEY = 'BL5pGdKfPPzMxo_QjV8Jc0pq2YC6k4Rg8f_YQ9HxGNWwVYDmRO-L8cGhZv1xmQnpvZ_1234567890abcdef';

interface CustomerPushState {
  isSupported: boolean;
  isSubscribed: boolean;
  isLoading: boolean;
  permission: NotificationPermission | null;
  preferences: {
    ticket_updates: boolean;
    contract_expiry: boolean;
    invoice_issued: boolean;
    ai_chat_response: boolean;
  };
}

export function useCustomerPushNotifications(customerUserId?: string) {
  const [state, setState] = useState<CustomerPushState>({
    isSupported: false,
    isSubscribed: false,
    isLoading: true,
    permission: null,
    preferences: {
      ticket_updates: true,
      contract_expiry: true,
      invoice_issued: true,
      ai_chat_response: true,
    },
  });

  // Check support and existing subscription
  useEffect(() => {
    const checkSupport = async () => {
      const isSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
      
      if (!isSupported || !customerUserId) {
        setState(prev => ({ ...prev, isSupported: false, isLoading: false }));
        return;
      }

      const permission = Notification.permission;
      
      try {
        // Check if already subscribed
        const registration = await navigator.serviceWorker.ready;
        const subscription = await (registration as any).pushManager.getSubscription();
        
        // Get user preferences from database
        const { data: customerData } = await supabase
          .from('customer_users')
          .select('notification_preferences, push_notifications_enabled')
          .eq('id', customerUserId)
          .maybeSingle();

        const preferences = customerData?.notification_preferences as CustomerPushState['preferences'] || {
          ticket_updates: true,
          contract_expiry: true,
          invoice_issued: true,
          ai_chat_response: true,
        };

        setState({
          isSupported: true,
          isSubscribed: !!subscription && customerData?.push_notifications_enabled === true,
          isLoading: false,
          permission,
          preferences,
        });
      } catch (error) {
        console.error('Error checking customer push subscription:', error);
        setState(prev => ({ ...prev, isSupported: true, isLoading: false, permission }));
      }
    };

    checkSupport();
  }, [customerUserId]);

  // Subscribe to push notifications
  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!state.isSupported || !customerUserId) return false;

    setState(prev => ({ ...prev, isLoading: true }));

    try {
      const permission = await Notification.requestPermission();
      setState(prev => ({ ...prev, permission }));

      if (permission !== 'granted') {
        setState(prev => ({ ...prev, isLoading: false }));
        return false;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await (registration as any).pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
      });

      const subscriptionJson = subscription.toJSON();

      // Save subscription with customer_user_id
      // Using type assertion because customer_user_id was just added
      const { error } = await supabase.from('push_subscriptions').upsert({
        customer_user_id: customerUserId,
        endpoint: subscriptionJson.endpoint!,
        p256dh: subscriptionJson.keys!.p256dh,
        auth: subscriptionJson.keys!.auth,
        device_type: getDeviceType(),
        device_name: navigator.userAgent.slice(0, 100),
        is_active: true,
        user_id: null, // Not linked to auth.users for customer portal users
      } as any, {
        onConflict: 'endpoint',
      });

      if (error) {
        console.error('Error saving customer subscription:', error);
        setState(prev => ({ ...prev, isLoading: false }));
        return false;
      }

      // Update customer_users preferences
      await supabase
        .from('customer_users')
        .update({ push_notifications_enabled: true })
        .eq('id', customerUserId);

      setState(prev => ({ ...prev, isSubscribed: true, isLoading: false }));
      return true;
    } catch (error) {
      console.error('Error subscribing customer to push:', error);
      setState(prev => ({ ...prev, isLoading: false }));
      return false;
    }
  }, [state.isSupported, customerUserId]);

  // Unsubscribe
  const unsubscribe = useCallback(async (): Promise<boolean> => {
    if (!customerUserId) return false;
    setState(prev => ({ ...prev, isLoading: true }));

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await (registration as any).pushManager.getSubscription();

      if (subscription) {
        await subscription.unsubscribe();
        
        await supabase
          .from('push_subscriptions')
          .update({ is_active: false })
          .eq('customer_user_id', customerUserId)
          .eq('endpoint', subscription.endpoint);
      }

      await supabase
        .from('customer_users')
        .update({ push_notifications_enabled: false })
        .eq('id', customerUserId);

      setState(prev => ({ ...prev, isSubscribed: false, isLoading: false }));
      return true;
    } catch (error) {
      console.error('Error unsubscribing customer from push:', error);
      setState(prev => ({ ...prev, isLoading: false }));
      return false;
    }
  }, [customerUserId]);

  // Update preferences
  const updatePreferences = useCallback(async (
    newPreferences: Partial<CustomerPushState['preferences']>
  ): Promise<boolean> => {
    if (!customerUserId) return false;

    const updatedPreferences = { ...state.preferences, ...newPreferences };

    try {
      const { error } = await supabase
        .from('customer_users')
        .update({ notification_preferences: updatedPreferences })
        .eq('id', customerUserId);

      if (error) throw error;

      setState(prev => ({ ...prev, preferences: updatedPreferences }));
      return true;
    } catch (error) {
      console.error('Error updating notification preferences:', error);
      return false;
    }
  }, [customerUserId, state.preferences]);

  return {
    ...state,
    subscribe,
    unsubscribe,
    updatePreferences,
  };
}

function getDeviceType(): string {
  const ua = navigator.userAgent;
  if (/tablet|ipad|playbook|silk/i.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'mobile';
  return 'desktop';
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
