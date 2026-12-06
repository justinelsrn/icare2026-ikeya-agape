import { EmptyState, Skeleton } from "@/components/ui";
import { ApiError } from "@/lib/api/client";

/** Error card that shows the API's own `detail` message, or a connection hint when the API is unreachable. */
export function ApiErrorState({ error, title = "Could not load this data" }: { error: unknown; title?: string }) {
  const body =
    error instanceof ApiError ? error.message : "The data service did not respond. Check that the API is running, then try again.";
  return <EmptyState title={title} body={body} />;
}

/** Loading placeholder for a panel section: a title bar and a few lines. */
export function SectionSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-40" />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}
