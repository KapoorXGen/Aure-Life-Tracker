"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Lenis from "lenis";

import Sidebar from "@/components/dashboard/Sidebar";
import {
  CurrentUserContext,
  type CurrentUser,
} from "@/components/dashboard/CurrentUserContext";
import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";
import styles from "./layout.module.css";

interface DashboardLayoutProps {
  children: ReactNode;
}

const DashboardLayout = ({ children }: DashboardLayoutProps) => {
  const pathname = usePathname();
  const isWorkoutRoute = pathname.startsWith("/dashboard/workout");
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [sessionError, setSessionError] = useState("");
  const dashboardContentRef = useRef<HTMLElement | null>(null);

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

        const data: { user?: CurrentUser } = await response.json();

        if (!data.user) {
          throw new Error("Unable to load your account details.");
        }

        if (isActive) {
          setCurrentUser(data.user);
          setHasSession(true);
        }
      } catch (error) {
        if (isActive) {
          setSessionError(
            reportApiFailure(
              "Dashboard session check failed",
              error,
              "Unable to verify your session. Please refresh the page.",
            ),
          );
        }
      }
    };

    void verifySession();

    return () => {
      isActive = false;
    };
  }, [router]);

  useEffect(() => {
    if (
      !hasSession ||
      isWorkoutRoute ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const wrapper = dashboardContentRef.current;
    const content = wrapper?.firstElementChild;
    if (!wrapper || !(content instanceof HTMLElement)) return;

    const lenis = new Lenis({
      wrapper,
      content,
      eventsTarget: wrapper,
      autoRaf: true,
      smoothWheel: true,
      allowNestedScroll: true,
      lerp: 0.1,
    });

    return () => lenis.destroy();
  }, [hasSession, isWorkoutRoute]);

  const toggleSidebar = () => {
    setIsOpen((prev) => !prev);
  };

  if (sessionError) {
    return <p role="alert">{sessionError}</p>;
  }

  if (!hasSession || !currentUser) {
    return null;
  }

  return (
    <CurrentUserContext.Provider
      value={{
        user: currentUser,
        updateUser: (user) => setCurrentUser(user),
      }}
    >
      <main
        className={`${styles.dashboardLayout} ${isWorkoutRoute ? styles.workoutLayout : ""}`}
      >
        <Sidebar isOpen={isOpen} onToggle={toggleSidebar} />

        <section
          ref={dashboardContentRef}
          className={`${styles.dashboardContent} ${isWorkoutRoute ? styles.workoutContent : ""}`}
        >
          {children}
        </section>
      </main>
    </CurrentUserContext.Provider>
  );
};

export default DashboardLayout;