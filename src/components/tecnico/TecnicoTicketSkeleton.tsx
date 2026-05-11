import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export function TecnicoTicketSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="p-3 sm:p-4 animate-fade-in" style={{ animationDelay: `${i * 80}ms` }}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 space-y-2.5">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-16 rounded" />
                <Skeleton className="h-5 w-14 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3.5 w-1/2" />
              <div className="flex gap-3 pt-1">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
            <Skeleton className="h-5 w-5 rounded-full flex-shrink-0 mt-1" />
          </div>
        </Card>
      ))}
    </div>
  );
}
