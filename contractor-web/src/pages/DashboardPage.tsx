import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PortalLayout from '../components/PortalLayout';
import type { ContractorRFI } from '../data/mockData';
import {
  type ContractorDashboardMetrics,
  fetchContractorDashboardFromBackend,
  getAuthToken,
} from '../services/api';

interface DashboardPageProps {
  rfis: ContractorRFI[];
  onRefreshRFIs?: () => void;
}

export default function DashboardPage({ rfis, onRefreshRFIs }: DashboardPageProps) {
  const navigate = useNavigate();
  const recentRfis = rfis.slice(0, 4);
  const [serverMetrics, setServerMetrics] = useState<ContractorDashboardMetrics | null>(null);

  const loadMetrics = () => {
    if (!getAuthToken()) return;
    fetchContractorDashboardFromBackend()
      .then(setServerMetrics)
      .catch(() => {
        // Keep derived metrics when backend is offline
      });
  };

  useEffect(() => {
    onRefreshRFIs?.();
    loadMetrics();
  }, [rfis.length]);

  const metrics: ContractorDashboardMetrics = serverMetrics ?? {
    total: rfis.length,
    pending: rfis.filter((r) => r.status === 'Submitted' || r.status === 'Inspected').length,
    approved: rfis.filter((r) => r.status === 'Approved').length,
    rejected: rfis.filter((r) => r.status === 'Rejected').length,
    overdue: rfis.filter((r) => r.status === 'Overdue').length,
  };
  const approvalPct =
    metrics.total > 0 ? ((metrics.approved / metrics.total) * 100).toFixed(1) : '0.0';

  const statusPill = (status: ContractorRFI['status']) => {
    switch (status) {
      case 'Approved':
        return 'bg-success-container text-on-success-container';
      case 'Rejected':
      case 'Overdue':
        return 'bg-error-container text-on-error-container';
      case 'Submitted':
        return 'bg-info-container text-on-info-container';
      default:
        return 'bg-warning-container text-on-warning-container';
    }
  };

  return (
    <PortalLayout pageTitle="Dashboard">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-6 max-w-7xl w-full mx-auto">
        {/* Quick Actions Bar */}
        <section
          aria-label="Quick actions"
          className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4"
        >
          <div className="flex flex-col">
            <h2 className="text-[16px] font-semibold text-on-surface">RFI Overview</h2>
            <p className="text-[12px] text-on-surface-variant">
              Active highway packages: NH-44 Widening &amp; Bypass Corridor
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                onRefreshRFIs?.();
                loadMetrics();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer text-[13px] sm:text-[14px] font-semibold"
              title="Refresh live RFI statuses"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                refresh
              </span>
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/my-rfis')}
              className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer text-[13px] sm:text-[14px] font-semibold"
            >
              View All RFIs
            </button>

            <button
              type="button"
              onClick={() => navigate('/create-rfi')}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-action text-on-action hover:bg-action-hover transition-colors cursor-pointer text-[14px] font-semibold"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                add
              </span>
              <span>Create New RFI</span>
            </button>
          </div>
        </section>

        {/* Dashboard Statistics: 4 KPI Cards */}
        <section
          aria-label="Dashboard statistics"
          className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 items-stretch"
        >
          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 sm:p-5 flex items-start justify-between gap-2 sm:gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[12px] sm:text-[13px] font-medium text-on-surface-variant">Total RFIs</span>
              <span className="text-[22px] leading-[28px] sm:text-[28px] sm:leading-[36px] font-semibold text-on-surface tabular-nums">
                {metrics.total}
              </span>
              <span className="text-[11px] sm:text-[12px] text-on-surface-variant">Submitted across 3 packages</span>
            </div>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-info-container text-on-info-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-lg sm:text-xl" aria-hidden="true">
                assignment
              </span>
            </div>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 sm:p-5 flex items-start justify-between gap-2 sm:gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[12px] sm:text-[13px] font-medium text-on-surface-variant">
                Pending Inspection
              </span>
              <span className="text-[22px] leading-[28px] sm:text-[28px] sm:leading-[36px] font-semibold text-warning tabular-nums">
                {metrics.pending}
              </span>
              <span className="text-[11px] sm:text-[12px] text-on-surface-variant">
                {metrics.overdue > 0 ? `${metrics.overdue} overdue alerts` : 'Awaiting site engineer review'}
              </span>
            </div>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-lg sm:text-xl" aria-hidden="true">
                schedule
              </span>
            </div>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 sm:p-5 flex items-start justify-between gap-2 sm:gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[12px] sm:text-[13px] font-medium text-on-surface-variant">Approved</span>
              <span className="text-[22px] leading-[28px] sm:text-[28px] sm:leading-[36px] font-semibold text-success tabular-nums">
                {metrics.approved}
              </span>
              <span className="text-[11px] sm:text-[12px] text-on-surface-variant">
                {approvalPct}% approval rate
              </span>
            </div>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-success-container text-on-success-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-lg sm:text-xl" aria-hidden="true">
                check_circle
              </span>
            </div>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 sm:p-5 flex items-start justify-between gap-2 sm:gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[12px] sm:text-[13px] font-medium text-on-surface-variant">Rejected</span>
              <span className="text-[22px] leading-[28px] sm:text-[28px] sm:leading-[36px] font-semibold text-error tabular-nums">
                {metrics.rejected}
              </span>
              <span className="text-[11px] sm:text-[12px] text-on-surface-variant">
                Requires contractor rework
              </span>
            </div>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-error-container text-on-error-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-lg sm:text-xl" aria-hidden="true">
                cancel
              </span>
            </div>
          </article>
        </section>

        {/* Recent RFI Activity Table */}
        <section
          aria-label="Recent RFI Activity"
          className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden"
        >
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-outline-variant flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <h2 className="text-[16px] font-semibold text-on-surface">Recent RFI Activity</h2>
              <p className="text-[12px] text-on-surface-variant">
                Latest inspection requests with chainage boundaries and section lengths
              </p>
            </div>
            <Link
              to="/my-rfis"
              className="text-[13px] font-medium text-action hover:text-action-hover whitespace-nowrap shrink-0"
            >
              View All
            </Link>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-outline-variant">
            {recentRfis.map((rfi) => (
              <div key={rfi.id} className="p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-primary tabular-nums">
                    {rfi.id}
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${statusPill(
                      rfi.status
                    )}`}
                  >
                    {rfi.status}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 text-[12px]">
                  <span className="font-medium text-on-surface">{rfi.packageName}</span>
                  <span className="text-on-surface-variant">{rfi.layer}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-on-surface-variant tabular-nums bg-surface rounded-lg px-3 py-2">
                  <span>
                    {rfi.startChainage} → {rfi.endChainage} ({rfi.lengthMetres} m)
                  </span>
                  <span>{rfi.submittedDate}</span>
                </div>
                <div className="flex justify-end">
                  <Link
                    to={`/rfis/${rfi.id}`}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-action hover:text-action-hover"
                  >
                    <span>View Details</span>
                    <span className="material-symbols-outlined text-base" aria-hidden="true">
                      arrow_forward
                    </span>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface border-b border-outline-variant">
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    RFI ID
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Package Name
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Layer
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Inspection Location
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Section Length
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Submission Date
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Status
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider text-right whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {recentRfis.map((rfi) => (
                  <tr key={rfi.id} className="hover:bg-surface/60 transition-colors">
                    <td className="px-3 py-3.5 text-[12px] font-medium text-primary tabular-nums whitespace-nowrap">
                      {rfi.id}
                    </td>
                    <td className="px-3 py-3.5 text-[12px] text-on-surface whitespace-nowrap">
                      {rfi.packageName}
                    </td>
                    <td className="px-3 py-3.5 text-[12px] text-on-surface-variant">
                      {rfi.layer}
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="flex flex-col">
                        <span className="text-[12px] text-on-surface tabular-nums whitespace-nowrap">
                          Start: {rfi.startChainage} ({rfi.startKm})
                        </span>
                        <span className="text-[12px] text-on-surface-variant tabular-nums whitespace-nowrap">
                          End: {rfi.endChainage} ({rfi.endKm})
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-[12px] font-medium text-on-surface tabular-nums whitespace-nowrap">
                      {rfi.lengthMetres} metres
                    </td>
                    <td className="px-3 py-3.5 text-[12px] text-on-surface-variant tabular-nums whitespace-nowrap">
                      {rfi.submittedDate}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-medium ${statusPill(
                          rfi.status
                        )}`}
                      >
                        {rfi.status}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right whitespace-nowrap">
                      <Link
                        to={`/rfis/${rfi.id}`}
                        className="text-[12px] font-medium text-action hover:text-action-hover"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Additional Information: 3-Column Operational Panels */}
        <section
          aria-label="Operational highlights"
          className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch"
        >
          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold text-on-surface">Recently Updated RFIs</h3>
              <span className="material-symbols-outlined text-lg text-on-surface-variant">
                history
              </span>
            </div>
            <div className="flex flex-col divide-y divide-outline-variant">
              <div className="py-2.5 first:pt-0 flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-[13px] font-medium text-primary tabular-nums">
                    RFI-2026-0417
                  </span>
                  <span className="text-[12px] text-on-surface-variant">
                    Approved by Resident Engineer
                  </span>
                </div>
                <span className="text-[12px] text-on-surface-variant whitespace-nowrap">2h ago</span>
              </div>
              <div className="py-2.5 last:pb-0 flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-[13px] font-medium text-primary tabular-nums">
                    RFI-2026-0418
                  </span>
                  <span className="text-[12px] text-on-surface-variant">
                    Lab compaction report attached
                  </span>
                </div>
                <span className="text-[12px] text-on-surface-variant whitespace-nowrap">5h ago</span>
              </div>
            </div>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold text-on-surface">Pending Inspections</h3>
              <span className="material-symbols-outlined text-lg text-warning">pending_actions</span>
            </div>
            <div className="flex flex-col divide-y divide-outline-variant">
              <div className="py-2.5 first:pt-0 flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-[13px] font-medium text-on-surface tabular-nums">
                    RFI-2026-0418
                  </span>
                  <span className="text-[12px] text-on-surface-variant tabular-nums">
                    2+000 to 2+500 · Er. R. Kulkarni
                  </span>
                </div>
                <span className="text-[12px] font-medium text-warning whitespace-nowrap">
                  Today, 14:30
                </span>
              </div>
              <div className="py-2.5 last:pb-0 flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-[13px] font-medium text-on-surface tabular-nums">
                    RFI-2026-0414
                  </span>
                  <span className="text-[12px] text-on-surface-variant tabular-nums">
                    5+100 to 5+450 · Er. M. Deshmukh
                  </span>
                </div>
                <span className="text-[12px] font-medium text-warning whitespace-nowrap">
                  Tomorrow, 09:00
                </span>
              </div>
            </div>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold text-on-surface">
                Rejected RFIs Requiring Correction
              </h3>
              <span className="material-symbols-outlined text-lg text-error shrink-0">error</span>
            </div>
            <div className="flex flex-col divide-y divide-outline-variant">
              <div className="py-2.5 first:pt-0 flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-[13px] font-medium text-error tabular-nums">
                    RFI-2026-0416 · GSB Layer
                  </span>
                  <span className="text-[12px] text-on-surface-variant">
                    Field density below 98% MDD threshold
                  </span>
                </div>
                <Link
                  to="/rfis/RFI-2026-0416"
                  className="text-[12px] font-medium text-action hover:text-action-hover whitespace-nowrap"
                >
                  Revise
                </Link>
              </div>
              <div className="py-2.5 last:pb-0 flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-[13px] font-medium text-error tabular-nums">
                    RFI-2026-0409 · Subgrade
                  </span>
                  <span className="text-[12px] text-on-surface-variant">
                    Missing camber level survey sheet
                  </span>
                </div>
                <Link
                  to="/create-rfi"
                  className="text-[12px] font-medium text-action hover:text-action-hover whitespace-nowrap"
                >
                  Revise
                </Link>
              </div>
            </div>
          </article>
        </section>
      </main>
    </PortalLayout>
  );
}
