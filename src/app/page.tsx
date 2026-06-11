import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import HomeClient from "./HomeClient";

export default async function HomePage() {
  const session = await getSession();
  if (!session.isLoggedIn) {
    redirect("/login");
  }

  return <HomeClient username={session.username ?? "ゲスト"} />;
}
