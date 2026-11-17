"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  ClipboardCheck,
  ExternalLink,
  FileBarChart,
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Mail,
  Megaphone,
  ShieldAlert,
  Star,
  UserCog,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { FirebaseConfigBanner } from "@/components/firebase/firebase-config-banner";
import { useAdminAuth } from "@/lib/admin-auth-context";
import type { AdminModule } from "@/lib/admin/modules";
import {
  ADMIN_MODULE_VIEWED_EVENT,
  countPendingDealers,
  countPendingDeletions,
  countPendingSubmissions,
  countUnseenFacebookLeads,
  countUnseenInquiries,
  countUnseenNewsletter,
  countUnseenUsers,
  ensureAdminModuleBaselines,
  getAdminModuleLastViewedAt,
  type AdminBadgeModule,
} from "@/lib/admin/unseen-badges";
import { isFirebaseConfigured } from "@/lib/firebase/client";
import { whenFirebaseUserReady } from "@/lib/firebase/when-auth-ready";
import { subscribeDeletionRequests, type DeletionRequest } from "@/lib/firestore/deletion";
import { subscribeFacebookLeads } from "@/lib/firestore/facebook-leads";
import type { FacebookLead } from "@/lib/facebook-leads";
import { subscribeNewsletterSignups, type NewsletterSignup } from "@/lib/firestore/inquiries";
import { useMockStore } from "@/lib/mock-store-context";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  module: AdminModule | "staff";
  badgeModule?: AdminBadgeModule;
};

const navItems: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" },
  {
    href: "/admin/submissions",
    label: "Submissions",
    icon: ClipboardCheck,
    module: "submissions",
    badgeModule: "submissions",
  },
  { href: "/admin/properties", label: "Properties", icon: Building2, module: "properties" },
  { href: "/admin/featured", label: "Featured", icon: Star, module: "featured" },
  {
    href: "/admin/developers",
    label: "Dealers",
    icon: Handshake,
    module: "dealers",
    badgeModule: "dealers",
  },
  {
    href: "/admin/inquiries",
    label: "Inquiries",
    icon: MessageSquare,
    module: "inquiries",
    badgeModule: "inquiries",
  },
  {
    href: "/admin/facebook-leads",
    label: "Facebook Leads",
    icon: Megaphone,
    module: "facebookLeads",
    badgeModule: "facebookLeads",
  },
  { href: "/admin/newsletter", label: "Newsletter", icon: Mail, module: "newsletter", badgeModule: "newsletter" },
  { href: "/admin/team", label: "Team", icon: UsersRound, module: "team" },
  { href: "/admin/users", label: "Users", icon: Users, module: "users", badgeModule: "users" },
  { href: "/admin/deletion-requests", label: "Deletion", icon: ShieldAlert, module: "deletion", badgeModule: "deletion" },
  { href: "/admin/reports", label: "Reports", icon: FileBarChart, module: "reports" },
  { href: "/admin/staff", label: "Staff", icon: UserCog, module: "staff" },
];

