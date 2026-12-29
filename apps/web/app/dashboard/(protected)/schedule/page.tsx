import { Suspense } from "react";
import { PageSkeleton } from "@/features/dashboard/core/primitives";
import { SchedulePage } from "@/features/dashboard/modules/schedule-page";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SchedulePage />
    </Suspense>
  );
}
