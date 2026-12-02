import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PortalLayout from '../components/PortalLayout';
import { CONTRACTOR_PROFILE } from '../data/mockData';
import {
  changePasswordOnBackend,
  fetchCurrentUserFromBackend,
  getAuthToken,
  setAuthToken,
  updateProfileOnBackend,
} from '../services/api';

export default function ProfilePage() {
  const navigate = useNavigate();

  const [phone, setPhone] = useState(CONTRACTOR_PROFILE.phone);
  const [address, setAddress] = useState(CONTRACTOR_PROFILE.address);
  const [companyName, setCompanyName] = useState(CONTRACTOR_PROFILE.companyName);
  const [contractorCode, setContractorCode] = useState(CONTRACTOR_PROFILE.contractorId);
  const [editOpen, setEditOpen] = useState(false);
  const [editPhone, setEditPhone] = useState(phone);
  const [editAddress, setEditAddress] = useState(address);

  useEffect(() => {
    if (!getAuthToken()) return;
    fetchCurrentUserFromBackend()
      .then(({ user }) => {
        if (user.phone) setPhone(String(user.phone));
        if (user.address) setAddress(String(user.address));
        if (user.companyName || user.name) {
          setCompanyName(String(user.companyName || user.name));
        }
        if (user.code) setContractorCode(String(user.code));
      })
      .catch(() => {
        // Keep fallback profile
      });
  }, []);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwFeedback, setPwFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const [prefs, setPrefs] = useState({
    assignments: true,
    completed: true,
    rejected: true,
    overdue: true,
  });

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPw || newPw.length < 8 || newPw !== confirmPw) {
      setPwFeedback({
        text: 'Enter your current password and ensure the new passwords match (at least 8 characters).',
        isError: true,
      });
      return;
    }

    if (getAuthToken()) {
      try {
        const res = await changePasswordOnBackend(currentPw, newPw);
        setPwFeedback({ text: res.message || 'Password updated successfully.', isError: false });
        setCurrentPw('');
        setNewPw('');
        setConfirmPw('');
        return;
      } catch (err) {
        setPwFeedback({ text: (err as Error).message, isError: true });
        return;
      }
    }

    setPwFeedback({ text: 'Password updated successfully (preview mode).', isError: false });
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
  };

  return (
    <PortalLayout pageTitle="Profile & Settings">
      <main className="flex-1 p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
        <section className="flex flex-col gap-0.5">
          <h1 className="text-[28px] leading-[36px] font-semibold text-on-surface tracking-tight">
            Profile &amp; Settings
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Manage your contractor account and company information.
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Company Profile Card */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-outline-variant">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <span className="text-[22px] font-semibold">{CONTRACTOR_PROFILE.initials}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-[16px] font-semibold text-on-surface">
                        {companyName}
                      </h2>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-[12px] font-medium text-on-success-container">
                        Active
                      </span>
                    </div>
                    <span className="text-[12px] text-on-surface-variant tabular-nums">
                      Contractor ID: {contractorCode}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditPhone(phone);
                    setEditAddress(address);
                    setEditOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low cursor-pointer text-[14px] font-semibold"
                >
                  <span className="material-symbols-outlined text-lg text-on-surface-variant">
                    edit
                  </span>
                  <span>Edit Profile</span>
                </button>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">Company Name</dt>
                  <dd className="text-[14px] text-on-surface">{CONTRACTOR_PROFILE.companyName}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">
                    Contractor ID
                  </dt>
                  <dd className="text-[14px] text-on-surface tabular-nums">
                    {CONTRACTOR_PROFILE.contractorId}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">
                    Registered Email
                  </dt>
                  <dd className="text-[14px] text-on-surface">{CONTRACTOR_PROFILE.email}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">
                    Contact Number
                  </dt>
                  <dd className="text-[14px] text-on-surface tabular-nums">{phone}</dd>
                </div>
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <dt className="text-[12px] font-medium text-on-surface-variant">
                    Company Address
                  </dt>
                  <dd className="text-[14px] text-on-surface">{address}</dd>
                </div>
              </dl>
            </section>

            {/* Change Password Card */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1 pb-3 border-b border-outline-variant">
                <h2 className="text-[16px] font-semibold text-on-surface">Change Password</h2>
                <p className="text-[12px] text-on-surface-variant">
                  Update your portal password regularly to keep your contractor account secure.
                </p>
              </div>

              <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-4" noValidate>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-medium text-on-surface">Current Password</span>
                  <input
                    type="password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface placeholder:text-outline focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[13px] font-medium text-on-surface">New Password</span>
                    <input
                      type="password"
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface placeholder:text-outline focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[13px] font-medium text-on-surface">
                      Confirm New Password
                    </span>
                    <input
                      type="password"
                      value={confirmPw}
                      onChange={(e) => setConfirmPw(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface placeholder:text-outline focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
                    />
                  </label>
                </div>

                {pwFeedback && (
                  <p
                    role="status"
                    className={`text-[12px] font-medium ${
                      pwFeedback.isError ? 'text-error' : 'text-success'
                    }`}
                  >
                    {pwFeedback.text}
                  </p>
                )}

                <div className="pt-1">
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-action text-on-action hover:bg-action-hover cursor-pointer text-[14px] font-semibold"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            {/* Account Information */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-4">
              <div className="pb-3 border-b border-outline-variant">
                <h2 className="text-[16px] font-semibold text-on-surface">Account Information</h2>
              </div>

              <dl className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-on-surface-variant">Account Email</dt>
                  <dd className="text-[12px] text-on-surface">{CONTRACTOR_PROFILE.email}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-on-surface-variant">Account Role</dt>
                  <dd className="px-2.5 py-0.5 rounded bg-info-container text-[12px] font-medium text-on-info-container">
                    {CONTRACTOR_PROFILE.role}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-on-surface-variant">
                    Account Created
                  </dt>
                  <dd className="text-[12px] text-on-surface tabular-nums">
                    {CONTRACTOR_PROFILE.createdAt}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[12px] font-medium text-on-surface-variant">Last Login</dt>
                  <dd className="text-[12px] text-on-surface tabular-nums">
                    {CONTRACTOR_PROFILE.lastLogin}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Notification Preferences */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1 pb-3 border-b border-outline-variant">
                <h2 className="text-[16px] font-semibold text-on-surface">
                  Notification Preferences
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  Choose which email and portal alerts you receive.
                </p>
              </div>

              <div className="flex flex-col divide-y divide-outline-variant">
                {[
                  {
                    key: 'assignments' as const,
                    label: 'RFI assignment and status updates',
                  },
                  {
                    key: 'completed' as const,
                    label: 'Inspection completed notifications',
                  },
                  { key: 'rejected' as const, label: 'RFI rejection notifications' },
                  { key: 'overdue' as const, label: 'Overdue inspection notifications' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-[14px] text-on-surface">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={prefs[item.key]}
                      onChange={(e) =>
                        setPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }
                      className="h-4 w-4 accent-action cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </section>

            {/* Account Actions */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-2">
              <h2 className="text-[16px] font-semibold text-on-surface pb-2 border-b border-outline-variant">
                Account Actions
              </h2>

              <button
                type="button"
                onClick={() => alert('SiteInspect Contractor Support: support@siteinspect.eng')}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-surface cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-xl text-on-surface-variant">
                    support_agent
                  </span>
                  <span className="text-[13px] font-medium text-on-surface">Help &amp; Support</span>
                </div>
                <span className="material-symbols-outlined text-lg text-on-surface-variant">
                  chevron_right
                </span>
              </button>

              <button
                type="button"
                onClick={() => alert('SiteInspect Contractor Privacy Policy v2.4.1')}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-surface cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-xl text-on-surface-variant">
                    policy
                  </span>
                  <span className="text-[13px] font-medium text-on-surface">Privacy Policy</span>
                </div>
                <span className="material-symbols-outlined text-lg text-on-surface-variant">
                  chevron_right
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthToken(null);
                  navigate('/login');
                }}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-error-container/40 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-xl text-error">logout</span>
                  <span className="text-[13px] font-medium text-error">Logout</span>
                </div>
                <span className="material-symbols-outlined text-lg text-error">chevron_right</span>
              </button>
            </section>
          </div>
        </div>

        <footer className="pt-4 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2 text-on-surface-variant">
          <span className="text-[12px] font-medium tabular-nums">
            SiteInspect Contractor Portal · v2.4.1
          </span>
          <span className="text-[12px]">© 2026 SiteInspect. All rights reserved.</span>
        </footer>
      </main>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl max-w-md w-full p-6 flex flex-col gap-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <h3 className="text-[16px] font-semibold text-on-surface">Edit Company Profile</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>
            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-on-surface">Contact Number</span>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-action focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-on-surface">Company Address</span>
                <textarea
                  rows={2}
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-action focus:outline-none"
                />
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-medium text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (getAuthToken()) {
                    try {
                      await updateProfileOnBackend({ phone: editPhone, address: editAddress });
                    } catch {
                      // fallback to local state
                    }
                  }
                  setPhone(editPhone);
                  setAddress(editAddress);
                  setEditOpen(false);
                }}
                className="px-5 py-2 rounded-lg bg-action text-[13px] font-medium text-on-action hover:bg-action-hover cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
