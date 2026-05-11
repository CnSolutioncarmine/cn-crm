import React, { useMemo } from 'react';
import { Phone, ExternalLink, Package, ShoppingCart, Tag, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ProductRecommendation, ProductRecommendationCard } from './ProductRecommendationCard';

interface EnrichedMessageV2Props {
  content: string;
  onAction?: (action: string, params?: Record<string, any>) => void;
  onAddToCart?: (product: ProductRecommendation) => void;
  className?: string;
}

// Parse product recommendations from AI message content
function parseProductRecommendations(content: string): { 
  cleanedContent: string; 
  products: ProductRecommendation[] 
} {
  const products: ProductRecommendation[] = [];
  
  // Pattern to match product blocks: [PRODUCT:{"id":"...","name":"...","price":...}]
  const productPattern = /\[PRODUCT:(.*?)\]/g;
  let match;
  let cleanedContent = content;
  
  while ((match = productPattern.exec(content)) !== null) {
    try {
      const productJson = match[1];
      const product = JSON.parse(productJson);
      
      // Validate required fields
      if (product.name && (product.price || product.personalizedPrice)) {
        products.push({
          id: product.id || `product-${products.length}`,
          name: product.name,
          sku: product.sku || '',
          category: product.category,
          basePrice: product.basePrice,
          personalizedPrice: product.personalizedPrice || product.price,
          quantity: product.quantity,
          imageUrl: product.imageUrl || product.image_url,
          reason: product.reason,
          inStock: product.inStock !== undefined ? product.inStock : true,
        });
      }
      
      // Remove the product tag from content
      cleanedContent = cleanedContent.replace(match[0], '');
    } catch (e) {
      console.error('Failed to parse product:', e);
    }
  }
  
  return { cleanedContent: cleanedContent.trim(), products };
}

