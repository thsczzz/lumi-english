import { requirePageAdmin } from "@/server/auth";
import { AdminNav } from "@/components/admin/admin-nav";

export const metadata = { title: "Administração" };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requirePageAdmin();
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-lilac">Painel administrativo</p>
        <h1 className="font-display text-3xl font-bold">Administração</h1>
      </div>
      <AdminNav />
      {children}
    </div>
  );
}
