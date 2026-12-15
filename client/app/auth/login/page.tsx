"use client";

// React hooks and form event type
import { useRef, useState } from "react";
import type { FormEvent } from "react";

// Next.js navigation components
import Link from "next/link";
import { useRouter } from "next/navigation";

// Icons
import { Lock, Mail } from "lucide-react";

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
import styles from "./Login.module.css";

// Register GSAP plugins used in this component
gsap.registerPlugin(useGSAP, SplitText);

// Description displayed below the login heading
const loginDescription =
  "Log in to your account to continue and access your services.";

const Login = () => {
  const router = useRouter();

  // Reference used to target the description for animation
  const loginDescriptionRef = useRef<HTMLParagraphElement>(null);

  // Reveal the description line by line when the component loads
  useGSAP(
    () => {
      if (!loginDescriptionRef.current) return;

      const split = SplitText.create([loginDescriptionRef.current], {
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
      scope: loginDescriptionRef,
    },
  );

  // Store the user's login credentials
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Store form validation and API error messages
  const [formError, setFormError] = useState("");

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

  // Validate credentials and submit the login request
  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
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

    // Check whether the password field is empty
    if (!password.trim()) {
      setFormError("Password is required");
      return;
    }

    // Clear any previous form error
    setFormError("");

    try {
      // Send the login credentials to the backend
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();

      // Handle unsuccessful login responses
      if (!response.ok) {
        throw new Error(
          data.message || `Login request failed (${response.status}).`,
        );
      }

      // Redirect to the dashboard after successful login
      router.replace("/dashboard");
    } catch (error) {
      // Display a readable error message if login fails
      setFormError(
        reportApiFailure(
          "Login failed",
          error,
          "Unable to sign in. Check your email and password, then try again.",
        ),
      );
    }
  };

  return (
    <main className={styles.main}>
      <ImageTrail />

      {/* Login introduction section */}
      <section className={styles.loginIntro}>
        <div className={styles.loginIntroContent}>
          <h1 className={styles.loginTitle}>Welcome Back!</h1>

          <p className={styles.loginDescription} ref={loginDescriptionRef}>
            {loginDescription}
          </p>
        </div>
      </section>

      {/* Login form section */}
      <section className={styles.loginFormSection}>
        <form className={styles.loginForm} onSubmit={handleLogin} noValidate>
          {/* Email input field */}
          <EmailInput
            id="login-email"
            label="Email"
            placeholder="Enter your email"
            icon={Mail}
            value={email}
            onChange={handleEmailChange}
          />

          {/* Password input field */}
          <PasswordInput
            id="login-password"
            label="Password"
            placeholder="Enter your password"
            icon={Lock}
            value={password}
            onChange={handlePasswordChange}
          />

          {/* Navigation to the password reset page */}
          <div className={styles.forgotPasswordWrapper}>
            <Link
              href="/auth/forgot-password"
              className={styles.forgotPasswordLink}
            >
              Forgot Password?
            </Link>
          </div>

          {/* Display validation or API errors */}
          {formError && (
            <p className={styles.formError} role="alert">
              {formError}
            </p>
          )}

          {/* Submit the login form */}
          <button type="submit" className={styles.loginButton}>
            Log In
          </button>
        </form>

        {/* Navigation to the registration page */}
        <p className={styles.signupText}>
          Don’t have an account?{" "}
          <Link href="/auth/register" className={styles.signupLink}>
            Sign up
          </Link>
        </p>
      </section>
    </main>
  );
};

export default Login;