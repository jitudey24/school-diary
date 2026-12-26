import { ParentRequestsPanel } from "@/components/parent-requests/ParentRequestsPanel";

export const metadata = { title: "Parent registration requests · School Diary" };

export default function ParentRegistrationRequestsPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Parent registration requests</h1>
        <p className="text-sm text-muted-foreground">Verify each guardian against school records before approving access.</p>
      </div>
      <ParentRequestsPanel />
    </div>
  );
}
