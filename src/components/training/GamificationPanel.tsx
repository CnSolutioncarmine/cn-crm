import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Trophy, 
  Star, 
  Award, 
  Target, 
  Zap, 
  Crown,
  CheckCircle,
  PlusCircle,
  Flame,
  Rocket,
  Lightbulb,
  Medal,
} from "lucide-react";
import { 
  useEmployeeGamificationStats, 
  useLeaderboard, 
  useTeamObjectives,
  useAllBadges,
  TrainingBadge,
  LeaderboardEntry 
} from "@/hooks/useTrainingGamification";
import { format } from "date-fns";
import { it } from "date-fns/locale";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  star: Star,
  award: Award,
  "check-circle": CheckCircle,
  "plus-circle": PlusCircle,
  crown: Crown,
  lightbulb: Lightbulb,
  zap: Zap,
  flame: Flame,
  rocket: Rocket,
};

const COLOR_MAP: Record<string, string> = {
  yellow: "bg-yellow-500/20 text-yellow-600 border-yellow-500/30",
  green: "bg-green-500/20 text-green-600 border-green-500/30",
  blue: "bg-blue-500/20 text-blue-600 border-blue-500/30",
  purple: "bg-purple-500/20 text-purple-600 border-purple-500/30",
  orange: "bg-orange-500/20 text-orange-600 border-orange-500/30",
  red: "bg-red-500/20 text-red-600 border-red-500/30",
  primary: "bg-primary/20 text-primary border-primary/30",
};

interface BadgeDisplayProps {
  badge: TrainingBadge;
  earned?: boolean;
  size?: "sm" | "md" | "lg";
}

function BadgeDisplay({ badge, earned = true, size = "md" }: BadgeDisplayProps) {
  const IconComponent = ICON_MAP[badge.icon] || Award;
  const colorClass = COLOR_MAP[badge.color] || COLOR_MAP.primary;
  
  const sizeClasses = {
    sm: "w-10 h-10",
    md: "w-14 h-14",
    lg: "w-20 h-20",
  };

  const iconSizes = {
    sm: "h-5 w-5",
    md: "h-7 w-7",
    lg: "h-10 w-10",
  };

  return (
    <div 
      className={`flex flex-col items-center gap-1 ${!earned ? "opacity-40 grayscale" : ""}`}
      title={badge.description || badge.name}
    >
      <div className={`${sizeClasses[size]} rounded-full ${colorClass} border-2 flex items-center justify-center`}>
        <IconComponent className={iconSizes[size]} />
      </div>
      {size !== "sm" && (
        <span className="text-xs font-medium text-center max-w-[80px] truncate">
          {badge.name}
        </span>
      )}
    </div>
  );
}

interface LeaderboardRowProps {
  entry: LeaderboardEntry;
  isCurrentUser?: boolean;
}

function LeaderboardRow({ entry, isCurrentUser }: LeaderboardRowProps) {
  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="h-5 w-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
    if (rank === 3) return <Medal className="h-5 w-5 text-amber-600" />;
    return <span className="text-sm font-medium text-muted-foreground w-5 text-center">{rank}</span>;
  };

  return (
    <div 
      className={`flex items-center gap-3 p-3 rounded-lg transition-colors ${
        isCurrentUser ? "bg-primary/10 border border-primary/20" : "hover:bg-muted/50"
      }`}
    >
      <div className="w-8 flex justify-center">
        {getRankIcon(entry.rank)}
      </div>
      <Avatar className="h-9 w-9">
        <AvatarFallback className="text-xs">
          {entry.employee_name.split(" ").map(n => n[0]).join("")}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate">{entry.employee_name}</p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{entry.solutions_validated} validazioni</span>
          <span>•</span>
          <span>{entry.badges_count} badge</span>
        </div>
      </div>
      <div className="text-right">
        <div className="font-bold text-lg flex items-center gap-1">
          <Zap className="h-4 w-4 text-yellow-500" />
          {entry.total_points}
        </div>
        <span className="text-xs text-muted-foreground">punti</span>
      </div>
    </div>
  );
}

