import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { BASIC_LISTS, STEP_LISTS, listOf, type BasicList } from "@/lib/config";
import { read } from "@/lib/store";
import { ListsScreen } from "./lists-screen";

export default async function Lists() {
  await requireUser(ACCESS.settings);
  const db = read();
  const lists = [
    ...(Object.keys(BASIC_LISTS) as BasicList[]).map((key) => ({ key, group: "Choices", title: BASIC_LISTS[key].title, one: BASIC_LISTS[key].one, note: BASIC_LISTS[key].note, values: listOf(db, key) })),
    ...STEP_LISTS.map((key) => ({ key, group: "Production steps", title: key.slice(6), one: "step", note: "Steps a new job card goes through, in this order. Jobs already started keep their steps.", values: listOf(db, key) })),
  ];
  return <ListsScreen lists={lists} />;
}
