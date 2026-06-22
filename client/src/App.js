import React from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import Layout from "./components/Layout";
import AdminLayout from "./pages/admin/AdminLayout";
import Login from "./components/auth/Login";
import Register from "./components/auth/Register";
import VerifyEmail from "./components/auth/VerifyEmail";
import ForgotPassword from "./components/auth/ForgotPassword";
import ResetPassword from "./components/auth/ResetPassword";
import Home from "./pages/Home";
import Convert from "./pages/Convert";
import Transfer from "./pages/Transfer";
import Bills from "./pages/Bills";
import Rates from "./pages/Rates";
import Transactions from "./pages/Transactions";
import Support from "./pages/Support";
import FundWallet from "./pages/FundWallet";
import Profile from "./pages/Profile";
import About from "./pages/About";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminTransactions from "./pages/admin/AdminTransactions";
import AdminFeedback from "./pages/admin/AdminFeedback";

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          {/* Public auth routes */}
          <Route path="/login"           element={<Login />} />
          <Route path="/register"        element={<Register />} />
          <Route path="/verify-email"    element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password"  element={<ResetPassword />} />

          {/* User app routes */}
          <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route index element={<Home />} />
            <Route path="convert"      element={<Convert />} />
            <Route path="transfer"     element={<Transfer />} />
            <Route path="bills"        element={<Bills />} />
            <Route path="rates"        element={<Rates />} />
            <Route path="transactions" element={<Transactions />} />
            <Route path="support"      element={<Support />} />
            <Route path="fund-wallet"  element={<FundWallet />} />
            <Route path="profile"      element={<Profile />} />
            <Route path="about"        element={<About />} />
          </Route>

          {/* Admin routes */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="users"        element={<AdminUsers />} />
            <Route path="transactions" element={<AdminTransactions />} />
            <Route path="feedback"     element={<AdminFeedback />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}
