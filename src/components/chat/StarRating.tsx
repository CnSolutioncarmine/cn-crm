import { useState } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StarRatingProps {
  value: number;
  onChange: (rating: number) => void;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  readonly?: boolean;
  showLabel?: boolean;
}

const sizeClasses = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6'
};

const containerClasses = {
  sm: 'gap-0.5',
  md: 'gap-1',
  lg: 'gap-1.5'
};

export function StarRating({ 
  value, 
  onChange, 
  size = 'md',
  label,
  readonly = false,
  showLabel = true
}: StarRatingProps) {
  const [hovered, setHovered] = useState(0);
  
  const displayValue = hovered || value;

  return (
    <div className="space-y-1">
      {label && showLabel && (
        <span className="text-sm font-medium text-foreground">{label}</span>
      )}
      <div 
        className={cn("flex", containerClasses[size])}
        onMouseLeave={() => !readonly && setHovered(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => !readonly && onChange(star)}
            onMouseEnter={() => !readonly && setHovered(star)}
            disabled={readonly}
            className={cn(
              "p-0.5 transition-all duration-150",
              !readonly && "hover:scale-110 cursor-pointer",
              readonly && "cursor-default"
            )}
            aria-label={`${star} stelle`}
          >
            <Star
              className={cn(
                sizeClasses[size],
                "transition-colors duration-150",
                star <= displayValue
                  ? "text-yellow-500 fill-yellow-500"
                  : "text-muted-foreground"
              )}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
