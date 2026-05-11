import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

const ONBOARDING_STORAGE_KEY = 'customer_portal_onboarding_completed';

export function useCustomerOnboarding(customerId: string | undefined) {
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean | null>(null);
  const [showTour, setShowTour] = useState(false);

  useEffect(() => {
    if (!customerId) return;

    // Check localStorage first for quick loading
    const localCompleted = localStorage.getItem(`${ONBOARDING_STORAGE_KEY}_${customerId}`);
    if (localCompleted === 'true') {
      setHasCompletedOnboarding(true);
      return;
    }

    // Check database for server-side persistence
    const checkOnboarding = async () => {
      try {
        const { data, error } = await supabase
          .from('customer_users')
          .select('*')
          .eq('id', customerId)
          .single();

        if (error) {
          console.error('Error checking onboarding status:', error);
          setHasCompletedOnboarding(false);
          setShowTour(true);
          return;
        }

        // Use type assertion since column was just added
        const completed = (data as any)?.onboarding_completed ?? false;
        setHasCompletedOnboarding(completed);
        
        if (!completed) {
          setShowTour(true);
        }
      } catch (error) {
        console.error('Error checking onboarding:', error);
        setHasCompletedOnboarding(false);
        setShowTour(true);
      }
    };

    checkOnboarding();
  }, [customerId]);

  const completeOnboarding = async () => {
    if (!customerId) return;

    // Save to localStorage for immediate effect
    localStorage.setItem(`${ONBOARDING_STORAGE_KEY}_${customerId}`, 'true');
    setHasCompletedOnboarding(true);
    setShowTour(false);

    // Persist to database using raw query since column is new
    try {
      await supabase
        .from('customer_users')
        .update({ onboarding_completed: true } as any)
        .eq('id', customerId);
    } catch (error) {
      console.error('Error saving onboarding status:', error);
    }
  };

  const resetOnboarding = async () => {
    if (!customerId) return;

    // Remove from localStorage
    localStorage.removeItem(`${ONBOARDING_STORAGE_KEY}_${customerId}`);
    setHasCompletedOnboarding(false);

    // Reset in database
    try {
      await supabase
        .from('customer_users')
        .update({ onboarding_completed: false } as any)
        .eq('id', customerId);
    } catch (error) {
      console.error('Error resetting onboarding status:', error);
    }
  };

  const startTour = () => {
    setShowTour(true);
  };

  const closeTour = () => {
    setShowTour(false);
  };

  return {
    hasCompletedOnboarding,
    showTour,
    startTour,
    closeTour,
    completeOnboarding,
    resetOnboarding
  };
}
