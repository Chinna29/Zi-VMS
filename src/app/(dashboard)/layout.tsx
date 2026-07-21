import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { VisitorNotifyTrigger } from "@/components/shared/visitor-notify-trigger";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="hidden lg:block" data-app-sidebar>
        <Sidebar />
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar />

        <main className="flex-1 overflow-y-auto bg-[#f8fafc] p-4 lg:p-6">
          <VisitorNotifyTrigger />
          {children}
        </main>
      </div>
    </div>
  );
}
