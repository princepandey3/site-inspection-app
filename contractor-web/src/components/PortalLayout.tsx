import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { CONTRACTOR_PROFILE } from '../data/mockData';

interface PortalLayoutProps {
  pageTitle: string;
  children: React.ReactNode;
}

export function BrandMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 19L8.5 5H10.5L8 19H4Z" fill="currentColor" />
      <path d="M16 19L13.5 5H15.5L20 19H16Z" fill="currentColor" />
      <path d="M11.25 7H12.75V10H11.25V7Z" fill="#2563EB" />
      <path d="M11.1 12H12.9V15.5H11.1V12Z" fill="#2563EB" />
      <path d="M11 17.5H13V19H11V17.5Z" fill="#2563EB" />
    </svg>
  );
}

const NAV_ITEMS = [
  { to: '/dashboard', icon: 'dashboard', label: 'Dashboard' },
  { to: '/create-rfi', icon: 'add_circle', label: 'Create New RFI' },
  { to: '/my-rfis', icon: 'assignment', label: 'My RFIs' },
  { to: '/profile', icon: 'settings', label: 'Profile & Settings' },
];

export default function PortalLayout({ pageTitle, children }: PortalLayoutProps) {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);

  return (
    <div className="min-h-screen flex bg-surface">
      {/* Left Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 min-h-screen bg-primary text-on-primary justify-between p-6">
        <div className="flex flex-col gap-8">
          {/* Brand Logo */}
          <Link to="/dashboard" className="flex items-center gap-3 px-2 pt-1">
            <div className="w-9 h-9 rounded bg-surface-container-lowest/10 border border-on-primary/20 flex items-center justify-center shrink-0">
              <BrandMark className="w-5 h-5 text-on-primary" />
            </div>
            <div className="flex flex-col">
              <span className="text-[16px] font-semibold text-on-primary tracking-tight leading-6">
                SiteInspect
              </span>
              <span className="text-[12px] font-medium text-primary-90 leading-4">
                Contractor Portal
              </span>
            </div>
          </Link>

          {/* Primary Navigation Links */}
          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded transition-colors ${
                    isActive
                      ? 'bg-action text-on-action font-semibold'
                      : 'text-primary-90 hover:bg-primary-20 hover:text-on-primary font-medium'
                  }`
                }
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="text-[13px]">{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Bottom Logout Link */}
        <div className="pt-4 border-t border-on-primary/15">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded text-primary-90 hover:bg-primary-20 hover:text-on-primary transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">
              logout
            </span>
            <span className="text-[13px] font-medium">Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-surface/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-primary text-on-primary flex flex-col justify-between p-6">
            <div className="flex flex-col gap-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded bg-surface-container-lowest/10 border border-on-primary/20 flex items-center justify-center">
                    <BrandMark className="w-5 h-5 text-on-primary" />
                  </div>
                  <span className="text-[16px] font-semibold">SiteInspect</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-primary-90 hover:text-on-primary"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <nav className="flex flex-col gap-1">
                {NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-2.5 rounded transition-colors ${
                        isActive
                          ? 'bg-action text-on-action font-semibold'
                          : 'text-primary-90 hover:bg-primary-20 hover:text-on-primary'
                      }`
                    }
                  >
                    <span className="material-symbols-outlined text-xl">{item.icon}</span>
                    <span className="text-[13px]">{item.label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded text-primary-90 hover:bg-primary-20 hover:text-on-primary"
            >
              <span className="material-symbols-outlined text-xl">logout</span>
              <span className="text-[13px] font-medium">Logout</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="bg-surface-container-lowest border-b border-outline-variant px-6 lg:px-8 py-4 flex items-center justify-between gap-4 relative">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-outline-variant text-on-surface"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <div className="flex flex-col">
              <h1 className="text-[22px] leading-[28px] font-semibold text-on-surface tracking-tight">
                {pageTitle}
              </h1>
              <p className="text-[14px] text-on-surface-variant">
                Welcome back, {CONTRACTOR_PROFILE.companyName}.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Online Status Indicator */}
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-success-container">
              <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
              <span className="text-[12px] font-medium text-on-success-container">Online</span>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label="View notifications"
                onClick={() => setShowNotifs((v) => !v)}
                className="relative inline-flex items-center justify-center w-10 h-10 rounded border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">
                  notifications
                </span>
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-action" />
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg p-4 z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-outline-variant">
                    <span className="text-[14px] font-semibold text-on-surface">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNotifs(false)}
                      className="text-[12px] text-action hover:underline cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="divide-y divide-outline-variant text-[13px]">
                    <div className="py-2.5">
                      <p className="font-semibold text-on-surface">RFI-2026-0417 Approved</p>
                      <p className="text-on-surface-variant text-[12px]">
                        Resident Engineer cleared WMM Layer.
                      </p>
                    </div>
                    <div className="py-2.5">
                      <p className="font-semibold text-error">RFI-2026-0416 Rejected</p>
                      <p className="text-on-surface-variant text-[12px]">
                        Field density below 98% MDD threshold.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Contractor Profile / Avatar */}
            <Link
              to="/profile"
              className="flex items-center gap-3 pl-3 border-l border-outline-variant hover:opacity-90"
            >
              <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                <span className="text-[13px] font-medium text-on-primary">
                  {CONTRACTOR_PROFILE.initials}
                </span>
              </div>
              <div className="hidden md:flex flex-col">
                <span className="text-[13px] font-medium text-on-surface">
                  {CONTRACTOR_PROFILE.companyName}
                </span>
                <span className="text-[12px] text-on-surface-variant">
                  Contractor ID: {CONTRACTOR_PROFILE.contractorId}
                </span>
              </div>
            </Link>
          </div>
        </header>

        {/* Main Content */}
        {children}
      </div>
    </div>
  );
}
