import { Suspense } from "react";
import { PageSkeleton } from "@/features/dashboard/core/primitives";
import { StaffPage } from "@/features/dashboard/modules/staff-page";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <StaffPage />
    </Suspense>
  );
}
