"use client";

import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { ReferralCard } from "@/components/ReferralCard";
import { RedeemCard } from "@/components/RedeemCard";
import { ShareCard } from "@/components/ShareCard";
import { useUser } from "@/lib/hooks";

export default function SharingPage() {
  return (
    <SettingsSubPage
      title="Sharing & referrals"
      subtitle="Invite friends, co-parents, and earn Pro"
    >
      <Body />
    </SettingsSubPage>
  );
}

function Body() {
  const user = useUser();
  if (!user) return null;
  return (
    <>
      <RedeemCard user={user} />
      <ReferralCard user={user} />
      <ShareCard user={user} />
    </>
  );
}
