import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { CONTRACTOR_PROFILE } from '../data/mockData';
import {
  type BackendAuditLog,
  fetchAuditLogsFromBackend,
  getAuthToken,
  setAuthToken,
} from '../services/api';

interface PortalLayoutProps {
  pageTitle: string;
  children: React.ReactNode;
}

interface NotificationItem {
  id: string;
  rfiCode?: string;
  title: string;
  desc: string;
  isError?: boolean;
}

const FALLBACK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-0417',
    rfiCode: 'RFI-2026-0417',
    title: 'RFI-2026-0417 Approved',
    desc: 'Resident Engineer cleared WMM Layer.',
  },
  {
    id: 'notif-0416',
    rfiCode: 'RFI-2026-0416',
    title: 'RFI-2026-0416 Rejected',
    desc: 'Field density below 98% MDD threshold.',
    isError: true,
  },
];

function mapAuditLogToNotification(log: BackendAuditLog, idx: number): NotificationItem | null {
  const id = String(log._id || `${log.action}-${log.createdAt}-${idx}`);
  const timeStr = log.createdAt ? new Date(log.createdAt).toLocaleString() : '';
  const code = (log as { rfiCode?: string }).rfiCode;

  if (log.action === 'INSPECTION_SYNCED') {
    const decision = String(log.newValue || 'Inspected');
    return {
      id,
      rfiCode: code,
      title: `${code || 'RFI'} ${decision}`,
      desc: `${log.actorName} • ${timeStr}`,
      isError: decision === 'Rejected',
    };
  }
  if (log.action === 'CONFLICT_RESOLVED') {
    return {
      id,
      rfiCode: code,
      title: `${code || 'RFI'} Conflict Resolved`,
      desc: `Status: ${String(log.newValue || '')} • ${timeStr}`,
      isError: String(log.newValue) === 'Rejected',
    };
  }
  if (
    log.action === 'RFI_CREATED_AND_SUBMITTED' ||
    log.action === 'RFI_SUBMITTED' ||
    log.action === 'RFI_RESUBMITTED' ||
    log.action === 'RFI_EDITED' ||
    log.action === 'RFI_LOCKED_FOR_INSPECTION'
  ) {
    const labelMap: Record<string, string> = {
      RFI_CREATED_AND_SUBMITTED: 'Submitted',
      RFI_SUBMITTED: 'Submitted',
      RFI_RESUBMITTED: 'Resubmitted',
      RFI_EDITED: 'Updated',
      RFI_LOCKED_FOR_INSPECTION: 'Inspection Started',
    };
    return {
      id,
      rfiCode: code,
      title: `${code || 'RFI'} ${labelMap[log.action] || log.action}`,
      desc: `${log.actorName} • ${timeStr}`,
    };
  }
  return null;
}

const READ_NOTIFS_KEY = 'siteinspect_read_notifications';

function loadReadNotificationIds(): string[] {
  try {
    const raw = localStorage.getItem(READ_NOTIFS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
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
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    getAuthToken() ? [] : FALLBACK_NOTIFICATIONS
  );
  const [readIds, setReadIds] = useState<string[]>(loadReadNotificationIds);

  const loadLiveNotifications = useCallback(() => {
    if (!getAuthToken()) return;
    fetchAuditLogsFromBackend()
      .then(({ logs }) => {
        const mapped = logs
          .map(mapAuditLogToNotification)
          .filter((item): item is NotificationItem => item !== null)
          .slice(0, 15);
        setNotifications(mapped);
      })
      .catch(() => {
        // Keep currently loaded notifications if offline
      });
  }, []);

  useEffect(() => {
    loadLiveNotifications();
    const onFocus = () => loadLiveNotifications();
    window.addEventListener('focus', onFocus);
    const poll = window.setInterval(loadLiveNotifications, 15000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(poll);
    };
  }, [loadLiveNotifications]);

  const unreadNotifications = notifications.filter((n) => !readIds.includes(n.id));

  const markNotificationsRead = (ids: string[]) => {
    const next = Array.from(new Set([...readIds, ...ids]));
    setReadIds(next);
    try {
      localStorage.setItem(READ_NOTIFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-surface">
      {/* Left Sidebar Navigation — sticky to viewport height so Logout is always visible */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 lg:sticky lg:top-0 lg:h-screen bg-primary text-on-primary justify-between p-6">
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
            onClick={handleLogout}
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
          <aside className="relative z-10 w-72 max-w-[85vw] h-full overflow-y-auto bg-primary text-on-primary flex flex-col justify-between p-6">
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
              onClick={handleLogout}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded text-primary-90 hover:bg-primary-20 hover:text-on-primary cursor-pointer"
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
        <header className="bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex items-center justify-between gap-3 relative">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 shrink-0 rounded border border-outline-variant text-on-surface"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="text-[18px] sm:text-[22px] leading-[24px] sm:leading-[28px] font-semibold text-on-surface tracking-tight truncate">
                {pageTitle}
              </h1>
              <p className="text-[12px] sm:text-[14px] text-on-surface-variant truncate">
                Welcome back, {CONTRACTOR_PROFILE.companyName}.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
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
                {unreadNotifications.length > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-action" />
                )}
              </button>

              {showNotifs && (
                <div className="fixed inset-x-4 top-16 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-80 max-h-[70vh] overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg p-4 z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-outline-variant">
                    <span className="text-[14px] font-semibold text-on-surface">
                      Notifications
                    </span>
                    <div className="flex items-center gap-3">
                      {unreadNotifications.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            markNotificationsRead(unreadNotifications.map((n) => n.id))
                          }
                          className="text-[12px] text-action hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowNotifs(false)}
                        className="text-[12px] text-on-surface-variant hover:underline cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  {unreadNotifications.length === 0 ? (
                    <p className="py-5 text-center text-[13px] text-on-surface-variant">
                      No unread notifications.
                    </p>
                  ) : (
                    <div className="divide-y divide-outline-variant text-[13px]">
                      {unreadNotifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            markNotificationsRead([item.id]);
                            setShowNotifs(false);
                            if (item.rfiCode) {
                              navigate(`/rfis/${item.rfiCode}`);
                            }
                          }}
                          className="w-full text-left py-2.5 hover:bg-surface px-1 rounded transition-colors cursor-pointer"
                        >
                          <p
                            className={`font-semibold ${
                              item.isError ? 'text-error' : 'text-on-surface'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-on-surface-variant text-[12px]">{item.desc}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Contractor Profile / Avatar */}
            <Link
              to="/profile"
              className="flex items-center gap-3 pl-0 sm:pl-3 sm:border-l border-outline-variant hover:opacity-90"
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
