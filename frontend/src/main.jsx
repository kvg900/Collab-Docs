// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import App from "./App";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            fontFamily: "'DM Sans', sans-serif",
            fontSize: "14px",
            background: "#2A2319",
            color: "#F7F6F3",
            borderRadius: "8px",
          },
          success: { iconTheme: { primary: "#3E7844", secondary: "#F7F6F3" } },
          error: { iconTheme: { primary: "#C0392B", secondary: "#F7F6F3" } },
        }}
      />
    </BrowserRouter>
  </React.StrictMode>
);
