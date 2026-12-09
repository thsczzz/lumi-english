import { requirePaidPage } from "@/server/access";
import { requireUserId } from "@/server/auth";
import { ByoStudio } from "./studio";

export const metadata = { title: "Traga seu filme" };

export default async function BringYourFilmPage() {
  const uid = await requireUserId();
  await requirePaidPage(uid);
  return <ByoStudio />;
}
