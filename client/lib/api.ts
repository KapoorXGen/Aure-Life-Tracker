const API_BASE_URL =
  process.env.NODE_ENV === "production"
    ? "/api"
    : (
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"
      ).replace(/\/+$/, "");

export default API_BASE_URL;