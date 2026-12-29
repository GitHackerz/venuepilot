import { Suspense } from "react";
import { PageSkeleton } from "@/features/dashboard/core/primitives";
import { AuditPage } from "@/features/dashboard/modules/audit-page";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuditPage />
    </Suspense>
  );
}
