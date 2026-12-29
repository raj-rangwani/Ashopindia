import { closeEnquiry } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { Card, Table, Title } from "@/components/erp/ui";
import { requireUser } from "@/lib/auth";
import { ACCESS } from "@/lib/access";
import { when } from "@/lib/format";
import { read } from "@/lib/store";

export default async function Enquiries() {
  await requireUser(ACCESS.enquiries);
  const rows = [...read().enquiries]
    .sort((a, b) => Number(a.handled) - Number(b.handled) || b.id - a.id)
    .slice(0, 200)
    .map((e) => ({ ...e, at: when(e.at) }));
  return (
    <>
      <Title note="Sent from the contact form on the website.">Website enquiries</Title>
      <Card>
        <Table head={["Received", "From", "Contact", "Interested in", "Message", ""]} empty={!rows.length}>
          {rows.map((r) => (
            <tr key={r.id} className={r.handled ? "opacity-50" : ""}>
              <td>{r.at}</td>
              <td><p className="font-semibold">{r.name}</p>{r.company}</td>
              <td><a className="underline" href={`tel:${r.phone}`}>{r.phone}</a><p>{r.email}</p></td>
              <td>{r.interest}</td>
              <td className="max-w-md whitespace-normal">{r.message}</td>
              <td>{r.handled ? "Handled" : <ActionForm action={closeEnquiry}><input type="hidden" name="id" value={r.id} /><button className="b-ghost">Mark handled</button></ActionForm>}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
