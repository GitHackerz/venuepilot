import { CustomerDetailPage } from "@/features/dashboard/modules/customers-page";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CustomerDetailPage customerId={id} />;
}
