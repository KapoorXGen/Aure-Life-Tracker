"use client";

import { useEffect, useState } from "react";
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

import styles from "./Sidebar.module.css";

interface SidebarProps {
    isOpen: boolean;
    onToggle: () => void;
}

const Sidebar = ({ isOpen, onToggle }: SidebarProps) => {
    const pathname = usePathname();

    const [isMobile, setIsMobile] = useState(false);

    const userName = "Om Kapoor";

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
            if (event.key === "Escape") {
                onToggle();
            }
        };

        window.addEventListener("keydown", handleEscape);

        return () => {
            window.removeEventListener("keydown", handleEscape);
        };
    }, [isOpen, onToggle]);

    const handleNavigation = () => {
        if (isMobile && isOpen) {
            onToggle();
        }
    };

    const navigation = [
        {
            title: "OVERVIEW",
            items: [
                {
                    label: "Dashboard",
                    href: "/dashboard",
                    icon: LayoutDashboard,
                },
            ],
        },
        {
            title: "PRODUCTIVITY",
            items: [
                {
                    label: "Todo",
                    href: "/dashboard/todo",
                    icon: ListTodo,
                },
            ],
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
                {
                    label: "Workout",
                    href: "/dashboard/workout",
                    icon: Dumbbell,
                },
            ],
        },
        {
            title: "PLANNING & GROWTH",
            items: [
                {
                    label: "Goals",
                    href: "/dashboard/goals",
                    icon: Target,
                },
                {
                    label: "Studies",
                    href: "/dashboard/studies",
                    icon: BookOpen,
                },
            ],
        },
        {
            title: "MONEY",
            items: [
                {
                    label: "Finance",
                    href: "/dashboard/finance",
                    icon: Wallet,
                },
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
                {
                    label: "Settings",
                    href: "/dashboard/settings",
                    icon: Settings,
                },
            ],
        },
    ];

    return (
        <>
            {/* Mobile Backdrop */}
            {isMobile && isOpen && (
                <div
                    className={styles.backdrop}
                    onClick={onToggle}
                    aria-hidden="true"
                />
            )}
            {/* Sidebar */}
            <aside
                id="aure-sidebar"
                className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ""
                    }`}
                aria-hidden={!isOpen}
                inert={!isOpen}
            >
                {/* Sidebar Header */}
                <div className={styles.header}>
                    <h2 className={styles.logo}>AURE.</h2>
                </div>

                {/* Navigation */}
                <nav className={styles.navigation}>
                    {navigation.map((group) => (
                        <section
                            className={styles.navGroup}
                            key={group.title}
                        >
                            <h3 className={styles.groupTitle}>
                                {group.title}
                            </h3>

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
                                        className={`${styles.navItem} ${isActive ? styles.active : ""
                                            }`}
                                        onClick={handleNavigation}
                                        aria-current={
                                            isActive ? "page" : undefined
                                        }
                                    >
                                        <Icon className={styles.navIcon} />
                                        <span>{item.label}</span>
                                    </Link>
                                );
                            })}
                        </section>
                    ))}
                </nav>

                {/* User Profile */}
                <section
                    className={styles.profile}
                    tabIndex={0}
                >
                    <img
                        src="/images/profile.jpg"
                        alt="User profile"
                        className={styles.profileImage}
                    />

                    <span className={styles.profileName}>
                        {userName}
                    </span>
                </section>
            </aside>

            {/* Toggle Button */}
            <button
                type="button"
                className={`${styles.toggleButton} ${isOpen ? styles.isOpen : ""
                    }`}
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