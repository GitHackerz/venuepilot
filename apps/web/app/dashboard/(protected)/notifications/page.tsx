import { Suspense } from "react";
import { PageSkeleton } from "@/features/dashboard/core/primitives";
import { NotificationsPage } from "@/features/dashboard/modules/notifications-page";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NotificationsPage />
    </Suspense>
  );
}
