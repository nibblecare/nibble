import { redirect } from "next/navigation";

/**
 * The dedicated /log page is gone — food search is now an inline sheet
 * triggered from the dashboard. Anyone landing here (bookmarks, old links)
 * gets bounced to /dashboard.
 */
export default function LogPage() {
  redirect("/dashboard");
}
