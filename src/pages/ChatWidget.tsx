import React from 'react';
import { PublicChatWidget } from '@/components/chat/PublicChatWidget';

// This page can be embedded as an iframe or used standalone for customer support
export default function ChatWidget() {
  // Get company info from URL params if needed
  const params = new URLSearchParams(window.location.search);
  const companyId = params.get('company') || undefined;
  const companyName = params.get('name') || 'Assistenza';
  const primaryColor = params.get('color') || undefined;

  return (
    <div className="min-h-screen bg-transparent">
      <PublicChatWidget 
        companyId={companyId}
        companyName={companyName}
        primaryColor={primaryColor}
      />
    </div>
  );
}
