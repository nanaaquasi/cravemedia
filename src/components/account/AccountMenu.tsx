"use client";
import { shelfEdit } from "@/lib/theme";
import { enabled as trackingEnabled } from "@/lib/tracking";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  LibraryBig,
  Settings,
  UploadCloud,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useSession } from "@/context/SessionContext";
import { useDiary } from "@/components/tracking/Diary";
import { SettingsContent } from "@/app/settings/SettingsContent";
import { PushNotificationToggle } from "@/components/PushNotificationToggle";

function Row({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
}) {
  return (
    <Link href={href}>
      <Icon size={19} />
      {label}
      <ChevronRight size={16} />
    </Link>
  );
}
export function AccountMenu() {
  const { user, isLoading } = useSession();
  const { active } = useDiary();
  const name = String(
    user?.full_name || user?.email?.split("@")[0] || "Your profile",
  );
  return (
    <main className="account-menu">
      <h1 className="text-3xl font-bold">Menu</h1>
      {isLoading ? (
        <p role="status">Loading account…</p>
      ) : (
        <Link
          className="account-id"
          href={user ? "/profile" : "/login?next=%2Fmenu"}
        >
          <span>{user ? name.slice(0, 1).toUpperCase() : <UserRound />}</span>
          <div>
            <strong>{user ? name : "Sign in"}</strong>
            <small>
              {user
                ? "View profile and stats"
                : "Access your profile and saved lists"}
            </small>
          </div>
          <ChevronRight size={20} />
        </Link>
      )}
      <nav aria-label="Menu shortcuts">
        {trackingEnabled && <Row href={active ? "/library" : "/login?next=%2Flibrary"} label={shelfEdit?"CraveShelf":"Library"} icon={LibraryBig} />}
        <Row href="/calendar" label="Release calendar" icon={CalendarDays} />
        <Row href="/import" label="Import Cravelists" icon={UploadCloud} />
        <Row href="/settings" label="Settings" icon={Settings} />
      </nav>
      {user && (
        <>
          <PushNotificationToggle />
          <SettingsContent />
        </>
      )}
      <footer>
        <Link href="/privacy">Privacy policy</Link>
        <Link href="/terms">Terms of use</Link>
      </footer>
    </main>
  );
}
