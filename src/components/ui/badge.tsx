import { cn } from "@/lib/utils";
import { MAIL_STATUS, PRIORITY, STATUS } from "@/lib/constants";
import type { MailStatus, Priority, RequestStatus } from "@/lib/db/types";

export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", className)}>{children}</span>;
}
export const StatusBadge = ({ status }: { status: RequestStatus }) => <Badge className={STATUS[status].cls}>{STATUS[status].label}</Badge>;
export const PriorityBadge = ({ priority }: { priority: Priority }) => <Badge className={PRIORITY[priority].cls}>{PRIORITY[priority].label}</Badge>;
export const MailStatusBadge = ({ status }: { status: MailStatus }) => <Badge className={MAIL_STATUS[status].cls}>{MAIL_STATUS[status].label}</Badge>;
export const OverdueBadge = () => <Badge className="bg-red-600 text-white">En retard</Badge>;
