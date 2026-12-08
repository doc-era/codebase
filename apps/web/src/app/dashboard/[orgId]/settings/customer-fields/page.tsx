import { redirect } from "next/navigation";

type Props = {
  params: Promise<{ orgId: string }>;
};

/** Moved into Cadastros; kept so old links keep working. */
export default async function MovedPage({ params }: Props) {
  const { orgId } = await params;
  redirect(`/dashboard/${orgId}/settings/catalogs`);
}
