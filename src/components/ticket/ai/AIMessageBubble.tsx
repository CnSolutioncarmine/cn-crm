import React from 'react';
import { cn } from '@/lib/utils';
import { sanitizeHtml } from '@/lib/sanitize';
import { AIMessage, AISource, ToolCall } from '@/hooks/useTicketAIChat';
import { 
  User, 
  Bot, 
  BookOpen, 
  FileText, 
  Ticket, 
  FileCheck,
  Loader2,
  Wrench,
  Mail,
  ClipboardList,
  Package
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

interface AIMessageBubbleProps {
  message: AIMessage;
}

const sourceIcons: Record<string, React.ReactNode> = {
  manual: <BookOpen className="h-3 w-3" />,
  kb: <FileText className="h-3 w-3" />,
  ticket: <Ticket className="h-3 w-3" />,
  contract: <FileCheck className="h-3 w-3" />
};

const sourceLabels: Record<string, string> = {
  manual: 'Manuale',
  kb: 'Knowledge Base',
  ticket: 'Ticket',
  contract: 'Contratto'
};

const toolIcons: Record<string, React.ReactNode> = {
  generate_report: <ClipboardList className="h-4 w-4" />,
  draft_email: <Mail className="h-4 w-4" />,
  suggest_parts: <Package className="h-4 w-4" />,
  create_checklist: <ClipboardList className="h-4 w-4" />
};

function formatContent(content: string): React.ReactNode {
  // Simple markdown-like formatting
  const lines = content.split('\n');
  
  return lines.map((line, i) => {
    // Headers
    if (line.startsWith('## ')) {
      return <h3 key={i} className="text-sm font-semibold mt-3 mb-1">{line.slice(3)}</h3>;
    }
    if (line.startsWith('# ')) {
      return <h2 key={i} className="text-base font-bold mt-3 mb-1">{line.slice(2)}</h2>;
    }
    // Bold
    let formatted = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // Lists
    if (line.startsWith('- ') || line.startsWith('* ')) {
      return (
        <li key={i} className="ml-4" dangerouslySetInnerHTML={{ __html: sanitizeHtml(formatted.slice(2)) }} />
      );
    }
    if (/^\d+\.\s/.test(line)) {
      return (
        <li key={i} className="ml-4 list-decimal" dangerouslySetInnerHTML={{ __html: sanitizeHtml(formatted.replace(/^\d+\.\s/, '')) }} />
      );
    }
    // Empty line
    if (!line.trim()) {
      return <br key={i} />;
    }
    // Regular paragraph
    return <p key={i} className="mb-1" dangerouslySetInnerHTML={{ __html: sanitizeHtml(formatted) }} />;
  });
}

function ToolCallCard({ toolCall }: { toolCall: ToolCall }) {
  const icon = toolIcons[toolCall.name] || <Wrench className="h-4 w-4" />;
  
  const toolLabels: Record<string, string> = {
    generate_report: 'Report Generato',
    draft_email: 'Email Creata',
    suggest_parts: 'Ricambi Suggeriti',
    create_checklist: 'Checklist Creata'
  };

  return (
    <Card className="p-3 mt-2 bg-primary/5 border-primary/20">
      <div className="flex items-center gap-2 mb-2">
        <div className="p-1.5 rounded bg-primary/10 text-primary">
          {icon}
        </div>
        <span className="font-medium text-sm">{toolLabels[toolCall.name] || toolCall.name}</span>
      </div>
      
      {toolCall.name === 'generate_report' && toolCall.arguments && (
        <div className="text-xs space-y-1 text-muted-foreground">
          <p><strong>Problema:</strong> {toolCall.arguments.problem_description}</p>
          <p><strong>Soluzione:</strong> {toolCall.arguments.solution_applied}</p>
          {toolCall.arguments.parts_used?.length > 0 && (
            <p><strong>Ricambi:</strong> {toolCall.arguments.parts_used.join(', ')}</p>
          )}
          {toolCall.arguments.recommendations && (
            <p><strong>Raccomandazioni:</strong> {toolCall.arguments.recommendations}</p>
          )}
        </div>
      )}

      {toolCall.name === 'draft_email' && toolCall.arguments && (
        <div className="text-xs space-y-1">
          <p className="font-medium">{toolCall.arguments.subject}</p>
          <Separator className="my-1" />
          <p className="text-muted-foreground whitespace-pre-wrap">{toolCall.arguments.body}</p>
        </div>
      )}

      {toolCall.name === 'suggest_parts' && toolCall.arguments?.parts && (
        <div className="space-y-1">
          {toolCall.arguments.parts.map((part: any, i: number) => (
            <div key={i} className="flex items-center justify-between text-xs">
              <span>{part.name} {part.code && <code className="text-muted-foreground">({part.code})</code>}</span>
              <Badge variant={part.priority === 'high' ? 'destructive' : part.priority === 'medium' ? 'default' : 'secondary'} className="text-[10px]">
                {part.priority}
              </Badge>
            </div>
          ))}
        </div>
      )}

      {toolCall.name === 'create_checklist' && toolCall.arguments?.items && (
        <div className="space-y-1">
          {toolCall.arguments.items.map((item: any, i: number) => (
            <div key={i} className="flex items-start gap-2 text-xs">
              <span className="font-mono text-muted-foreground">{item.step}.</span>
              <span>{item.description}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function SourcesBadges({ sources }: { sources: AISource[] }) {
  if (!sources.length) return null;

  return (
    <div className="flex flex-wrap gap-1 mt-2">
      {sources.map((source, i) => (
        <Badge 
          key={i} 
          variant="outline" 
          className="text-[10px] gap-1 cursor-pointer hover:bg-muted"
        >
          {sourceIcons[source.type]}
          <span>{source.title}</span>
        </Badge>
      ))}
    </div>
  );
}

export function AIMessageBubble({ message }: AIMessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <div className={cn(
      "flex gap-3 mb-4",
      isUser && "flex-row-reverse"
    )}>
      {/* Avatar */}
      <div className={cn(
        "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center",
        isUser ? "bg-primary text-primary-foreground" : "bg-muted"
      )}>
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>

      {/* Content */}
      <div className={cn(
        "flex-1 max-w-[85%]",
        isUser && "text-right"
      )}>
        <div className={cn(
          "inline-block rounded-lg px-4 py-2 text-sm",
          isUser 
            ? "bg-primary text-primary-foreground" 
            : "bg-muted"
        )}>
          {message.isStreaming && !message.content ? (
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Sto pensando...</span>
            </div>
          ) : (
            <div className={cn(
              "prose prose-sm max-w-none",
              isUser && "prose-invert"
            )}>
              {formatContent(message.content)}
            </div>
          )}

          {message.isStreaming && message.content && (
            <span className="inline-block w-1.5 h-4 bg-current animate-pulse ml-0.5" />
          )}
        </div>

        {/* Tool calls */}
        {!isUser && message.toolCalls?.map((tc, i) => (
          <ToolCallCard key={i} toolCall={tc} />
        ))}

        {/* Sources */}
        {!isUser && message.sources && (
          <SourcesBadges sources={message.sources} />
        )}

        {/* Timestamp */}
        <p className={cn(
          "text-[10px] text-muted-foreground mt-1",
          isUser && "text-right"
        )}>
          {message.createdAt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  );
}
