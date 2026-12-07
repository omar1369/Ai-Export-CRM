import { redirect } from "next/navigation";

/**
 * Public capabilities are integrated directly into the flagship Home walkthrough (/#workflow).
 * Preserve /features with a clean redirect so no existing links break.
 */
export default function FeaturesRedirectPage() {
  redirect("/#workflow");
}
