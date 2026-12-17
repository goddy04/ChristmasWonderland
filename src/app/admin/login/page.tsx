import { redirect } from "next/navigation";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { getCurrentAdminFromCookies } from "@/services/admin/auth-service";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getCurrentAdminFromCookies();
  if (session) {
    redirect("/admin");
  }

  return <AdminLogin />;
}
