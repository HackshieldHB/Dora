import { redirect } from "next/navigation";

export default async function EmploymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/employees/${id}`);
}
