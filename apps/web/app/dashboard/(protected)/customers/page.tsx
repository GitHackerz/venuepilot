import { Suspense } from "react";
import { PageSkeleton } from "@/features/dashboard/core/primitives";
import { CustomersPage } from "@/features/dashboard/modules/customers-page";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CustomersPage />
    </Suspense>
  );
}
