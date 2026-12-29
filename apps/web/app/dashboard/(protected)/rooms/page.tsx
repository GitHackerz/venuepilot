import { Suspense } from "react";
import { PageSkeleton } from "@/features/dashboard/core/primitives";
import { RoomsPage } from "@/features/dashboard/modules/rooms-page";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RoomsPage />
    </Suspense>
  );
}
