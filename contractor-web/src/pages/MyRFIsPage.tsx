import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PortalLayout from '../components/PortalLayout';
import type { ContractorRFI, ContractorRFIStatus } from '../data/mockData';

interface MyRFIsPageProps {
  rfis: ContractorRFI[];
  onRefreshRFIs?: () => void;
}

const STATUS_TABS: Array<'all' | ContractorRFIStatus> = [
  'all',
  'Draft',
  'Submitted',
  'Inspected',
  'Approved',
  'Rejected',
  'Overdue',
];

export default function MyRFIsPage({ rfis, onRefreshRFIs }: MyRFIsPageProps) {
  useEffect(() => {
    onRefreshRFIs?.();
  }, [onRefreshRFIs]);

  const [search, setSearch] = useState('');
  const [pkgFilter, setPkgFilter] = useState('all');
  const [layerFilter, setLayerFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [activeStatus, setActiveStatus] = useState<'all' | ContractorRFIStatus>('all');
  const [sortBy, setSortBy] = useState<{ field: 'id' | 'length' | null; asc: boolean }>({
    field: null,
    asc: true,
  });
  const PAGE_SIZE = 5;
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, pkgFilter, layerFilter, activeStatus]);

  const filteredRfis = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rfis.filter((rfi) => {
      const matchesSearch =
        !q ||
        rfi.id.toLowerCase().includes(q) ||
        rfi.packageName.toLowerCase().includes(q);
      const matchesPkg = pkgFilter === 'all' || rfi.packageName === pkgFilter;
      const matchesLayer = layerFilter === 'all' || rfi.layerShort === layerFilter;
      const matchesStatus = activeStatus === 'all' || rfi.status === activeStatus;
      return matchesSearch && matchesPkg && matchesLayer && matchesStatus;
    });

    if (sortBy.field) {
      return [...list].sort((a, b) => {
        if (sortBy.field === 'length') {
          return sortBy.asc ? a.lengthMetres - b.lengthMetres : b.lengthMetres - a.lengthMetres;
        }
        return sortBy.asc ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id);
      });
    }
    return list;
  }, [rfis, search, pkgFilter, layerFilter, activeStatus, sortBy]);

  const toggleSort = (field: 'id' | 'length') => {
    setSortBy((prev) =>
      prev.field === field ? { field, asc: !prev.asc } : { field, asc: true }
    );
  };

  const totalPages = Math.max(1, Math.ceil(filteredRfis.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRfis = filteredRfis.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const resetFilters = () => {
    setSearch('');
    setPkgFilter('all');
    setLayerFilter('all');
    setDateFilter('all');
    setActiveStatus('all');
  };

  const statusBadgeClass = (status: ContractorRFIStatus) => {
    switch (status) {
      case 'Overdue':
      case 'Rejected':
        return 'bg-error-container text-on-error-container';
      case 'Submitted':
        return 'bg-info-container text-on-info-container';
      case 'Approved':
        return 'bg-success-container text-on-success-container';
      case 'Inspected':
        return 'bg-warning-container text-on-warning-container';
      default:
        return 'bg-surface-container-low text-on-surface-variant';
    }
  };

  return (
    <PortalLayout pageTitle="My RFIs">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-4 max-w-7xl w-full mx-auto">
        {/* Quick Actions & Subtitle */}
        <section className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4">
          <p className="text-[14px] text-on-surface-variant">
            View and track all your inspection requests.
          </p>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => onRefreshRFIs?.()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors text-[13px] sm:text-[14px] font-semibold cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">refresh</span>
              <span>Refresh</span>
            </button>

            <Link
              to="/create-rfi"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-lg bg-action text-on-action hover:bg-action-hover transition-colors text-[13px] sm:text-[14px] font-semibold whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-lg">add</span>
              <span>Create New RFI</span>
            </Link>
          </div>
        </section>

        {/* Search, Dropdown Filters & Status Chips */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 sm:p-4 flex flex-col gap-3.5 sm:gap-4">
          <div className="grid grid-cols-2 md:grid-cols-12 gap-2.5 sm:gap-3">
            <div className="col-span-2 md:col-span-4 relative flex items-center">
              <span className="material-symbols-outlined text-lg text-on-surface-variant absolute left-3 pointer-events-none">
                search
              </span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by RFI ID or package name"
                className="w-full pl-9 pr-3 py-2.5 sm:py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] sm:text-[12px] text-on-surface placeholder:text-outline focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
              />
            </div>

            <div className="col-span-1 md:col-span-2">
              <select
                value={pkgFilter}
                onChange={(e) => setPkgFilter(e.target.value)}
                aria-label="Filter by package"
                className="w-full px-3 py-2.5 sm:py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] sm:text-[12px] text-on-surface focus:border-action focus:outline-none"
              >
                <option value="all">All Packages</option>
                <option value="NH-44 Pkg 1">NH-44 Pkg 1</option>
                <option value="NH-44 Pkg 2">NH-44 Pkg 2</option>
                <option value="NH-44 Pkg 3">NH-44 Pkg 3</option>
              </select>
            </div>

            <div className="col-span-1 md:col-span-2">
              <select
                value={layerFilter}
                onChange={(e) => setLayerFilter(e.target.value)}
                aria-label="Filter by layer"
                className="w-full px-3 py-2.5 sm:py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] sm:text-[12px] text-on-surface focus:border-action focus:outline-none"
              >
                <option value="all">All Layers</option>
                <option value="Subgrade">Subgrade</option>
                <option value="GSB">GSB</option>
                <option value="WMM">WMM</option>
                <option value="DBM">DBM</option>
                <option value="BC">BC</option>
              </select>
            </div>

            <div className="col-span-1 md:col-span-2">
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date range"
                className="w-full px-3 py-2.5 sm:py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] sm:text-[12px] text-on-surface focus:border-action focus:outline-none"
              >
                <option value="all">All Dates</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
              </select>
            </div>

            <div className="col-span-1 md:col-span-2">
              <select
                value={activeStatus}
                onChange={(e) =>
                  setActiveStatus(e.target.value as 'all' | ContractorRFIStatus)
                }
                aria-label="Filter by status"
                className="w-full px-3 py-2.5 sm:py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] sm:text-[12px] text-on-surface focus:border-action focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Submitted">Submitted</option>
                <option value="Inspected">Inspected</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3 pt-2 border-t border-outline-variant">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap" role="tablist">
              {STATUS_TABS.map((status) => {
                const isSelected = activeStatus === status;
                const isOverdueChip = status === 'Overdue';
                return (
                  <button
                    key={status}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveStatus(status)}
                    className={`px-3 py-1 rounded-full text-[12px] font-medium cursor-pointer transition-colors shrink-0 ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : isOverdueChip
                        ? 'bg-error-container text-on-error-container hover:bg-error/20'
                        : 'bg-surface text-on-surface-variant hover:bg-surface-container-low'
                    }`}
                  >
                    {status === 'all' ? 'All' : status}
                  </button>
                );
              })}
            </div>

            <span className="text-[12px] text-on-surface-variant tabular-nums">
              Showing {filteredRfis.length === 0 ? 0 : 1}–{filteredRfis.length} of {rfis.length}{' '}
              RFIs
            </span>
          </div>
        </section>

        {/* RFI Data Cards (Mobile) & Table (Desktop) */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          <div className="md:hidden divide-y divide-outline-variant">
            {paginatedRfis.map((rfi) => (
              <div
                key={rfi.id}
                className={`p-4 flex flex-col gap-3 ${
                  rfi.status === 'Overdue' ? 'bg-error-container/25' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {rfi.status === 'Overdue' && (
                      <span className="material-symbols-outlined text-base text-error shrink-0">
                        warning
                      </span>
                    )}
                    {rfi.status === 'Rejected' && (
                      <span className="material-symbols-outlined text-base text-error shrink-0">
                        cancel
                      </span>
                    )}
                    <span className="text-[13px] font-semibold text-primary tabular-nums truncate">
                      {rfi.id}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${statusBadgeClass(
                      rfi.status
                    )}`}
                  >
                    {rfi.status}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-on-surface">{rfi.packageName}</span>
                  <span className="px-2 py-0.5 rounded bg-surface text-on-surface-variant font-medium">
                    {rfi.layerShort}
                  </span>
                </div>

                <div className="bg-surface rounded-lg px-3 py-2 flex flex-col gap-1 text-[12px] tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface font-medium">
                      {rfi.startChainage} → {rfi.endChainage}
                    </span>
                    <span className="text-primary font-semibold">{rfi.lengthMetres} m</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-on-surface-variant">
                    <span>Sub: {rfi.submittedDate}</span>
                    <span className={rfi.status === 'Overdue' ? 'text-error font-medium' : ''}>
                      Upd: {rfi.updatedDate}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {(rfi.status === 'Submitted' || rfi.status === 'Draft') && (
                    <Link
                      to="/create-rfi"
                      className="px-3 py-1.5 rounded-lg border border-outline-variant text-[12px] font-medium text-action hover:bg-surface-container-low"
                    >
                      Edit
                    </Link>
                  )}
                  {rfi.status === 'Rejected' && (
                    <Link
                      to="/create-rfi"
                      className="px-3 py-1.5 rounded-lg border border-action/30 bg-info-container/40 text-[12px] font-medium text-action"
                    >
                      Correct &amp; Resubmit
                    </Link>
                  )}
                  <Link
                    to={`/rfis/${rfi.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-action text-on-action text-[12px] font-semibold"
                  >
                    <span>{rfi.status === 'Rejected' ? 'View Feedback' : 'View Details'}</span>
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
                    <button
                      type="button"
                      onClick={() => toggleSort('id')}
                      className="inline-flex items-center gap-1 hover:text-on-surface cursor-pointer"
                    >
                      <span>RFI ID</span>
                      <span className="material-symbols-outlined text-sm">unfold_more</span>
                    </button>
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Package Name
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Inspection Location
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('length')}
                      className="inline-flex items-center gap-1 hover:text-on-surface cursor-pointer"
                    >
                      <span>Length</span>
                      <span className="material-symbols-outlined text-sm">unfold_more</span>
                    </button>
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Layer
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Submitted
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Updated
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                    Status
                  </th>
                  <th className="px-3 py-3 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {paginatedRfis.map((rfi) => (
                  <tr
                    key={rfi.id}
                    className={`transition-colors ${
                      rfi.status === 'Overdue'
                        ? 'bg-error-container/25 hover:bg-error-container/40'
                        : 'hover:bg-surface/60'
                    }`}
                  >
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {rfi.status === 'Overdue' && (
                          <span className="material-symbols-outlined text-base text-error">
                            warning
                          </span>
                        )}
                        {rfi.status === 'Rejected' && (
                          <span className="material-symbols-outlined text-base text-error">
                            cancel
                          </span>
                        )}
                        <span className="text-[12px] font-medium text-primary tabular-nums">
                          {rfi.id}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[12px] text-on-surface whitespace-nowrap">
                      {rfi.packageName}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col">
                        <span className="text-[12px] text-on-surface tabular-nums whitespace-nowrap">
                          {rfi.startChainage} to {rfi.endChainage}
                        </span>
                        <span className="text-[12px] text-on-surface-variant tabular-nums whitespace-nowrap">
                          {rfi.startKm} to {rfi.endKm}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[12px] font-medium text-on-surface tabular-nums whitespace-nowrap">
                      {rfi.lengthMetres} metres
                    </td>
                    <td className="px-3 py-3 text-[12px] text-on-surface-variant whitespace-nowrap">
                      {rfi.layerShort}
                    </td>
                    <td className="px-3 py-3 text-[12px] text-on-surface-variant tabular-nums whitespace-nowrap">
                      {rfi.submittedDate}
                    </td>
                    <td
                      className={`px-3 py-3 text-[12px] tabular-nums whitespace-nowrap ${
                        rfi.status === 'Overdue' ? 'text-error' : 'text-on-surface-variant'
                      }`}
                    >
                      {rfi.updatedDate}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-medium ${statusBadgeClass(
                          rfi.status
                        )}`}
                      >
                        {rfi.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex flex-col items-end gap-0.5">
                        {(rfi.status === 'Submitted' || rfi.status === 'Draft') && (
                          <Link
                            to="/create-rfi"
                            className="text-[12px] font-medium text-action hover:text-action-hover"
                          >
                            Edit
                          </Link>
                        )}
                        {rfi.status === 'Rejected' && (
                          <Link
                            to="/create-rfi"
                            className="text-[12px] font-medium text-action hover:text-action-hover"
                          >
                            Correct &amp; Resubmit
                          </Link>
                        )}
                        <Link
                          to={`/rfis/${rfi.id}`}
                          className={`text-[12px] font-medium ${
                            rfi.status === 'Submitted' ||
                            rfi.status === 'Draft' ||
                            rfi.status === 'Rejected'
                              ? 'text-on-surface-variant hover:text-on-surface'
                              : 'text-action hover:text-action-hover'
                          }`}
                        >
                          {rfi.status === 'Rejected' ? 'View Feedback' : 'View Details'}
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredRfis.length === 0 && (
            <div className="p-12 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-12 h-12 rounded-full bg-surface flex items-center justify-center text-on-surface-variant">
                <span className="material-symbols-outlined text-2xl">filter_alt_off</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[16px] font-semibold text-on-surface">
                  No RFIs match your selected filters
                </span>
                <p className="text-[12px] text-on-surface-variant">
                  Try clearing your search query or switching to a different status tab.
                </p>
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-1 px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-medium text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          )}

          {/* Pagination Controls */}
          <div className="px-4 py-3 border-t border-outline-variant bg-surface flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
            <span className="text-[12px] text-on-surface-variant tabular-nums">
              Page {safePage} of {totalPages} · {filteredRfis.length} RFI
              {filteredRfis.length === 1 ? '' : 's'}
            </span>
            <nav aria-label="Pagination" className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[12px] font-medium text-on-surface hover:bg-surface-container-low cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  aria-current={page === safePage ? 'page' : undefined}
                  className={
                    page === safePage
                      ? 'w-8 h-8 rounded-lg bg-action text-[12px] font-medium text-on-action cursor-pointer'
                      : 'w-8 h-8 rounded-lg border border-outline-variant bg-surface-container-lowest text-[12px] font-medium text-on-surface hover:bg-surface-container-low cursor-pointer'
                  }
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[12px] font-medium text-on-surface hover:bg-surface-container-low cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </nav>
          </div>
        </section>
      </main>
    </PortalLayout>
  );
}
