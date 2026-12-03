import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { isPlatformAdminEmail } from "@/lib/services/platform-content";

export default async function DesignSystemLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.NODE_ENV === "production") {
    const authContext = await getAuthContext();
    if (!authContext || !isPlatformAdminEmail(authContext.email)) {
      redirect("/");
    }
  }

  return <>{children}</>;
}
