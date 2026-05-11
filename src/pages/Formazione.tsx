import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageBackButton } from "@/components/layout/PageBackButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { CourseCard } from "@/components/training/CourseCard";
import { Progress } from "@/components/ui/progress";
import { BookOpen, CheckCircle, Clock, Search, Trophy } from "lucide-react";
import { useMyEnrollments } from "@/hooks/useCourseEnrollments";

export default function Formazione() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const { data: enrollments, isLoading } = useMyEnrollments();

  const inProgress = enrollments?.filter((e) => e.status === "in_corso") || [];
  const completed = enrollments?.filter((e) => e.status === "completato") || [];
  const notStarted = enrollments?.filter((e) => e.status === "non_iniziato") || [];

  const totalCourses = enrollments?.length || 0;
  const completedCount = completed.length;
  const overallProgress = totalCourses > 0 
    ? Math.round((completedCount / totalCourses) * 100) 
    : 0;

  const filteredEnrollments = enrollments?.filter((e) => {
    const course = e.training_courses as { title: string } | undefined;
    return course?.title?.toLowerCase().includes(search.toLowerCase());
  }) || [];

  return (
    <AppLayout>
      <div className="space-y-4 md:space-y-6">
        <PageBackButton fallbackPath="/" />
        <div>
          <h1 className="text-xl md:text-2xl font-bold">La Mia Formazione</h1>
          <p className="text-sm md:text-base text-muted-foreground">
            I corsi di formazione assegnati e i tuoi progressi
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <BookOpen className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{totalCourses}</p>
                  <p className="text-sm text-muted-foreground">Corsi assegnati</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Clock className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{inProgress.length}</p>
                  <p className="text-sm text-muted-foreground">In corso</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{completedCount}</p>
                  <p className="text-sm text-muted-foreground">Completati</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <Trophy className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{overallProgress}%</p>
                  <p className="text-sm text-muted-foreground">Completamento</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Overall Progress */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Progresso Generale</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <Progress value={overallProgress} className="flex-1 h-3" />
              <span className="font-semibold text-lg">{overallProgress}%</span>
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              {completedCount} di {totalCourses} corsi completati
            </p>
          </CardContent>
        </Card>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca corso..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Courses Tabs */}
        <Tabs defaultValue="all">
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="all" className="text-xs md:text-sm">Tutti ({totalCourses})</TabsTrigger>
            <TabsTrigger value="in_progress" className="text-xs md:text-sm">In corso ({inProgress.length})</TabsTrigger>
            <TabsTrigger value="not_started" className="text-xs md:text-sm">Da iniziare ({notStarted.length})</TabsTrigger>
            <TabsTrigger value="completed" className="text-xs md:text-sm">Completati ({completedCount})</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="mt-6">
            <CourseGrid
              enrollments={filteredEnrollments}
              isLoading={isLoading}
              onCourseClick={(courseId) => navigate(`/formazione/corso/${courseId}`)}
            />
          </TabsContent>

          <TabsContent value="in_progress" className="mt-6">
            <CourseGrid
              enrollments={inProgress.filter((e) => {
                const course = e.training_courses as { title: string } | undefined;
                return course?.title?.toLowerCase().includes(search.toLowerCase());
              })}
              isLoading={isLoading}
              onCourseClick={(courseId) => navigate(`/formazione/corso/${courseId}`)}
            />
          </TabsContent>

          <TabsContent value="not_started" className="mt-6">
            <CourseGrid
              enrollments={notStarted.filter((e) => {
                const course = e.training_courses as { title: string } | undefined;
                return course?.title?.toLowerCase().includes(search.toLowerCase());
              })}
              isLoading={isLoading}
              onCourseClick={(courseId) => navigate(`/formazione/corso/${courseId}`)}
            />
          </TabsContent>

          <TabsContent value="completed" className="mt-6">
            <CourseGrid
              enrollments={completed.filter((e) => {
                const course = e.training_courses as { title: string } | undefined;
                return course?.title?.toLowerCase().includes(search.toLowerCase());
              })}
              isLoading={isLoading}
              onCourseClick={(courseId) => navigate(`/formazione/corso/${courseId}`)}
            />
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}

interface CourseGridProps {
  enrollments: any[];
  isLoading: boolean;
  onCourseClick: (courseId: string) => void;
}

function CourseGrid({ enrollments, isLoading, onCourseClick }: CourseGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-64 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  if (enrollments.length === 0) {
    return (
      <Card className="p-12">
        <div className="text-center text-muted-foreground">
          <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-medium mb-2">Nessun corso</h3>
          <p>Non ci sono corsi in questa categoria</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {enrollments.map((enrollment) => {
        const course = enrollment.training_courses as {
          id: string;
          title: string;
          description: string;
          category: string;
          total_duration_minutes: number;
          thumbnail_url: string | null;
        };

        if (!course) return null;

        return (
          <CourseCard
            key={enrollment.id}
            course={{
              id: course.id,
              company_id: "",
              title: course.title,
              description: course.description,
              category: course.category as any,
              status: "pubblicato",
              thumbnail_url: course.thumbnail_url,
              total_duration_minutes: course.total_duration_minutes,
              visibility_type: "all",
              created_by: null,
              created_at: "",
              updated_at: "",
            }}
            enrollment={enrollment}
            onClick={() => onCourseClick(course.id)}
          />
        );
      })}
    </div>
  );
}
