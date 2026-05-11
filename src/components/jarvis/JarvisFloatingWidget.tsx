import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

export function JarvisFloatingWidget() {
  const navigate = useNavigate();
  const location = useLocation();
  if (location.pathname.startsWith("/jarvis")) return null;
  return (
    <Button
      onClick={() => navigate("/jarvis")}
      className="fixed bottom-24 right-4 xl:bottom-6 xl:right-6 h-14 w-14 rounded-full shadow-xl z-50 text-white"
      style={{ background: "hsl(209 86% 27%)" }}
      title="Apri Jarvis"
    >
      <Sparkles className="h-6 w-6" />
    </Button>
  );
}

export default JarvisFloatingWidget;