export function GamificationPanel() {
  const { data: myStats, isLoading: statsLoading } = useEmployeeGamificationStats();
  const { data: leaderboard, isLoading: leaderboardLoading } = useLeaderboard();
  const { data: objectives } = useTeamObjectives();
  const { data: allBadges } = useAllBadges();

  const earnedBadgeIds = new Set(myStats?.badges.map(b => b.id) || []);

  return (
    <div className="space-y-6">
      {/* My Stats Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-500" />
            Le Mie Statistiche
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold flex items-center justify-center gap-1">
                <Zap className="h-5 w-5 text-yellow-500" />
                {myStats?.total_points || 0}
              </div>
              <p className="text-xs text-muted-foreground">Punti Totali</p>
            </div>
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {myStats?.solutions_validated || 0}
              </div>
              <p className="text-xs text-muted-foreground">Soluzioni Validate</p>
            </div>
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {myStats?.solutions_added || 0}
              </div>
              <p className="text-xs text-muted-foreground">Soluzioni Aggiunte</p>
            </div>
          </div>

          {/* My Badges */}
          <div>
            <h4 className="text-sm font-medium mb-2">I Miei Badge ({myStats?.badges.length || 0})</h4>
            <div className="flex flex-wrap gap-3">
              {myStats?.badges.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nessun badge ancora. Inizia a validare soluzioni!
                </p>
              ) : (
                myStats?.badges.map(badge => (
                  <BadgeDisplay key={badge.id} badge={badge} />
                ))
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="leaderboard">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="leaderboard">Classifica</TabsTrigger>
          <TabsTrigger value="objectives">Obiettivi</TabsTrigger>
          <TabsTrigger value="badges">Tutti i Badge</TabsTrigger>
        </TabsList>

        <TabsContent value="leaderboard" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Classifica Mensile</CardTitle>
              <CardDescription>I migliori contributori del team</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                {leaderboardLoading ? (
                  <p className="text-center text-muted-foreground py-8">Caricamento...</p>
                ) : leaderboard?.length === 0 ? (
                  <div className="text-center py-8">
                    <Trophy className="h-12 w-12 mx-auto text-muted-foreground/30 mb-2" />
                    <p className="text-muted-foreground">Nessun punto assegnato ancora</p>
                    <p className="text-sm text-muted-foreground">
                      Inizia a validare soluzioni per entrare in classifica!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {leaderboard?.map(entry => (
                      <LeaderboardRow key={entry.employee_id} entry={entry} />
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="objectives" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Obiettivi di Squadra
              </CardTitle>
              <CardDescription>Raggiungi gli obiettivi insieme al team</CardDescription>
            </CardHeader>
            <CardContent>
              {objectives?.length === 0 ? (
                <div className="text-center py-8">
                  <Target className="h-12 w-12 mx-auto text-muted-foreground/30 mb-2" />
                  <p className="text-muted-foreground">Nessun obiettivo attivo</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {objectives?.map(obj => (
                    <div key={obj.id} className="p-4 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium">{obj.title}</h4>
                        {obj.is_completed ? (
                          <Badge variant="default" className="bg-green-500">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Completato
                          </Badge>
                        ) : (
                          <Badge variant="outline">
                            {format(new Date(obj.end_date), "dd MMM", { locale: it })}
                          </Badge>
                        )}
                      </div>
                      {obj.description && (
                        <p className="text-sm text-muted-foreground mb-2">{obj.description}</p>
                      )}
                      <div className="flex items-center gap-2">
                        <Progress value={obj.progress_percent} className="flex-1" />
                        <span className="text-sm font-medium whitespace-nowrap">
                          {obj.current_value}/{obj.target_value}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="badges" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5" />
                Tutti i Badge
              </CardTitle>
              <CardDescription>Sblocca i badge completando azioni</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4">
                {allBadges?.map(badge => (
                  <div key={badge.id} className="flex flex-col items-center">
                    <BadgeDisplay 
                      badge={badge} 
                      earned={earnedBadgeIds.has(badge.id)}
                      size="md" 
                    />
                    <p className="text-xs text-muted-foreground text-center mt-1">
                      {badge.requirement_value} {badge.requirement_type === "points_total" ? "pt" : ""}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
