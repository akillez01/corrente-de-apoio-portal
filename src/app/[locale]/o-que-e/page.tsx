import type { Locale } from "@/lib/i18n/config";
import { redirect } from "next/navigation";

export const revalidate = 60;

export default async function OQueEPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const l = locale as Locale;
  redirect(`/${l}/integrar#o-que-e`);
}
