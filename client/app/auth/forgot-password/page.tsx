"use client";

// React hooks and form event type
import { useRef, useState } from "react";
import type { FormEvent } from "react";

// Next.js and icon imports
import Link from "next/link";
import { Mail } from "lucide-react";

// UI components
import EmailInput from "@/components/ui/EmailInput";
import ImageTrail from "@/components/ImageTrail/ImageTrail";

// GSAP animation imports
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";

// API utilities
import API_BASE_URL from "@/lib/api";
import { reportApiFailure } from "@/lib/apiErrors";

// Component styles
import styles from "./ForgotPassword.module.css";

// Register GSAP plugins used in this component
gsap.registerPlugin(useGSAP, SplitText);

// Description displayed below the page heading
const forgotPasswordDescription =
  "Don't worry! Enter your registered email address and we'll help you reset your password.";

const ForgotPassword = () => {
  // Reference used to target the description for animation
  const forgotPasswordDescriptionRef = useRef<HTMLParagraphElement>(null);

  // Reveal the description line by line when the component loads
  useGSAP(
    () => {
      if (!forgotPasswordDescriptionRef.current) return;

      const split = SplitText.create(forgotPasswordDescriptionRef.current, {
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
      scope: forgotPasswordDescriptionRef,
    },
  );

  // Store the email entered by the user
  const [email, setEmail] = useState("");

  // Store form error and success messages
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Update the email and clear previous form feedback
  const handleEmailChange = (value: string) => {
    setEmail(value);

    if (formError) {
      setFormError("");
    }

    if (successMessage) {
      setSuccessMessage("");
    }
  };

  // Validate the email and request a password reset link
  const handleForgotPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Check whether the email field is empty
    if (!email.trim()) {
      setFormError("Email is required");
      return;
    }

    // Check whether the email follows a valid format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError("Please enter a valid email address");
      return;
    }

    // Clear any feedback from the previous submission
    setFormError("");
    setSuccessMessage("");

    try {
      // Send the password reset request to the backend
      const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
        }),
      });

      const data = await response.json();

      // Handle unsuccessful API responses
      if (!response.ok) {
        throw new Error(
          data.message || `Reset-link request failed (${response.status}).`,
        );
      }

      // Display a generic message to avoid revealing account existence
      setSuccessMessage(
        "If an account exists with this email, you will receive a password reset link.",
      );
    } catch (error) {
      // Report the error using the shared API error handler
      setFormError(
        reportApiFailure(
          "Password reset-link request failed",
          error,
          "Unable to process your request right now. Please try again.",
        ),
      );
    }
  };

  return (
    <main className={styles.main}>
      <ImageTrail />

      {/* Introduction section */}
      <section className={styles.forgotPasswordIntro}>
        <div className={styles.forgotPasswordIntroContent}>
          <h1 className={styles.forgotPasswordTitle}>Forgot Password?</h1>

          <p
            className={styles.forgotPasswordDescription}
            ref={forgotPasswordDescriptionRef}
          >
            {forgotPasswordDescription}
          </p>
        </div>
      </section>

      {/* Password reset form section */}
      <section className={styles.forgotPasswordFormSection}>
        <form
          className={styles.forgotPasswordForm}
          onSubmit={handleForgotPassword}
          noValidate
        >
          {/* Email input field */}
          <EmailInput
            id="forgot-password-email"
            label="Email"
            placeholder="Enter your registered email"
            icon={Mail}
            value={email}
            onChange={handleEmailChange}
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
          <button type="submit" className={styles.forgotPasswordButton}>
            Send Reset Link
          </button>
        </form>

        {/* Navigation back to the login page */}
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

export default ForgotPassword;