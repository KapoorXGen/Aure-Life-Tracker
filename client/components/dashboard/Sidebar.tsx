"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  LayoutDashboard,
  ListTodo,
  Droplet,
  Utensils,
  Dumbbell,
  Target,
  Wallet,
  ChartNoAxesColumn,
  Settings,
  BookOpen,
} from "lucide-react";

import {
  getUserInitials,
  useCurrentUser,
} from "@/components/dashboard/CurrentUserContext";
import styles from "./Sidebar.module.css";

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
}

const dashboardRouteOrder = [
  "/dashboard",
  "/dashboard/profile",
  "/dashboard/todo",
  "/dashboard/water-intake",
  "/dashboard/nutrient-intake",
  "/dashboard/workout",
  "/dashboard/goals",
  "/dashboard/studies",
  "/dashboard/finance",
  "/dashboard/investments",
  "/dashboard/settings",
];

const getDashboardRouteIndex = (pathname: string) => {
  let routeIndex = -1;

  dashboardRouteOrder.forEach((route, index) => {
    if (pathname === route || pathname.startsWith(`${route}/`)) {
      routeIndex = index;
    }
  });

  return routeIndex;
};

const setDashboardNavigationDirection = (from: string, to: string) => {
  const fromIndex = getDashboardRouteIndex(from);
  const toIndex = getDashboardRouteIndex(to);

  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;

  document.documentElement.dataset.dashboardDirection =
    toIndex > fromIndex ? "down" : "up";
};

const Sidebar = ({ isOpen, onToggle }: SidebarProps) => {
  const pathname = usePathname();
  const [isMobile, setIsMobile] = useState(false);
  const [hasProfileImage, setHasProfileImage] = useState(true);
  const currentUser = useCurrentUser();
  const userName = currentUser?.fullName ?? "User";
  const userInitials = getUserInitials(userName);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 800px)");

    const handleScreenChange = () => {
      setIsMobile(mediaQuery.matches);
    };

    handleScreenChange();
    mediaQuery.addEventListener("change", handleScreenChange);

    return () => {
      mediaQuery.removeEventListener("change", handleScreenChange);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onToggle();
    };

    window.addEventListener("keydown", handleEscape);

    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onToggle]);

  useEffect(() => {
    const handlePopState = () => {
      setDashboardNavigationDirection(pathname, window.location.pathname);
    };

    window.addEventListener("popstate", handlePopState);

    return () => window.removeEventListener("popstate", handlePopState);
  }, [pathname]);

  const handleNavigation = (targetPath: string) => {
    setDashboardNavigationDirection(pathname, targetPath);

    if (isMobile && isOpen) onToggle();
  };

  const navigation = [
    {
      title: "OVERVIEW",
      items: [
        { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      ],
    },
    {
      title: "PRODUCTIVITY",
      items: [{ label: "Todo", href: "/dashboard/todo", icon: ListTodo }],
    },
    {
      title: "HEALTH & FITNESS",
      items: [
        {
          label: "Water Intake",
          href: "/dashboard/water-intake",
          icon: Droplet,
        },
        {
          label: "Nutrient Intake",
          href: "/dashboard/nutrient-intake",
          icon: Utensils,
        },
        { label: "Workout", href: "/dashboard/workout", icon: Dumbbell },
      ],
    },
    {
      title: "PLANNING & GROWTH",
      items: [
        { label: "Goals", href: "/dashboard/goals", icon: Target },
        { label: "Studies", href: "/dashboard/studies", icon: BookOpen },
      ],
    },
    {
      title: "MONEY",
      items: [
        { label: "Finance", href: "/dashboard/finance", icon: Wallet },
        {
          label: "Investments",
          href: "/dashboard/investments",
          icon: ChartNoAxesColumn,
        },
      ],
    },
    {
      title: "SETTINGS",
      items: [
        { label: "Settings", href: "/dashboard/settings", icon: Settings },
      ],
    },
  ];

  return (
    <>
      {isMobile && isOpen && (
        <div
          className={styles.backdrop}
          onClick={onToggle}
          aria-hidden="true"
        />
      )}

      <aside
        id="aure-sidebar"
        className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ""}`}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className={styles.header}>
          <h2 className={styles.logo}>AURE.</h2>
        </div>

        <nav className={styles.navigation}>
          {navigation.map((group) => (
            <section className={styles.navGroup} key={group.title}>
              <h3 className={styles.groupTitle}>{group.title}</h3>

              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" &&
                    pathname.startsWith(`${item.href}/`));

                return (
                  <Link
                    href={item.href}
                    key={item.href}
                    className={`${styles.navItem} ${isActive ? styles.active : ""}`}
                    onClick={() => handleNavigation(item.href)}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon className={styles.navIcon} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </section>
          ))}
        </nav>

        <Link
          href="/dashboard/profile"
          className={styles.profile}
          onClick={() => handleNavigation("/dashboard/profile")}
          aria-current={pathname === "/dashboard/profile" ? "page" : undefined}
        >
          {hasProfileImage ? (
            <Image
              src="/images/profile.jpg"
              alt={`${userName} profile`}
              width={32}
              height={32}
              className={styles.profileImage}
              onError={() => setHasProfileImage(false)}
            />
          ) : (
            <span className={styles.profileInitials} aria-hidden="true">
              {userInitials}
            </span>
          )}
          <span className={styles.profileName}>{userName}</span>
        </Link>
      </aside>

      <button
        type="button"
        className={`${styles.toggleButton} ${isOpen ? styles.isOpen : ""}`}
        onClick={onToggle}
        aria-label={isOpen ? "Close sidebar" : "Open sidebar"}
        aria-expanded={isOpen}
        aria-controls="aure-sidebar"
      >
        <span className={styles.line}></span>
        <span className={styles.line}></span>
      </button>
    </>
  );
};

export default Sidebar;