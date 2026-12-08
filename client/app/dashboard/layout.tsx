"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";

import Sidebar from "@/components/dashboard/Sidebar";
import API_BASE_URL from "@/lib/api";
import styles from "./layout.module.css";

interface DashboardLayoutProps {
  children: ReactNode;
}

const DashboardLayout = ({ children }: DashboardLayoutProps) => {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    let isActive = true;

    const verifySession = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          credentials: "include",
          cache: "no-store",
        });

        if (response.status === 401) {
          router.replace("/auth/login");
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to verify your session.");
        }

        if (isActive) {
          setHasSession(true);
        }
      } catch (error) {
        console.error("Dashboard session check error:", error);

        if (isActive) {
          setSessionError(
            error instanceof Error
              ? error.message
              : "Unable to verify your session.",
          );
        }
      }
    };

    void verifySession();

    return () => {
      isActive = false;
    };
  }, [router]);

  const toggleSidebar = () => {
    setIsOpen((prev) => !prev);
  };

  if (sessionError) {
    return <p role="alert">{sessionError}</p>;
  }

  if (!hasSession) {
    return null;
  }

  return (
    <main className={styles.dashboardLayout}>
      <Sidebar isOpen={isOpen} onToggle={toggleSidebar} />

      <section className={styles.dashboardContent}>{children}</section>
    </main>
  );
};

export default DashboardLayout;