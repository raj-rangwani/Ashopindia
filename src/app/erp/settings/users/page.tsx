import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { read } from "@/lib/store";
import { UsersScreen } from "./users-screen";

export default async function Users() {
  const me = await requireUser(ACCESS.settings);
  const users = read().users.map(({ passwordHash, ...u }) => ({ ...u, hasPassword: !!passwordHash }));
  return <UsersScreen users={users} meId={me.id} />;
}
