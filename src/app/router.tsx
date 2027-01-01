import { createBrowserRouter, Navigate, type RouteObject } from "react-router-dom";
import { LoginPage } from "../features/auth/pages/LoginPage";
import { RegisterPage } from "../features/auth/pages/RegisterPage";
import { LandingPage } from "../features/landing/pages/LandingPage";
import { DashboardPage } from "../features/dashboard/pages/DashboardPage";
import { SubscriptionsPage } from "../features/subscriptions/pages/SubscriptionsPage";
import { CardsPage } from "../features/cards/pages/CardsPage";
import { ProtectedRoute, PublicOnlyRoute } from "./ProtectedRoute";

export const routes: RouteObject[] = [
  { path: "/", element: <LandingPage /> },
  {
    path: "/login",
    element: (
      <PublicOnlyRoute>
        <LoginPage />
      </PublicOnlyRoute>
    ),
  },
  {
    path: "/register",
    element: (
      <PublicOnlyRoute>
        <RegisterPage />
      </PublicOnlyRoute>
    ),
  },
  {
    element: <ProtectedRoute />,
    children: [
      { path: "/dashboard", element: <DashboardPage /> },
      { path: "/subscriptions", element: <SubscriptionsPage /> },
      { path: "/cards", element: <CardsPage /> },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
];

export const router = createBrowserRouter(routes);
