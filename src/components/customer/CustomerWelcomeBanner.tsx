import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { Sun, Moon, Sunrise } from 'lucide-react';

interface CustomerWelcomeBannerProps {
  firstName: string;
  companyName: string;
}

export function CustomerWelcomeBanner({ firstName, companyName }: CustomerWelcomeBannerProps) {
  const now = new Date();
  const hour = now.getHours();
  
  const getGreeting = () => {
    if (hour < 12) return { text: 'Buongiorno', icon: Sunrise };
    if (hour < 18) return { text: 'Buon pomeriggio', icon: Sun };
    return { text: 'Buonasera', icon: Moon };
  };
  
  const greeting = getGreeting();
  const Icon = greeting.icon;
  
  return (
    <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent rounded-xl p-3 sm:p-6 mb-3 sm:mb-4">
      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
          <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-base sm:text-xl font-semibold truncate">
            {greeting.text}, <span className="text-primary">{firstName}</span>!
          </h1>
          <p className="text-[10px] sm:text-sm text-muted-foreground truncate">
            {companyName} • {format(now, "EEEE d MMMM", { locale: it })}
          </p>
        </div>
      </div>
    </div>
  );
}
