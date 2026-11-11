import type { ReactNode } from "react";

import Sidebar from "@/components/dashboard/Sidebar";
import styles from "./layout.module.css";

interface DashboardLayoutProps {
    children: ReactNode;
}

const DashboardLayout = ({ children }: DashboardLayoutProps) => {
    return (
        <main className={styles.dashboardLayout}>
            <Sidebar />

            <section className={styles.dashboardContent}>
                {children}
            </section>
        </main>
    );
};

export default DashboardLayout;