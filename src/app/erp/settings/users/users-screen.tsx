"use client";

import { Pencil, ShieldCheck, ShoppingCart, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { saveUser } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { ListBox, ListTabs } from "@/components/erp/list-box";
import { Modal } from "@/components/erp/modal";
import { PageHero } from "@/components/erp/page-hero";
import { ROLE_NAMES, ROLES, type Role } from "@/lib/constants";

type Row = { id: number; name: string; email: string; role: Role; active: boolean; hasPassword: boolean };

const CAN: Record<Role, string> = {
  admin: "Everything, including settings and users",
  manager: "All daily work, bills and reports. No settings",
  sales: "New sales, own orders and customers, price list",
};

export function UsersScreen({ users, meId }: { users: Row[]; meId: number }) {
  const [term, setTerm] = useState("");
  const [role, setRole] = useState<"all" | Role>("all");
  const [open, setOpen] = useState<Row | "new" | null>(null);
  const shown = users.filter((u) => (role === "all" || u.role === role) && `${u.name} ${u.email}`.toLowerCase().includes(term.toLowerCase()));
  const count = (r: Role) => users.filter((u) => u.role === r).length;

  return (
    <div className="space-y-5">
      <PageHero eyebrow="Settings" title="Users and Access" photo="/images/buttons.jpg"
        stats={[{ label: "Users", value: users.length }, { label: "Can sign in", value: users.filter((u) => u.active).length }]}
        action={<button type="button" onClick={() => setOpen("new")} className="btn-gold"><UserPlus size={16} /> Add User</button>} />
      <ListBox label="Users" title="Users" count={String(shown.length)} note="Edit a user to change the role, password or access"
        search={<>
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search name or email" aria-label="Search users" className="input !rounded-2xl !py-3" />
          <div className="mt-3"><ListTabs tabs={[["all", "All users", Users], ["admin", "Admin", ShieldCheck], ["manager", "Manager", ShieldCheck], ["sales", "Sales Team", ShoppingCart]]}
            value={role} counts={{ all: users.length, admin: count("admin"), manager: count("manager"), sales: count("sales") }} onChange={setRole} /></div>
        </>}>
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((u) => (
            <li key={u.id} className={`panel flex items-start gap-3 rounded-2xl p-4 ${u.active ? "" : "opacity-60"}`}>
              <span className="grad-navy flex size-12 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold">{u.name.charAt(0).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-extrabold">{u.name}{u.id === meId && <span className="ml-1 text-xs text-slate-400">(you)</span>}</span>
                <span className="block truncate text-xs text-slate-500">{u.email}</span>
                <span className="mt-2 flex flex-wrap gap-1.5 text-[0.65rem] font-extrabold">
                  <span className="rounded-full bg-mustard-soft px-2.5 py-1">{ROLE_NAMES[u.role]}</span>
                  <span className={`rounded-full px-2.5 py-1 ${u.active ? "bg-teal-soft text-teal" : "bg-rust/10 text-rust"}`}>{u.active ? "Active" : u.hasPassword ? "Stopped" : "Needs a password"}</span>
                </span>
                <span className="mt-2 block text-[0.7rem] text-slate-500">{CAN[u.role]}</span>
              </span>
              <button type="button" onClick={() => setOpen(u)} aria-label={`Edit ${u.name}`} className="rounded-full border border-slate-200 p-2 hover:border-ink"><Pencil size={15} /></button>
            </li>
          ))}
        </ul>
        {!shown.length && <p className="py-8 text-center text-sm text-slate-400">No user matches.</p>}
      </ListBox>
      {open && <UserWindow key={open === "new" ? "new" : open.id} user={open === "new" ? undefined : open} self={open !== "new" && open.id === meId} onClose={() => setOpen(null)} />}
    </div>
  );
}

function UserWindow({ user, self, onClose }: { user?: Row; self: boolean; onClose: () => void }) {
  const [role, setRole] = useState<Role>(user?.role ?? "sales");
  return (
    <Modal eyebrow="Users" title={user ? `Edit ${user.name}` : "Add User"} onClose={onClose}>
      {(close) => (
        <ActionForm action={saveUser} onOk={close} className="grid gap-3 p-5 sm:grid-cols-2">
          {user && <input type="hidden" name="id" value={user.id} />}
          <label><span className="label">Name</span><input name="name" required defaultValue={user?.name} className="input !rounded-xl !py-2.5" /></label>
          <label><span className="label">Email (used to sign in)</span><input name="email" type="email" required disabled={!!user} defaultValue={user?.email} className="input !rounded-xl !py-2.5 disabled:bg-slate-100" /></label>
          <label><span className="label">Role</span>
            {self && <input type="hidden" name="role" value={user!.role} />}
            <select name="role" value={role} onChange={(e) => setRole(e.target.value as Role)} disabled={self} className="input !rounded-xl !py-2.5">{ROLES.map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select>
            <span className="mt-1 block text-[0.7rem] text-slate-500">{CAN[role]}</span>
          </label>
          <label><span className="label">{user ? "New password (leave empty to keep)" : "Password"}</span>
            <input name="password" type="password" minLength={8} required={!user} autoComplete="new-password" placeholder="At least 8 characters" className="input !rounded-xl !py-2.5" />
          </label>
          {user && (self ? <input type="hidden" name="active" value="on" /> : (
            <label className="flex items-center gap-2 text-sm font-bold sm:col-span-2"><input type="checkbox" name="active" defaultChecked={user.active} className="size-4 accent-[#17233a]" /> Can sign in</label>
          ))}
          <button className="btn-gold sm:col-span-2">Save user</button>
        </ActionForm>
      )}
    </Modal>
  );
}
