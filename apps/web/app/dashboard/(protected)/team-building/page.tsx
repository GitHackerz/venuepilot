import { Suspense } from "react";
import { PageSkeleton } from "@/features/dashboard/core/primitives";
import { TeamBuildingPage } from "@/features/dashboard/modules/team-building-page";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamBuildingPage />
    </Suspense>
  );
}
