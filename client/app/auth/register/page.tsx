"use client";

// React hooks and form event type
import { useRef, useState } from "react";
import type { FormEvent } from "react";

// Next.js navigation components
import Link from "next/link";
import { useRouter } from "next/navigation";

// Icons
import { UserRound, Mail, Lock } from "lucide-react";

// UI components
import EmailInput from "@/components/ui/EmailInput";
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
import styles from "./Register.module.css";

// Register GSAP plugins used in this component
gsap.registerPlugin(useGSAP, SplitText);

const Register = () => {
  const router = useRouter();

  // Reference used to target the description for animation
  const registerDescriptionRef = useRef<HTMLParagraphElement>(null);

  // Reveal the description line by line when the component loads
  useGSAP(
    () => {
      if (!registerDescriptionRef.current) return;

      const split = SplitText.create(registerDescriptionRef.current, {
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
      scope: registerDescriptionRef,
    },
  );

  // Store the user's registration details
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);

  // Store form validation and API error messages
  const [formError, setFormError] = useState("");

  // Update the full name and clear any previous error
  const handleFullNameChange = (value: string) => {
    setFullName(value);

    if (formError) {
      setFormError("");
    }
  };

  // Update the email and clear any previous error
  const handleEmailChange = (value: string) => {
    setEmail(value);

    if (formError) {
      setFormError("");
    }
  };

  // Update the password and clear any previous error
  const handlePasswordChange = (value: string) => {
    setPassword(value);

    if (formError) {
      setFormError("");
    }
  };

  // Update the confirmation password and clear any previous error
  const handleConfirmPasswordChange = (value: string) => {
    setConfirmPassword(value);

    if (formError) {
      setFormError("");
    }
  };

  // Validate registration details and submit the registration request
  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Check whether the full name field is empty
    if (!fullName.trim()) {
      setFormError("Full name is required");
      return;
    }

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

    // Check whether the password field is empty
    if (!password.trim()) {
      setFormError("Password is required");
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setFormError("Password must be between 8 and 128 characters.");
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

    // Clear any previous form error
    setFormError("");
    if (submitInFlightRef.current) return;

    submitInFlightRef.current = true;
    setIsSubmitting(true);

    try {
      // Send the registration details to the backend
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          confirmPassword,
        }),
      });

      const data: {
        success?: boolean;
        message?: unknown;
        user?: { id?: unknown };
      } = await response.json();

      // Handle unsuccessful registration responses
      if (!response.ok || data.success !== true) {
        throw new Error(
          (typeof data.message === "string" && data.message) ||
            `Registration request failed (${response.status}).`,
        );
      }

      if (typeof data.user?.id !== "string" || !data.user.id) {
        throw new Error(
          "The registration response was incomplete. Please try again.",
        );
      }

      // Redirect to the dashboard after successful registration
      router.replace("/dashboard");
    } catch (error) {
      // Display a readable error message if registration fails
      setFormError(
        reportApiFailure(
          "Registration failed",
          error,
          "Unable to create your account. Please check your details and try again.",
        ),
      );
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <main className={styles.main}>
      {/* Background image trail animation */}
      <ImageTrail />

      {/* Registration introduction section */}
      <section className={styles.registerIntro}>
        <div className={styles.registerIntroContent}>
          <h1 className={styles.registerTitle}>Create Account</h1>

          <p
            className={styles.registerDescription}
            ref={registerDescriptionRef}
          >
            Create your account to get started and enjoy our services.
          </p>
        </div>
      </section>

      {/* Registration form section */}
      <section className={styles.registerFormSection}>
        <form
          className={styles.registerForm}
          onSubmit={handleRegister}
          noValidate
        >
          {/* Full name input field */}
          <div className={styles.fullNameInput}>
            <label htmlFor="register-name">Full Name</label>

            <div>
              <UserRound aria-hidden="true" />

              <input
                type="text"
                id="register-name"
                name="fullName"
                placeholder="Enter your full name"
                value={fullName}
                onChange={(event) => handleFullNameChange(event.target.value)}
              />
            </div>
          </div>

          {/* Email input field */}
          <EmailInput
            id="register-email"
            label="Email"
            placeholder="Enter your email"
            icon={Mail}
            value={email}
            onChange={handleEmailChange}
          />

          {/* Password input field */}
          <PasswordInput
            id="register-password"
            label="Password"
            placeholder="Enter your password"
            icon={Lock}
            value={password}
            onChange={handlePasswordChange}
          />

          {/* Confirm password input field */}
          <PasswordInput
            id="confirm-password"
            label="Confirm Password"
            placeholder="Confirm your password"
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

          {/* Submit the registration form */}
          <button
            type="submit"
            className={styles.registerButton}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        {/* Navigation to the login page */}
        <p className={styles.loginText}>
          Already have an account?{" "}
          <Link href="/auth/login" className={styles.loginLink}>
            Log in
          </Link>
        </p>
      </section>
    </main>
  );
};

export default Register;