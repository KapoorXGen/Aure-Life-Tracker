import type { ReactNode } from "react";

interface DashboardTemplateProps {
    children: ReactNode;
}

const DashboardTemplate = ({ children }: DashboardTemplateProps) => {
    return (
        <>
            {children}
        </>
    );
};

export default DashboardTemplate;