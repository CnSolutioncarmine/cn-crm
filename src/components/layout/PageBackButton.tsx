import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";

interface PageBackButtonProps {
  fallbackPath?: string;
  label?: string;
}

export function PageBackButton({ fallbackPath = "/", label = "Indietro" }: PageBackButtonProps) {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();

  if (!isMobile && !isCompact) return null;

  const handleBack = () => {
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate(fallbackPath);
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleBack}
      className="mb-3 -ml-1 gap-1.5 text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      {label}
    </Button>
  );
}