export function EnrichedMessageV2({ 
  content, 
  onAction, 
  onAddToCart,
  className 
}: EnrichedMessageV2Props) {
  const { cleanedContent, products } = useMemo(() => 
    parseProductRecommendations(content), 
    [content]
  );
  
  const elements = parseContent(cleanedContent, onAction);

  return (
    <div className={cn("space-y-3", className)}>
      {/* Main text content */}
      <div className="prose prose-sm max-w-none dark:prose-invert">
        {elements}
      </div>
      
      {/* Product recommendations */}
      {products.length > 0 && (
        <div className="pt-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground mb-2">
            <Sparkles className="h-3.5 w-3.5 text-primary animate-pulse" />
            <span>Prodotti consigliati per te</span>
          </div>
          <div className="space-y-2">
            {products.map((product) => (
              <ProductRecommendationCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
                chatStyle
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function parseContent(
  content: string, 
  onAction?: (action: string, params?: Record<string, any>) => void
): React.ReactNode[] {
  const elements: React.ReactNode[] = [];
  let keyIndex = 0;

  // Split content into lines for processing
  const lines = content.split('\n');

  for (const line of lines) {
    keyIndex++;

    // Empty line
    if (!line.trim()) {
      elements.push(<br key={`br-${keyIndex}`} />);
      continue;
    }

    // Headers
    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={`h4-${keyIndex}`} className="text-sm font-semibold mt-3 mb-1.5 flex items-center gap-1.5">
          {line.slice(4)}
        </h4>
      );
      continue;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={`h3-${keyIndex}`} className="text-base font-semibold mt-3 mb-1.5">
          {line.slice(3)}
        </h3>
      );
      continue;
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={`h2-${keyIndex}`} className="text-lg font-bold mt-3 mb-1.5">
          {line.slice(2)}
        </h2>
      );
      continue;
    }

    // Horizontal rule
    if (line.trim() === '---') {
      elements.push(<hr key={`hr-${keyIndex}`} className="my-3 border-border" />);
      continue;
    }

    // Callout/Alert boxes
    if (line.startsWith('> ⚠️') || line.startsWith('> ❗')) {
      const text = line.slice(4).trim();
      elements.push(
        <div 
          key={`alert-${keyIndex}`} 
          className="flex items-start gap-2 p-3 rounded-lg bg-warning/10 border border-warning/30 text-warning-foreground text-sm my-2"
        >
          <span className="text-warning">⚠️</span>
          <span>{processInlineContent(text, onAction, keyIndex)}</span>
        </div>
      );
      continue;
    }

    if (line.startsWith('> ✅') || line.startsWith('> 💡')) {
      const text = line.slice(4).trim();
      elements.push(
        <div 
          key={`tip-${keyIndex}`} 
          className="flex items-start gap-2 p-3 rounded-lg bg-primary/10 border border-primary/30 text-sm my-2"
        >
          <span>{line.startsWith('> ✅') ? '✅' : '💡'}</span>
          <span>{processInlineContent(text, onAction, keyIndex)}</span>
        </div>
      );
      continue;
    }

    // Process inline content
    const processedLine = processInlineContent(line, onAction, keyIndex);

    // Lists
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const listContent = processInlineContent(line.slice(2), onAction, keyIndex);
      elements.push(
        <li key={`li-${keyIndex}`} className="ml-4 list-disc marker:text-primary">
          {listContent}
        </li>
      );
      continue;
    }
    if (/^\d+\.\s/.test(line)) {
      const listContent = processInlineContent(line.replace(/^\d+\.\s/, ''), onAction, keyIndex);
      elements.push(
        <li key={`li-${keyIndex}`} className="ml-4 list-decimal marker:text-primary marker:font-semibold">
          {listContent}
        </li>
      );
      continue;
    }

    // Regular paragraph
    elements.push(<p key={`p-${keyIndex}`} className="mb-1.5 leading-relaxed">{processedLine}</p>);
  }

  return elements;
}

function processInlineContent(
  text: string, 
  onAction?: (action: string, params?: Record<string, any>) => void,
  keyBase: number = 0
): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let remaining = text;
  let partIndex = 0;

  // Action buttons: [Label](action:name)
  const actionPattern = /\[([^\]]+)\]\(action:([^)]+)\)/g;
  // Phone numbers: +39...
  const phonePattern = /(\+39[\d\s]{9,14})/g;
  // Error codes: E-123, ABC-1234, etc.
  const errorCodePattern = /\b([A-Z]{1,3}[-]?\d{3,4})\b/g;
  // Bold: **text**
  const boldPattern = /\*\*([^*]+)\*\*/g;
  // Links: [text](url)
  const linkPattern = /\[([^\]]+)\]\((?!action:)(https?:\/\/[^)]+)\)/g;
  // Prices: €XX.XX or €XX,XX
  const pricePattern = /€(\d+[.,]\d{2})/g;

  // Process all patterns
  let lastIndex = 0;
  const allMatches: Array<{ index: number; length: number; element: React.ReactNode }> = [];

  // Find action buttons
  let match: RegExpExecArray | null;
  while ((match = actionPattern.exec(text)) !== null) {
    allMatches.push({
      index: match.index,
      length: match[0].length,
      element: (
        <Button
          key={`action-${keyBase}-${partIndex++}`}
          variant="link"
          size="sm"
          className="h-auto p-0 text-primary inline-flex items-center gap-1 font-medium"
          onClick={() => onAction?.(match![2])}
        >
          {match[1]}
        </Button>
      ),
    });
  }

  // Find phone numbers
  while ((match = phonePattern.exec(text)) !== null) {
    const phone = match[1].replace(/\s/g, '');
    allMatches.push({
      index: match.index,
      length: match[0].length,
      element: (
        <a
          key={`phone-${keyBase}-${partIndex++}`}
          href={`tel:${phone}`}
          className="text-primary underline inline-flex items-center gap-1 hover:text-primary/80"
        >
          <Phone className="h-3 w-3" />
          {match[1]}
        </a>
      ),
    });
  }

  // Find prices
  while ((match = pricePattern.exec(text)) !== null) {
    if (allMatches.some(m => match!.index >= m.index && match!.index < m.index + m.length)) {
      continue;
    }
    allMatches.push({
      index: match.index,
      length: match[0].length,
      element: (
        <span
          key={`price-${keyBase}-${partIndex++}`}
          className="font-semibold text-primary"
        >
          €{match[1]}
        </span>
      ),
    });
  }

  // Find error codes
  while ((match = errorCodePattern.exec(text)) !== null) {
    if (allMatches.some(m => match!.index >= m.index && match!.index < m.index + m.length)) {
      continue;
    }
    allMatches.push({
      index: match.index,
      length: match[0].length,
      element: (
        <code
          key={`error-${keyBase}-${partIndex++}`}
          className="bg-warning/20 text-warning-foreground px-1.5 py-0.5 rounded text-xs font-mono font-medium"
        >
          {match[1]}
        </code>
      ),
    });
  }

  // Find links
  while ((match = linkPattern.exec(text)) !== null) {
    allMatches.push({
      index: match.index,
      length: match[0].length,
      element: (
        <a
          key={`link-${keyBase}-${partIndex++}`}
          href={match[2] as string}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline inline-flex items-center gap-1 hover:text-primary/80"
        >
          {match[1]}
          <ExternalLink className="h-3 w-3" />
        </a>
      ),
    });
  }

  // Sort matches by index
  allMatches.sort((a, b) => a.index - b.index);

  // Build output
  for (const m of allMatches) {
    // Add text before match
    if (m.index > lastIndex) {
      const textBefore = text.slice(lastIndex, m.index);
      parts.push(processBold(textBefore, keyBase, partIndex++));
    }
    parts.push(m.element);
    lastIndex = m.index + m.length;
  }

  // Add remaining text
  if (lastIndex < text.length) {
    const textAfter = text.slice(lastIndex);
    parts.push(processBold(textAfter, keyBase, partIndex++));
  }

  return parts.length === 1 ? parts[0] : <>{parts}</>;
}

function processBold(text: string, keyBase: number, partIndex: number): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let remaining = text;
  let idx = 0;

  while (remaining.length > 0) {
    const boldStart = remaining.indexOf('**');
    if (boldStart === -1) {
      parts.push(remaining);
      break;
    }

    const boldEnd = remaining.indexOf('**', boldStart + 2);
    if (boldEnd === -1) {
      parts.push(remaining);
      break;
    }

    // Text before bold
    if (boldStart > 0) {
      parts.push(remaining.slice(0, boldStart));
    }

    // Bold text
    parts.push(
      <strong key={`bold-${keyBase}-${partIndex}-${idx++}`} className="font-semibold">
        {remaining.slice(boldStart + 2, boldEnd)}
      </strong>
    );

    remaining = remaining.slice(boldEnd + 2);
  }

  return parts.length === 1 ? parts[0] : <>{parts}</>;
}
