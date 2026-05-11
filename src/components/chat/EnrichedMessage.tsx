import React from 'react';
import { Phone, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface EnrichedMessageProps {
  content: string;
  onAction?: (action: string, params?: Record<string, any>) => void;
  className?: string;
}

export function EnrichedMessage({ content, onAction, className }: EnrichedMessageProps) {
  const elements = parseContent(content, onAction);

  return (
    <div className={cn("prose prose-sm max-w-none dark:prose-invert", className)}>
      {elements}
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
      elements.push(<h4 key={`h4-${keyIndex}`} className="text-sm font-semibold mt-3 mb-1">{line.slice(4)}</h4>);
      continue;
    }
    if (line.startsWith('## ')) {
      elements.push(<h3 key={`h3-${keyIndex}`} className="text-base font-semibold mt-3 mb-1">{line.slice(3)}</h3>);
      continue;
    }
    if (line.startsWith('# ')) {
      elements.push(<h2 key={`h2-${keyIndex}`} className="text-lg font-bold mt-3 mb-1">{line.slice(2)}</h2>);
      continue;
    }

    // Horizontal rule
    if (line.trim() === '---') {
      elements.push(<hr key={`hr-${keyIndex}`} className="my-3 border-border" />);
      continue;
    }

    // Process inline content
    const processedLine = processInlineContent(line, onAction, keyIndex);

    // Lists
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const listContent = processInlineContent(line.slice(2), onAction, keyIndex);
      elements.push(
        <li key={`li-${keyIndex}`} className="ml-4 list-disc">
          {listContent}
        </li>
      );
      continue;
    }
    if (/^\d+\.\s/.test(line)) {
      const listContent = processInlineContent(line.replace(/^\d+\.\s/, ''), onAction, keyIndex);
      elements.push(
        <li key={`li-${keyIndex}`} className="ml-4 list-decimal">
          {listContent}
        </li>
      );
      continue;
    }

    // Regular paragraph
    elements.push(<p key={`p-${keyIndex}`} className="mb-1">{processedLine}</p>);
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
          className="h-auto p-0 text-primary inline-flex items-center gap-1"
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
          className="text-blue-600 dark:text-blue-400 underline inline-flex items-center gap-1"
        >
          <Phone className="h-3 w-3" />
          {match[1]}
        </a>
      ),
    });
  }

  // Find error codes
  while ((match = errorCodePattern.exec(text)) !== null) {
    // Skip if already matched by another pattern
    if (allMatches.some(m => match!.index >= m.index && match!.index < m.index + m.length)) {
      continue;
    }
      allMatches.push({
        index: match.index,
        length: match[0].length,
        element: (
          <code
            key={`error-${keyBase}-${partIndex++}`}
            className="bg-warning/20 text-warning-foreground px-1 rounded text-xs font-mono"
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
          className="text-primary underline inline-flex items-center gap-1"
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
      <strong key={`bold-${keyBase}-${partIndex}-${idx++}`}>
        {remaining.slice(boldStart + 2, boldEnd)}
      </strong>
    );

    remaining = remaining.slice(boldEnd + 2);
  }

  return parts.length === 1 ? parts[0] : <>{parts}</>;
}
