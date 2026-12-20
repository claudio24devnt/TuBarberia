import { Suspense } from "react";
import { ListSkeleton, PageHeader } from "@/components/page-header";
import { SHOP } from "@/lib/config";
import { getTheme } from "@/lib/theme-server";
import { ThemeEditor } from "./editor";

export const metadata = { title: "Apariencia" };

export default function Page() {
  return (
    <>
      <PageHeader title="Apariencia" description="Personaliza los colores y la imagen de tu sitio de reservas." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const theme = await getTheme();
  return <ThemeEditor initial={theme} shopName={SHOP.name} />;
}