function AdminBrand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/admin/dashboard" className="flex items-center gap-3">
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-full",
          "ring-1 ring-[#D4AF37]/45",
          "shadow-[0_0_18px_-4px_rgba(212,175,55,0.45)]",
          compact ? "h-9 w-9" : "h-10 w-10",
        )}
      >
        <Image
          src="/logo.webp"
          alt="Bharwana Estates"
          width={compact ? 36 : 42}
          height={compact ? 36 : 42}
          className={cn(
            "object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]",
            compact ? "h-9 w-9" : "h-10 w-10",
          )}
        />
      </span>
      <div className="min-w-0">
        <p className="font-serif text-[13px] font-semibold uppercase tracking-[0.14em] text-[#D4AF37]">
          Bharwana Admin
        </p>
        <p className="mt-0.5 truncate text-[9px] font-medium uppercase tracking-[0.18em] text-[#D4AF37]/80">
          Bharwana Estates Developers
        </p>
      </div>
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { properties, inquiries, users, developers } = useMockStore();
  const { hasModule, isSuperAdmin, admin } = useAdminAuth();
  const [viewTick, setViewTick] = useState(0);
  const [newsletterSignups, setNewsletterSignups] = useState<NewsletterSignup[]>([]);
  const [deletionRequests, setDeletionRequests] = useState<DeletionRequest[]>([]);
  const [facebookLeads, setFacebookLeads] = useState<FacebookLead[]>([]);

  useEffect(() => {
    if (!admin?.uid) return;
    ensureAdminModuleBaselines(admin.uid);
    setViewTick((tick) => tick + 1);
  }, [admin?.uid]);

  useEffect(() => {
    const onViewed = () => setViewTick((tick) => tick + 1);
    window.addEventListener(ADMIN_MODULE_VIEWED_EVENT, onViewed);
    return () => window.removeEventListener(ADMIN_MODULE_VIEWED_EVENT, onViewed);
  }, []);

  useEffect(() => {
    if (!admin?.uid || !isFirebaseConfigured()) {
      setNewsletterSignups([]);
      setDeletionRequests([]);
      setFacebookLeads([]);
      return;
    }
    const stop = whenFirebaseUserReady(() => {
      let active = true;
      const unsubs: Array<(() => void) | undefined> = [];

      if (isSuperAdmin || hasModule("newsletter")) {
        unsubs.push(
          subscribeNewsletterSignups(
            (next) => {
              if (!active) return;
              setNewsletterSignups(next);
            },
            (error) => console.error("Newsletter badge subscription failed", error),
          ) ?? undefined,
        );
      } else {
        setNewsletterSignups([]);
      }

      if (isSuperAdmin || hasModule("deletion")) {
        unsubs.push(
          subscribeDeletionRequests(
            (next) => {
              if (!active) return;
              setDeletionRequests(next);
            },
            (error) => console.error("Deletion badge subscription failed", error),
          ) ?? undefined,
        );
      } else {
        setDeletionRequests([]);
      }

      if (isSuperAdmin || hasModule("facebookLeads")) {
        unsubs.push(
          subscribeFacebookLeads(
            (next) => {
              if (!active) return;
              setFacebookLeads(next);
            },
            (error) => console.error("Facebook leads badge subscription failed", error),
          ) ?? undefined,
        );
      } else {
        setFacebookLeads([]);
      }

      return () => {
        active = false;
        unsubs.forEach((u) => u?.());
      };
    });
    return () => stop();
  }, [admin?.uid, hasModule, isSuperAdmin]);

  const badgeCounts = useMemo(() => {
    void viewTick;
    const uid = admin?.uid;
    if (!uid) {
      return {
        submissions: 0,
        inquiries: 0,
        facebookLeads: 0,
        users: 0,
        dealers: 0,
        newsletter: 0,
        deletion: 0,
      };
    }
    return {
      submissions: countPendingSubmissions(properties),
      inquiries: countUnseenInquiries(inquiries, getAdminModuleLastViewedAt(uid, "inquiries")),
      facebookLeads: countUnseenFacebookLeads(
        facebookLeads,
        getAdminModuleLastViewedAt(uid, "facebookLeads"),
      ),
      users: countUnseenUsers(users, getAdminModuleLastViewedAt(uid, "users")),
      dealers: countPendingDealers(developers),
      newsletter: countUnseenNewsletter(
        newsletterSignups,
        getAdminModuleLastViewedAt(uid, "newsletter"),
      ),
      deletion: countPendingDeletions(deletionRequests),
    };
  }, [
    admin?.uid,
    properties,
    inquiries,
    users,
    developers,
    newsletterSignups,
    deletionRequests,
    facebookLeads,
    viewTick,
  ]);

  const visible = useMemo(() => {
    return navItems.filter((item) => {
      if (item.module === "staff") return isSuperAdmin;
      return hasModule(item.module);
    });
  }, [hasModule, isSuperAdmin]);

  return (
    <nav className="flex flex-col gap-0.5">
      {visible.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const count = item.badgeModule ? badgeCounts[item.badgeModule] : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "border border-[#D4AF37]/40 bg-[#1F5A3F] text-[#F1EBD9] shadow-[inset_0_0_0_1px_rgba(212,175,55,0.08)]"
                : "border border-transparent text-[#F1EBD9] hover:bg-[#1F5A3F]/70 hover:text-[#D4AF37]",
            )}
          >
            <item.icon
              className={cn(
                "h-4 w-4 shrink-0 transition-colors",
                active ? "text-[#D4AF37]" : "text-[#F1EBD9] group-hover:text-[#D4AF37]",
              )}
              strokeWidth={1.6}
            />
            <span className="flex-1 tracking-wide">{item.label}</span>
            {count > 0 ? (
              <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D4AF37] px-1.5 text-[10px] font-semibold text-[#0A2E1F]">
                {count > 99 ? "99+" : count}
              </span>
            ) : null}
          </Link>
        );
      })}
      {admin?.adminRole === "staff" && visible.length === 0 ? (
        <p className="px-3 py-2 text-xs text-[#F1EBD9]/70">No modules assigned.</p>
      ) : null}
    </nav>
  );
}

