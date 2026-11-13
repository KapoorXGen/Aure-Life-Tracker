"use client";

import { useState } from "react";
import type { ReactNode } from "react";

import Sidebar from "@/components/dashboard/Sidebar";
import styles from "./layout.module.css";

interface DashboardLayoutProps {
    children: ReactNode;
}

const DashboardLayout = ({ children }: DashboardLayoutProps) => {
    const [isOpen, setIsOpen] = useState(false);

    const toggleSidebar = () => {
        setIsOpen((prev) => !prev);
    };

    return (
        <main className={styles.dashboardLayout}>
            <Sidebar
                isOpen={isOpen}
                onToggle={toggleSidebar}
            />

            <section className={styles.dashboardContent}>
                {children}
            </section>
        </main>
    );
};

export default DashboardLayout;