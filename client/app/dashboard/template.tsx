"use client";

import { ViewTransition } from "react";
import type { ReactNode } from "react";

import styles from "./layout.module.css";

interface DashboardTemplateProps {
    children: ReactNode;
}

const DashboardTemplate = ({ children }: DashboardTemplateProps) => {
    return (
        <ViewTransition
            enter="dashboard-page-enter"
            exit="dashboard-page-exit"
            default="none"
        >
            <div className={styles.dashboardPageSurface}>
                {children}
            </div>
        </ViewTransition>
    );
};

export default DashboardTemplate;