function SidebarFooter({
  onViewWebsite,
  onSignOut,
}: {
  onViewWebsite: () => void;
  onSignOut: () => void;
}) {
  const { admin } = useAdminAuth();

  return (
    <div className="space-y-3 border-t border-[rgba(201,162,75,0.15)] p-4">
      <div className="flex items-center gap-3">
        <Avatar className="h-9 w-9 ring-1 ring-[#D4AF37]/50">
          <AvatarImage src={admin?.avatarUrl} />
          <AvatarFallback className="bg-[#D4AF37]/20 text-xs font-semibold text-[#D4AF37]">
            {admin?.fullName?.slice(0, 2).toUpperCase() ?? "BA"}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-[#D4AF37]">
            {admin?.fullName ?? "Bharwana Admin"}
          </p>
          <p className="truncate text-xs text-[#F1EBD9]/70">{admin?.email}</p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="w-full justify-start gap-2 border-[#D4AF37]/50 bg-transparent text-[#D4AF37] hover:border-[#D4AF37] hover:bg-[#D4AF37]/10 hover:text-[#D4AF37]"
        onClick={onViewWebsite}
      >
        <ExternalLink className="h-3.5 w-3.5" />
        View website
      </Button>
      <button
        type="button"
        onClick={onSignOut}
        className="flex w-full items-center gap-2 px-1 py-1.5 text-sm text-[#D4AF37] transition hover:text-[#E0B84F]"
      >
        <LogOut className="h-3.5 w-3.5" />
        Sign out
      </button>
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { logout } = useAdminAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function handleSignOut() {
    logout();
    router.replace("/admin/login");
  }

  function handleViewWebsite() {
    router.push("/");
  }

  return (
    <div className="admin-shell min-h-screen bg-[#F8F7F4] font-normal text-forest antialiased [font-synthesis:none]">
      <FirebaseConfigBanner />
      <div className="flex min-h-screen">
        {/*
          Fixed (not sticky): Radix Select RemoveScroll sets body overflow:hidden +
          position:relative, which unsticks sticky sidebars mid-page and makes the
          nav appear scrolled to Reports/Staff. Fixed + own overflow is immune.
        */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[17.5rem] flex-col bg-[var(--admin-sidebar-bg)] text-[#F1EBD9] lg:flex">
          <div className="flex h-dvh max-h-dvh flex-col">
            <div className="shrink-0 border-b border-[rgba(201,162,75,0.15)] px-5 py-5">
              <AdminBrand />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4">
              <NavLinks />
            </div>
            <div className="shrink-0">
              <SidebarFooter onViewWebsite={handleViewWebsite} onSignOut={handleSignOut} />
            </div>
          </div>
        </aside>
        <div className="hidden w-[17.5rem] shrink-0 lg:block" aria-hidden />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between bg-[var(--admin-sidebar-bg)] px-4 py-3 text-[#F1EBD9] lg:hidden">
            <AdminBrand compact />
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Open menu"
                  className="border-[#D4AF37]/40 bg-transparent text-[#D4AF37] hover:bg-[#D4AF37]/10 hover:text-[#D4AF37]"
                >
                  {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="admin-shell flex h-full w-[min(280px,100vw)] flex-col border-r-0 bg-[var(--admin-sidebar-bg)] p-0 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] text-[#F1EBD9] [&>button]:text-[#D4AF37] [&>button]:hover:text-[#D4AF37]"
              >
                <SheetHeader className="shrink-0 border-b border-[rgba(201,162,75,0.15)] px-5 py-4 text-left">
                  <SheetTitle className="sr-only">Admin navigation</SheetTitle>
                  <AdminBrand />
                </SheetHeader>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4">
                  <NavLinks onNavigate={() => setOpen(false)} />
                </div>
                <div className="shrink-0">
                  <SidebarFooter
                    onViewWebsite={() => {
                      setOpen(false);
                      handleViewWebsite();
                    }}
                    onSignOut={() => {
                      setOpen(false);
                      handleSignOut();
                    }}
                  />
                </div>
              </SheetContent>
            </Sheet>
          </header>
          <main className="flex-1 px-4 py-6 text-forest sm:px-6 lg:px-8 [&_th]:text-forest/70 [&_.text-muted-foreground]:text-forest/60">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
