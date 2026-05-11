import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { BookOpen, Clock, Users } from "lucide-react";
import type { TrainingCourse } from "@/hooks/useTrainingCourses";
import type { CourseEnrollment } from "@/hooks/useCourseEnrollments";

interface CourseCardProps {
  course: TrainingCourse;
  enrollment?: CourseEnrollment | null;
  enrollmentCount?: number;
  onClick?: () => void;
  showAdminInfo?: boolean;
}

const categoryLabels: Record<string, string> = {
  sicurezza: "Sicurezza",
  tecnica: "Tecnica",
  commerciale: "Commerciale",
  soft_skills: "Soft Skills",
  onboarding: "Onboarding",
  altro: "Altro",
};

const categoryColors: Record<string, string> = {
  sicurezza: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  tecnica: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  commerciale: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  soft_skills: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  onboarding: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  altro: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
};

const statusLabels: Record<string, string> = {
  bozza: "Bozza",
  pubblicato: "Pubblicato",
  archiviato: "Archiviato",
};

const statusColors: Record<string, string> = {
  bozza: "bg-yellow-100 text-yellow-800",
  pubblicato: "bg-green-100 text-green-800",
  archiviato: "bg-gray-100 text-gray-800",
};

export function CourseCard({
  course,
  enrollment,
  enrollmentCount,
  onClick,
  showAdminInfo = false,
}: CourseCardProps) {
  const progress = enrollment?.progress_percentage || 0;
  const duration = course.total_duration_minutes || 0;
  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;
  const durationText = hours > 0 ? `${hours}h ${minutes}min` : `${minutes}min`;

  return (
    <Card
      className="cursor-pointer hover:shadow-lg transition-shadow h-full flex flex-col"
      onClick={onClick}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <h3 className="font-semibold text-lg line-clamp-2">{course.title}</h3>
          </div>
          <Badge className={categoryColors[course.category] || categoryColors.altro}>
            {categoryLabels[course.category] || course.category}
          </Badge>
        </div>
        {showAdminInfo && (
          <Badge variant="outline" className={statusColors[course.status]}>
            {statusLabels[course.status]}
          </Badge>
        )}
      </CardHeader>

      <CardContent className="flex-1">
        {course.description && (
          <p className="text-sm text-muted-foreground line-clamp-3 mb-4">
            {course.description}
          </p>
        )}

        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Clock className="h-4 w-4" />
            <span>{durationText}</span>
          </div>
          {showAdminInfo && enrollmentCount !== undefined && (
            <div className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              <span>{enrollmentCount} iscritti</span>
            </div>
          )}
          {!showAdminInfo && (
            <div className="flex items-center gap-1">
              <BookOpen className="h-4 w-4" />
              <span>Corso</span>
            </div>
          )}
        </div>
      </CardContent>

      {enrollment && (
        <CardFooter className="pt-0">
          <div className="w-full">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-muted-foreground">Progresso</span>
              <span className="font-medium">{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        </CardFooter>
      )}
    </Card>
  );
}
