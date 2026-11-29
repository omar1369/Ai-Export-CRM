import { redirect } from "next/navigation";

export default function CaptureIndexPage() {
  redirect("/app/capture/new");
}
