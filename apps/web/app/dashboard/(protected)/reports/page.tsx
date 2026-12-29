import { Suspense } from "react";
import { PageSkeleton } from "@/features/dashboard/core/primitives";
import { ReportsPage } from "@/features/dashboard/modules/reports-page";

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><ReportsPage /></Suspense>;
}
