import { notFound } from "next/navigation";
import { Screen } from "../../web/screens";

export default async function Page({ params }: { params: Promise<{ route?: string[] }> }) {
  const { route = [] } = await params;
  const [section = "home", id, action] = route;
  const valid = route.length === 0 ||
    (route.length === 1 && ["vault", "memory", "ask", "circle", "care"].includes(section)) ||
    (route.length === 2 && ["vault", "care"].includes(section)) ||
    (route.length === 3 && section === "vault" && action === "review");
  if (!valid) notFound();
  return <Screen section={section} id={id} review={action === "review"} />;
}
