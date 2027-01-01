export type StaffRole = "admin" | "attendant" | "finance" | "operations_manager" | "driver_helper";
export type StaffPermission =
  | "panel.overview"
  | "customers.read" | "customers.manage"
  | "quotes.read" | "quotes.manage"
  | "appointments.read" | "appointments.manage" | "appointments.operate"
  | "messages.manage" | "finance.read" | "finance.manage"
  | "contracts.read" | "contracts.manage" | "receipts.manage"
  | "operations.read" | "operations.manage" | "availability.manage"
  | "maintenance.manage" | "inventory.check" | "labels.manage" | "driver.tasks";

export const staffRoleLabels: Record<StaffRole, string> = {
  admin: "ADM",
  attendant: "Atendente",
  finance: "Financeiro",
  operations_manager: "Gerente operacional",
  driver_helper: "Motorista / ajudante",
};

const grants: Record<Exclude<StaffRole, "admin">, StaffPermission[]> = {
  attendant: ["panel.overview", "customers.read", "customers.manage", "quotes.read", "quotes.manage", "appointments.read", "appointments.manage", "messages.manage", "contracts.read", "inventory.check", "labels.manage"],
  finance: ["panel.overview", "customers.read", "quotes.read", "appointments.read", "finance.read", "finance.manage", "contracts.read", "contracts.manage", "receipts.manage"],
  operations_manager: ["panel.overview", "customers.read", "appointments.read", "appointments.operate", "operations.read", "operations.manage", "availability.manage", "maintenance.manage", "inventory.check", "labels.manage"],
  driver_helper: ["panel.overview", "driver.tasks"],
};

export function hasStaffPermission(role: StaffRole | null | undefined, permission: StaffPermission) {
  return role === "admin" || Boolean(role && grants[role]?.includes(permission));
}

export function getStaffHome(role: StaffRole) {
  if (role === "finance") return "/admin/financeiro";
  if (role === "operations_manager" || role === "driver_helper") return "/admin/reservas";
  if (role === "attendant") return "/admin/agendamentos";
  return "/admin";
}
