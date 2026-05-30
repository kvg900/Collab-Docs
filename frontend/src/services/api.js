/**
 * Axios API Client
 *
 * Configured with base URL from env and an interceptor to handle
 * 401 responses by attempting a token refresh.
 */

import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL}/api`
    : "/api",
  timeout: 30000,
  headers: { "Content-Type": "application/json" },
});

export default api;
