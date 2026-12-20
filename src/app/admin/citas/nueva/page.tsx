import { Suspense } from "react";
import { ListSkeleton, PageHeader } from "@/components/page-header";
import { db } from "@/lib/data";
import { isValidDay, todayInTz } from "@/lib/time";
import { NewAppointmentForm } from "./form";

export const metadata = { title: "Nueva cita" };

export default function Page({ searchParams }: PageProps<"/admin/citas/nueva">) {
  return (
    <>
      <PageHeader title="Nueva cita" description="Agenda una hora para un cliente que llamó o llegó al local." />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/citas/nueva">["searchParams"] }) {
  const sp = await searchParams;
  const r = await db();
  const [services, barbers, clients] = await Promise.all([
    r.listServices({ activeOnly: true }),
    r.listBarbers({ activeOnly: true }),
    r.listClients(),
  ]);
  const day = typeof sp.day === "string" && isValidDay(sp.day) && sp.day >= todayInTz() ? sp.day : todayInTz();
  return (
    <NewAppointmentForm
      services={services}
      barbers={barbers}
      clients={clients.map((c) => ({ name: c.name, phone: c.phone, email: c.email }))}
      initialDay={day}
      minDay={todayInTz()}
    />
  );
}
