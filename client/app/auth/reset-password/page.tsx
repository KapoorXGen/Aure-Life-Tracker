"use client";

// React hooks, Suspense and form event type
import { Suspense, useRef, useState } from "react";
import type { FormEvent } from "react";

// Next.js navigation components
import Link from "next/link";
import { useSearchParams } from "next/navigation";

// Icons
import { Lock } from "lucide-react";

// UI components
import PasswordInput from "@/components/ui/PasswordInput";
import ImageTrail from "@/components/ImageTrail/ImageTrail";

// GSAP animation imports
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";

// API utilities
import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";

// Component styles
import styles from "./ResetPassword.module.css";

// Register GSAP plugins used in this component
gsap.registerPlugin(useGSAP, SplitText);

// Description displayed below the page heading
const resetPasswordDescription =
  "Create a new password for your account. Make sure it is secure and easy for you to remember.";

const ResetPassword = () => {
  // Reference used to target the description for animation
  const resetPasswordDescriptionRef = useRef<HTMLParagraphElement>(null);

  // Read the reset token from the URL query parameters
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  // Store the new password and its confirmation
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Store form error and success messages
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Reveal the description line by line when the component loads
  useGSAP(
    () => {
      if (!resetPasswordDescriptionRef.current) return;

      const split = SplitText.create(resetPasswordDescriptionRef.current, {
        type: "lines",
        mask: "lines",
        linesClass: "line",
      });

      // Set the initial position of each line
      gsap.set(split.lines, {
        yPercent: 100,
      });

      // Animate each line into its visible position
      gsap.to(split.lines, {
        yPercent: 0,
        duration: 0.8,
        stagger: 0.15,
        ease: "power3.out",
        delay: 1.5,
      });
    },
    {
      scope: resetPasswordDescriptionRef,
    },
  );

  // Update the new password and clear previous feedback
  const handlePasswordChange = (value: string) => {
    setPassword(value);

    if (formError) {
      setFormError("");
    }

    if (successMessage) {
      setSuccessMessage("");
    }
  };

  // Update the confirmation password and clear previous feedback
  const handleConfirmPasswordChange = (value: string) => {
    setConfirmPassword(value);

    if (formError) {
      setFormError("");
    }

    if (successMessage) {
      setSuccessMessage("");
    }
  };

  // Validate passwords and submit the reset request
  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Check whether the reset token is available
    if (!token) {
      setFormError("Invalid or missing reset link.");
      return;
    }

    // Check whether the new password field is empty
    if (!password.trim()) {
      setFormError("Password is required");
      return;
    }

    // Check whether the confirmation password field is empty
    if (!confirmPassword.trim()) {
      setFormError("Please confirm your password");
      return;
    }

    // Ensure both password fields contain the same value
    if (password !== confirmPassword) {
      setFormError("Passwords do not match");
      return;
    }

    // Clear previous form feedback
    setFormError("");
    setSuccessMessage("");

    try {
      // Send the new password and reset token to the backend
      const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token,
          newPassword: password,
          confirmPassword,
        }),
      });

      const data = await response.json();

      // Handle unsuccessful password reset responses
      if (!response.ok) {
        throw new Error(
          data.message || `Password reset failed (${response.status}).`,
        );
      }

      // Display a confirmation message after a successful reset
      setSuccessMessage("Your password has been reset successfully.");
    } catch (error) {
      // Display a readable error message if the reset fails
      setFormError(
        reportApiFailure(
          "Password reset failed",
          error,
          "Unable to reset your password. Please try again.",
        ),
      );
    }
  };

  return (
    <main className={styles.main}>
      {/* Background image trail animation */}
      <ImageTrail />

      {/* Password reset introduction section */}
      <section className={styles.resetPasswordIntro}>
        <div className={styles.resetPasswordIntroContent}>
          <h1 className={styles.resetPasswordTitle}>Reset Password</h1>

          <p
            className={styles.resetPasswordDescription}
            ref={resetPasswordDescriptionRef}
          >
            {resetPasswordDescription}
          </p>
        </div>
      </section>

      {/* Password reset form section */}
      <section className={styles.resetPasswordFormSection}>
        <form
          className={styles.resetPasswordForm}
          onSubmit={handleResetPassword}
          noValidate
        >
          {/* New password input field */}
          <PasswordInput
            id="reset-password"
            label="New Password"
            placeholder="Enter your new password"
            icon={Lock}
            value={password}
            onChange={handlePasswordChange}
          />

          {/* Confirm password input field */}
          <PasswordInput
            id="confirm-reset-password"
            label="Confirm Password"
            placeholder="Confirm your new password"
            icon={Lock}
            value={confirmPassword}
            onChange={handleConfirmPasswordChange}
          />

          {/* Display validation or API errors */}
          {formError && (
            <p className={styles.formError} role="alert">
              {formError}
            </p>
          )}

          {/* Display the password reset confirmation message */}
          {successMessage && (
            <p className={styles.successMessage} role="status">
              {successMessage}
            </p>
          )}

          {/* Submit the password reset request */}
          <button type="submit" className={styles.resetPasswordButton}>
            Reset Password
          </button>
        </form>

        {/* Navigation to the login page */}
        <p className={styles.loginText}>
          Remember your password?{" "}
          <Link href="/auth/login" className={styles.loginLink}>
            Log in
          </Link>
        </p>
      </section>
    </main>
  );
};

// Wrap the page in Suspense because useSearchParams reads URL parameters
const ResetPasswordPage = () => (
  <Suspense fallback={<main className={styles.main} aria-busy="true" />}>
    <ResetPassword />
  </Suspense>
);

export default ResetPasswordPage;