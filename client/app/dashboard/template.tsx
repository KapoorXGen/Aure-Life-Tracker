import type { ReactNode } from "react";

import styles from "./layout.module.css";

interface DashboardTemplateProps {
    children: ReactNode;
}

const DashboardTemplate = ({ children }: DashboardTemplateProps) => {
    return <div className={styles.dashboardPageSurface}>{children}</div>;
};

export default DashboardTemplate;