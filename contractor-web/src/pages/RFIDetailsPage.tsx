import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PortalLayout from '../components/PortalLayout';
import { CONTRACTOR_PROFILE, type ContractorRFI, SITE_PHOTOS } from '../data/mockData';
import {
  type BackendAuditLog,
  type BackendContractorPhoto,
  type BackendInspectionSummary,
  fetchRFIDetailsFromBackend,
  getAuthToken,
  resolveAssetUrl,
  resubmitRFIOnBackend,
  updateRFIOnBackend,
} from '../services/api';

interface RFIDetailsPageProps {
  rfis: ContractorRFI[];
  onUpdateRFI?: (updated: ContractorRFI) => void;
}

type PreviewState = 'Submitted' | 'Approved' | 'Rejected';

function formatAuditValue(val: unknown): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  if (typeof val === 'object') {
    return Object.entries(val as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${String(v ?? '—')}`)
      .join(', ');
  }
  return String(val);
}

function renderInspectionFlags(inspection: BackendInspectionSummary | null) {
  if (!inspection) return null;
  const hasClockFlag = Boolean(inspection.clockSuspiciousFlag);
  const hasLateFlag = Boolean(inspection.lateSyncFlag);
  const hasTimePair = Boolean(inspection.deviceCapturedAt || inspection.serverReceivedAt);

  return (
    <div className="flex flex-col gap-2.5">
      {inspection.gps?.outOfBoundsFlag && (
        <div className="bg-warning-container border border-warning/30 rounded-lg p-3.5 flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-on-warning-container">
            GPS Out-of-Range Flag ({inspection.gps.distanceFromTargetMeters} m &gt; 200 m)
          </span>
          {inspection.gps.deviationReason && (
            <p className="text-[13px] text-on-warning-container">
              Reason: {inspection.gps.deviationReason}
            </p>
          )}
        </div>
      )}

      {(hasClockFlag || hasLateFlag) && (
        <div className="bg-warning-container border border-warning/30 rounded-lg p-3.5 flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-base text-on-warning-container">
              schedule_send
            </span>
            <span className="text-[12px] font-semibold text-on-warning-container">
              Honest Times Audit Flag
            </span>
          </div>
          {hasClockFlag && (
            <p className="text-[13px] text-on-warning-container">
              Suspicious device clock: captured {inspection.clockSkewMinutes ?? 0} min ahead of
              server receive time.
            </p>
          )}
          {hasLateFlag && (
            <p className="text-[13px] text-on-warning-container">
              Delayed offline sync: uploaded {inspection.syncDelayHours ?? 24}h (&gt;24h) after
              field capture.
            </p>
          )}
        </div>
      )}

      {hasTimePair && (
        <div className="bg-surface border border-outline-variant rounded-lg px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]">
          <div className="flex flex-col">
            <span className="text-on-surface-variant font-medium">Phone Capture Time</span>
            <span className="text-on-surface tabular-nums">
              {inspection.deviceCapturedAt
                ? new Date(inspection.deviceCapturedAt).toLocaleString()
                : '—'}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-on-surface-variant font-medium">Server Receive Time</span>
            <span className="text-on-surface tabular-nums">
              {inspection.serverReceivedAt
                ? new Date(inspection.serverReceivedAt).toLocaleString()
                : '—'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RFIDetailsPage({ rfis, onUpdateRFI }: RFIDetailsPageProps) {
  const { id } = useParams<{ id: string }>();
  const baseRfi = rfis.find((item) => item.id === id) || {
    id: id || 'RFI-2026-001',
    packageName: 'Highway Package A',
    projectName: 'NH-44 Four-Laning & Bypass Corridor',
    layer: 'Subgrade',
    layerShort: 'Subgrade',
    startChainage: '2+000',
    endChainage: '2+500',
    startKm: '2.000 km',
    endKm: '2.500 km',
    lengthMetres: 500,
    submittedDate: '01 Dec 2026',
    updatedDate: '02 Dec 2026',
    status: 'Submitted' as const,
    description: 'Subgrade preparation completed and ready for inspection.',
    assignedEngineer: 'Er. R. Kulkarni',
  };

  const [rfi, setRfi] = useState<ContractorRFI>(baseRfi);
  const [rfiVersion, setRfiVersion] = useState(1);
  const [conflictResolution, setConflictResolution] = useState<string | null>(null);
  const [closedPermanently, setClosedPermanently] = useState(false);
  const [resubmissionCount, setResubmissionCount] = useState(0);
  const [latestInspection, setLatestInspection] = useState<BackendInspectionSummary | null>(null);
  const [contractorPhotos, setContractorPhotos] = useState<BackendContractorPhoto[]>([]);
  const [auditLogs, setAuditLogs] = useState<BackendAuditLog[]>([]);

  const initialPreview: PreviewState =
    baseRfi.status === 'Approved'
      ? 'Approved'
      : baseRfi.status === 'Rejected'
      ? 'Rejected'
      : 'Submitted';

  const [viewState, setViewState] = useState<PreviewState>(initialPreview);
  const [previewModal, setPreviewModal] = useState<{ url: string; title: string } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editModalMode, setEditModalMode] = useState<'edit' | 'resubmit' | null>(null);
  const [editDescription, setEditDescription] = useState(baseRfi.description);
  const [actionMsg, setActionMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRfi(baseRfi);
    setEditDescription(baseRfi.description);
  }, [baseRfi.id, baseRfi.status, baseRfi.description]);

  useEffect(() => {
    if (!getAuthToken() || !baseRfi.id) return;
    fetchRFIDetailsFromBackend(baseRfi.id)
      .then((detail) => {
        setRfi(detail.rfi);
        setRfiVersion(detail.version);
        setConflictResolution(detail.conflictResolution);
        setEditDescription(detail.rfi.description);
        setClosedPermanently(detail.closedPermanently);
        setResubmissionCount(detail.resubmissionCount);
        setContractorPhotos(detail.contractorPhotos);
        setLatestInspection(detail.latestInspection);
        setAuditLogs(detail.auditLogs);
        if (detail.rfi.status === 'Approved' || detail.rfi.status === 'Rejected') {
          setViewState(detail.rfi.status);
        } else {
          setViewState('Submitted');
        }
      })
      .catch(() => {
        // Keep local data if backend offline or unauthenticated
      });
  }, [baseRfi.id]);

  const handleSaveEditOrResubmit = async () => {
    if (!editDescription.trim()) return;
    setSaving(true);
    setActionMsg(null);
    try {
      let updated: ContractorRFI = { ...rfi, description: editDescription.trim() };
      if (getAuthToken()) {
        updated = await updateRFIOnBackend(rfi.id, { description: editDescription.trim() });
        if (editModalMode === 'resubmit') {
          updated = await resubmitRFIOnBackend(rfi.id);
          setResubmissionCount((c) => c + 1);
        }
        const detail = await fetchRFIDetailsFromBackend(rfi.id);
        setAuditLogs(detail.auditLogs);
      } else if (editModalMode === 'resubmit') {
        updated.status = 'Submitted';
      }
      setRfi(updated);
      onUpdateRFI?.(updated);
      if (editModalMode === 'resubmit') {
        setViewState('Submitted');
      }
      setEditModalMode(null);
      setActionMsg({
        text:
          editModalMode === 'resubmit'
            ? `RFI ${rfi.id} corrected and resubmitted for inspection.`
            : `RFI ${rfi.id} updated successfully.`,
        isError: false,
      });
    } catch (err) {
      setActionMsg({ text: (err as Error).message, isError: true });
    } finally {
      setSaving(false);
    }
  };

  const displayedSubmittedPhotos =
    contractorPhotos.length > 0
      ? contractorPhotos.map((p) => ({
          url: resolveAssetUrl(p.url),
          name: p.filename,
          title: p.caption || p.chainageTag || p.filename,
          alt: p.filename,
        }))
      : [
          {
            url: SITE_PHOTOS.subgrade,
            name: 'subgrade_ch2_000.jpg',
            title: 'Subgrade Preparation — CH 2+000',
            alt: 'Compacted subgrade roadbed at CH 2+000',
          },
          {
            url: SITE_PHOTOS.wmm,
            name: 'survey_ch2_250.jpg',
            title: 'Survey Stake Verification — CH 2+250',
            alt: 'Survey marker and layer check at CH 2+250',
          },
          {
            url: SITE_PHOTOS.asphalt,
            name: 'boundary_ch2_500.jpg',
            title: 'End Boundary — CH 2+500',
            alt: 'End chainage boundary at CH 2+500',
          },
        ];

  const badgeStyle =
    viewState === 'Approved'
      ? 'bg-success-container text-on-success-container'
      : viewState === 'Rejected'
      ? 'bg-error-container text-on-error-container'
      : 'bg-info-container text-on-info-container';

  return (
    <PortalLayout pageTitle="RFI Details">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-6 max-w-7xl w-full mx-auto">
        {/* Page Header */}
        <section className="flex flex-col gap-2">
          <div>
            <Link
              to="/my-rfis"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-action hover:text-action-hover"
            >
              <span className="material-symbols-outlined text-lg">arrow_back</span>
              <span>Back to My RFIs</span>
            </Link>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start justify-between gap-3 sm:gap-4">
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <h1 className="text-[22px] leading-[28px] sm:text-[28px] sm:leading-[36px] font-semibold text-on-surface tracking-tight">
                  RFI Details
                </h1>
                <span className="px-2.5 py-1 rounded bg-surface-container-low text-[12px] sm:text-[13px] font-medium text-primary tabular-nums">
                  {rfi.id}
                </span>
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-[12px] font-medium ${badgeStyle}`}
                >
                  {viewState}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-on-surface-variant tabular-nums">
                <span>Submitted: {rfi.submittedDate}, 09:15</span>
                <span className="hidden sm:inline">·</span>
                <span>Last Updated: {rfi.updatedDate}, 11:40</span>
              </div>
            </div>

            {/* Interactive Status Preview Switcher */}
            <div
              className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-lg border border-outline-variant bg-surface-container-lowest"
              role="group"
              aria-label="Preview RFI lifecycle state"
            >
              {(['Submitted', 'Approved', 'Rejected'] as PreviewState[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setViewState(st)}
                  className={`px-2.5 py-1 rounded text-[12px] font-medium cursor-pointer transition-colors ${
                    viewState === st
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:bg-surface'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Two-Column Detail Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Main Column */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            {/* RFI Information Card */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3">
                <h2 className="text-[16px] font-semibold text-on-surface">RFI Information</h2>
                <span className="px-2.5 py-0.5 rounded bg-surface text-[12px] font-medium text-on-surface-variant">
                  Contractor Submission
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">Project Name</dt>
                  <dd className="text-[14px] text-on-surface">{rfi.projectName}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">Package Name</dt>
                  <dd className="text-[14px] text-on-surface">{rfi.packageName}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">
                    Contractor Name
                  </dt>
                  <dd className="text-[14px] text-on-surface">{CONTRACTOR_PROFILE.companyName}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">Layer</dt>
                  <dd className="text-[13px] font-medium text-primary">{rfi.layer}</dd>
                </div>
                <div className="flex flex-col gap-1 sm:col-span-2 pt-2 border-t border-outline-variant">
                  <dt className="text-[12px] font-medium text-on-surface-variant">
                    Work Description
                  </dt>
                  <dd className="text-[14px] text-on-surface">{rfi.description}</dd>
                </div>
              </dl>
            </section>

            {/* Inspection Location Card */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3">
                <h2 className="text-[16px] font-semibold text-on-surface">Inspection Location</h2>
                <span className="text-[12px] font-medium text-primary tabular-nums">
                  {rfi.lengthMetres} metres
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[12px] font-medium text-on-surface-variant">
                    Starting Chainage
                  </span>
                  <span className="text-[14px] font-semibold text-on-surface tabular-nums">
                    {rfi.startChainage} ({rfi.startKm})
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[12px] font-medium text-on-surface-variant">
                    Ending Chainage
                  </span>
                  <span className="text-[14px] font-semibold text-on-surface tabular-nums">
                    {rfi.endChainage} ({rfi.endKm})
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[12px] font-medium text-on-surface-variant">
                    Total Section Length
                  </span>
                  <span className="text-[14px] font-semibold text-primary tabular-nums">
                    {rfi.lengthMetres} metres
                  </span>
                </div>
              </div>

              <div className="bg-surface border border-outline-variant rounded-lg p-3.5 sm:p-4 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] sm:text-[12px] font-medium text-on-surface-variant tabular-nums">
                  <span>0+000</span>
                  <span className="text-action">
                    Segment: {rfi.startChainage} → {rfi.endChainage}
                  </span>
                  <span>5+000</span>
                </div>
                <div className="relative w-full h-3 rounded-full bg-outline-variant overflow-hidden flex items-center">
                  <div className="w-2/5 h-full" />
                  <div className="w-1/12 h-full bg-action rounded-full" />
                </div>
                <div className="flex items-center justify-between text-[12px] text-on-surface-variant">
                  <span>Corridor Start</span>
                  <span>Corridor End</span>
                </div>
              </div>
            </section>

            {/* Submitted Photos */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3">
                <h2 className="text-[16px] font-semibold text-on-surface">Submitted Photos</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-surface text-[12px] font-medium text-on-surface-variant tabular-nums">
                  {displayedSubmittedPhotos.length} Photos
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {displayedSubmittedPhotos.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setPreviewModal({ url: p.url, title: p.title })}
                    className="group border border-outline-variant rounded-xl overflow-hidden bg-surface text-left cursor-pointer"
                  >
                    <div className="aspect-[4/3] overflow-hidden">
                      <img
                        src={p.url}
                        alt={p.alt}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <div className="p-2.5 flex items-center justify-between gap-2 bg-surface-container-lowest">
                      <span className="text-[12px] font-medium text-on-surface truncate">
                        {p.name}
                      </span>
                      <span className="material-symbols-outlined text-base text-on-surface-variant shrink-0">
                        zoom_in
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Engineer Feedback Section */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
              <div className="bg-primary px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg text-on-primary">
                    engineering
                  </span>
                  <h2 className="text-[16px] font-semibold text-on-primary">Engineer Feedback</h2>
                </div>
                <span className="text-[12px] font-medium text-primary-90">
                  Engineering Team Review
                </span>
              </div>

              {conflictResolution && (
                <div className="mx-4 sm:mx-6 mt-4 sm:mt-5 bg-warning-container border border-warning/30 rounded-lg p-4 flex items-start gap-3">
                  <span className="material-symbols-outlined text-xl text-on-warning-container shrink-0">
                    call_split
                  </span>
                  <div className="flex flex-col gap-1">
                    <span className="text-[13px] font-semibold text-on-warning-container">
                      Conflict Detected &amp; Resolved by Server Rule
                    </span>
                    <p className="text-[13px] text-on-warning-container">{conflictResolution}</p>
                  </div>
                </div>
              )}

              {viewState === 'Submitted' && (
                <div className="p-4 sm:p-6 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-info-container text-on-info-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-xl">schedule</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[16px] font-semibold text-on-surface">
                      Awaiting Site Engineer Inspection
                    </span>
                    <p className="text-[14px] text-on-surface-variant">
                      Assigned to {rfi.assignedEngineer}. Inspection notes, decision, and site
                      verification photos will appear here once the field check is completed.
                    </p>
                  </div>
                </div>
              )}

              {viewState === 'Approved' && (
                <div className="p-4 sm:p-6 flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-outline-variant">
                    <div className="flex flex-col">
                      <span className="text-[13px] font-medium text-on-surface">
                        {rfi.assignedEngineer} (Resident Engineer)
                      </span>
                      <span className="text-[12px] text-on-surface-variant tabular-nums">
                        {latestInspection?.serverReceivedAt
                          ? `Inspected on ${new Date(latestInspection.serverReceivedAt).toLocaleString()}`
                          : 'Inspected on 02 Dec 2026, 15:10'}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-[12px] font-medium text-on-success-container">
                      <span className="material-symbols-outlined text-base">check_circle</span>
                      <span>Decision: Approved</span>
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-on-surface-variant">
                      Inspection Notes
                    </span>
                    <p className="text-[14px] text-on-surface">
                      {latestInspection?.notes ||
                        `Subgrade compaction verified at 98.4% MDD across CH ${rfi.startChainage} to CH ${rfi.endChainage}. Camber and longitudinal levels meet specification tolerances. Cleared for GSB placement.`}
                    </p>
                  </div>

                  {renderInspectionFlags(latestInspection)}

                  {latestInspection?.photos && latestInspection.photos.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <span className="text-[12px] font-medium text-on-surface-variant">
                        Engineer Inspection Photos ({latestInspection.photos.length})
                      </span>
                      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 sm:gap-3">
                        {latestInspection.photos.map((photo, idx) => {
                          const imgUrl = resolveAssetUrl(photo.url || '') || SITE_PHOTOS.subgrade;
                          return (
                            <button
                              key={photo.filename + idx}
                              type="button"
                              onClick={() =>
                                setPreviewModal({
                                  url: imgUrl,
                                  title: `${photo.label || 'Inspection Photo'}${photo.chainageTag ? ` — ${photo.chainageTag}` : ''}`,
                                })
                              }
                              className="w-full sm:w-44 border border-outline-variant rounded-lg overflow-hidden cursor-pointer text-left"
                            >
                              <img
                                src={imgUrl}
                                alt={photo.label || photo.filename}
                                className="w-full h-24 object-cover"
                              />
                              <div className="p-1.5 text-[11px] font-medium text-on-surface truncate">
                                {photo.chainageTag || photo.label || photo.filename}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {viewState === 'Rejected' && (
                <div className="p-4 sm:p-6 flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-outline-variant">
                    <div className="flex flex-col">
                      <span className="text-[13px] font-medium text-on-surface">
                        {rfi.assignedEngineer} (Resident Engineer)
                      </span>
                      <span className="text-[12px] text-on-surface-variant tabular-nums">
                        {latestInspection?.serverReceivedAt
                          ? `Inspected on ${new Date(latestInspection.serverReceivedAt).toLocaleString()}`
                          : 'Inspected on 02 Dec 2026, 15:10'}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-error-container text-[12px] font-medium text-on-error-container">
                      <span className="material-symbols-outlined text-base">cancel</span>
                      <span>
                        {closedPermanently ? 'Closed Permanently (3rd Rejection)' : 'Decision: Rejected'}
                      </span>
                    </span>
                  </div>

                  <div className="bg-error-container border border-error/25 rounded-lg p-4 flex flex-col gap-1.5">
                    <span className="text-[13px] font-medium text-on-error-container">
                      Rejection Reason
                    </span>
                    <p className="text-[14px] text-on-error-container">
                      {latestInspection?.rejectionReason ||
                        'Field dry density test failed between CH 2+300 and CH 2+450 (95.8% MDD vs. 97.0% required). Re-compact and submit updated density test sheet.'}
                    </p>
                  </div>

                  {renderInspectionFlags(latestInspection)}

                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-on-surface-variant">
                      Inspection Notes
                    </span>
                    <p className="text-[14px] text-on-surface">
                      {latestInspection?.notes ||
                        'Moisture content on the LHS shoulder was above OMC during nuclear gauge testing.'}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-[12px] font-medium text-on-surface-variant">
                      Engineer Inspection Photos
                    </span>
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 sm:gap-3">
                      {latestInspection?.photos && latestInspection.photos.length > 0 ? (
                        latestInspection.photos.map((photo, idx) => {
                          const imgUrl = resolveAssetUrl(photo.url || '') || SITE_PHOTOS.subgrade;
                          return (
                            <button
                              key={photo.filename + idx}
                              type="button"
                              onClick={() =>
                                setPreviewModal({
                                  url: imgUrl,
                                  title: `${photo.label || 'Inspection Photo'}${photo.chainageTag ? ` — ${photo.chainageTag}` : ''}`,
                                })
                              }
                              className="w-full sm:w-44 border border-outline-variant rounded-lg overflow-hidden cursor-pointer text-left"
                            >
                              <img
                                src={imgUrl}
                                alt={photo.label || photo.filename}
                                className="w-full h-24 object-cover"
                              />
                              <div className="p-1.5 text-[11px] font-medium text-on-surface truncate">
                                {photo.chainageTag || photo.label || photo.filename}
                              </div>
                            </button>
                          );
                        })
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewModal({
                              url: SITE_PHOTOS.subgrade,
                              title: 'Engineer Inspection — CH 2+350',
                            })
                          }
                          className="col-span-2 sm:w-48 border border-outline-variant rounded-lg overflow-hidden cursor-pointer"
                        >
                          <img
                            src={SITE_PHOTOS.subgrade}
                            alt="Engineer inspection photo at CH 2+350"
                            className="w-full h-28 object-cover"
                          />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="pt-2">
                    {!closedPermanently ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditDescription(rfi.description);
                          setEditModalMode('resubmit');
                        }}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-action text-on-action hover:bg-action-hover text-[14px] font-semibold cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-lg">edit_note</span>
                        <span>Correct &amp; Resubmit ({resubmissionCount}/2)</span>
                      </button>
                    ) : (
                      <div className="p-3 rounded-lg bg-error-container text-on-error-container text-[12px] font-medium">
                        Resubmission limit reached (maximum 2 resubmissions). This RFI is closed permanently.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            {/* Available Actions */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-4">
              <h2 className="text-[16px] font-semibold text-on-surface">Available Actions</h2>

              {actionMsg && (
                <div
                  className={`p-3 rounded-lg text-[12px] font-medium ${
                    actionMsg.isError
                      ? 'bg-error-container text-on-error-container'
                      : 'bg-success-container text-on-success-container'
                  }`}
                >
                  {actionMsg.text}
                </div>
              )}

              <div className="flex flex-col gap-2">
                {viewState === 'Submitted' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditDescription(rfi.description);
                      setEditModalMode('edit');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-action text-on-action hover:bg-action-hover text-[14px] font-semibold cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg">edit</span>
                    <span>Edit RFI</span>
                  </button>
                )}

                {viewState === 'Rejected' && !closedPermanently && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditDescription(rfi.description);
                      setEditModalMode('resubmit');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-action text-on-action hover:bg-action-hover text-[14px] font-semibold cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg">edit_note</span>
                    <span>Correct &amp; Resubmit</span>
                  </button>
                )}

                {viewState === 'Approved' && (
                  <div className="p-3 rounded-lg bg-success-container flex items-center gap-2">
                    <span className="material-symbols-outlined text-lg text-on-success-container">
                      lock
                    </span>
                    <span className="text-[12px] font-medium text-on-success-container">
                      Approved RFI — Read-only record
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low text-[14px] font-semibold cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg text-on-surface-variant">
                    history
                  </span>
                  <span>View Activity History</span>
                </button>
              </div>
            </section>

            {/* Assignment Information */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-4">
              <h2 className="text-[16px] font-semibold text-on-surface">Assignment Information</h2>
              <dl className="flex flex-col gap-3">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">
                    Assigned Engineer
                  </dt>
                  <dd className="text-[14px] text-on-surface">{rfi.assignedEngineer}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">
                    Assignment Date
                  </dt>
                  <dd className="text-[14px] text-on-surface tabular-nums">
                    {rfi.submittedDate}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-[12px] font-medium text-on-surface-variant">
                    Current RFI Version
                  </dt>
                  <dd className="text-[13px] font-medium text-primary tabular-nums">
                    v{rfiVersion}.0
                  </dd>
                </div>
              </dl>
            </section>

            {/* Inspection Status Timeline */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-4">
              <h2 className="text-[16px] font-semibold text-on-surface">
                Inspection Status Timeline
              </h2>

              <ol className="flex flex-col gap-4">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-sm">check</span>
                  </span>
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium text-on-surface">Draft</span>
                    <span className="text-[12px] text-on-surface-variant tabular-nums">
                      30 Nov 2026, 17:20
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      viewState === 'Submitted'
                        ? 'bg-action text-on-action'
                        : 'bg-success-container text-on-success-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-sm">
                      {viewState === 'Submitted' ? 'schedule' : 'check'}
                    </span>
                  </span>
                  <div className="flex flex-col">
                    <span
                      className={`text-[13px] font-medium ${
                        viewState === 'Submitted' ? 'text-action' : 'text-on-surface'
                      }`}
                    >
                      Submitted
                    </span>
                    <span className="text-[12px] text-on-surface-variant tabular-nums">
                      {rfi.submittedDate}, 09:15
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      viewState === 'Submitted'
                        ? 'bg-surface-container-low text-on-surface-variant'
                        : 'bg-success-container text-on-success-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-sm">
                      {viewState === 'Submitted' ? 'radio_button_unchecked' : 'check'}
                    </span>
                  </span>
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium text-on-surface">Inspected</span>
                    <span className="text-[12px] text-on-surface-variant">
                      {viewState === 'Submitted'
                        ? 'Pending field check'
                        : '02 Dec 2026, 15:10'}
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      viewState === 'Approved'
                        ? 'bg-success text-on-success'
                        : viewState === 'Rejected'
                        ? 'bg-error text-on-error'
                        : 'bg-surface-container-low text-on-surface-variant'
                    }`}
                  >
                    <span className="material-symbols-outlined text-sm">
                      {viewState === 'Approved'
                        ? 'check'
                        : viewState === 'Rejected'
                        ? 'close'
                        : 'radio_button_unchecked'}
                    </span>
                  </span>
                  <div className="flex flex-col">
                    <span
                      className={`text-[13px] font-medium ${
                        viewState === 'Approved'
                          ? 'text-success'
                          : viewState === 'Rejected'
                          ? 'text-error'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {viewState === 'Submitted' ? 'Approved / Rejected' : viewState}
                    </span>
                    <span className="text-[12px] text-on-surface-variant">
                      {viewState === 'Submitted'
                        ? 'Awaiting decision'
                        : '02 Dec 2026, 15:15'}
                    </span>
                  </div>
                </li>
              </ol>
            </section>
          </div>
        </div>
      </main>

      {/* Photo Preview Modal */}
      {previewModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl max-w-2xl w-full overflow-hidden flex flex-col shadow-lg">
            <div className="px-5 py-3.5 border-b border-outline-variant flex items-center justify-between gap-4">
              <span className="text-[16px] font-semibold text-on-surface">
                {previewModal.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>
            <div className="p-4 bg-surface flex items-center justify-center">
              <img
                src={previewModal.url}
                alt={previewModal.title}
                className="max-h-96 w-auto rounded object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Activity History Modal */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl max-w-lg w-full p-6 flex flex-col gap-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <h3 className="text-[16px] font-semibold text-on-surface">RFI Activity History</h3>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>
            <div className="divide-y divide-outline-variant text-[13px] max-h-96 overflow-y-auto">
              {auditLogs.length > 0 ? (
                auditLogs.map((log, idx) => (
                  <div key={log._id || idx} className="py-2.5 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-on-surface">{log.action}</p>
                      {log.field && (
                        <span className="px-1.5 py-0.5 rounded bg-surface text-[11px] font-medium text-on-surface-variant">
                          {log.field}
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-on-surface-variant">
                      {log.actorName} ({log.actorRole}) ·{' '}
                      {new Date(log.createdAt).toLocaleString()}
                    </p>
                    {(log.oldValue !== undefined || log.newValue !== undefined) && (
                      <div className="mt-1 rounded bg-surface border border-outline-variant px-2.5 py-1.5 text-[11px] text-on-surface flex flex-col gap-0.5">
                        {log.oldValue !== undefined && (
                          <span className="text-on-surface-variant">
                            <strong className="font-semibold">Old:</strong>{' '}
                            {formatAuditValue(log.oldValue)}
                          </span>
                        )}
                        {log.newValue !== undefined && (
                          <span className="text-on-surface">
                            <strong className="font-semibold">New:</strong>{' '}
                            {formatAuditValue(log.newValue)}
                          </span>
                        )}
                      </div>
                    )}
                    {typeof log.metadata?.resolutionMessage === 'string' && (
                      <p className="text-[12px] text-warning mt-0.5 font-medium">
                        {log.metadata.resolutionMessage}
                      </p>
                    )}
                    {(log.metadata?.clockSuspiciousFlag === true ||
                      log.metadata?.lateSyncFlag === true) && (
                      <p className="text-[11px] text-on-warning-container bg-warning-container rounded px-2 py-1 mt-0.5 font-medium">
                        {log.metadata?.clockSuspiciousFlag ? 'Clock Suspicious Flag • ' : ''}
                        {log.metadata?.lateSyncFlag ? 'Late Sync (>24h) Flag' : ''}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <>
                  <div className="py-2.5">
                    <p className="font-semibold text-on-surface">
                      Assigned to {rfi.assignedEngineer}
                    </p>
                    <p className="text-[12px] text-on-surface-variant">01 Dec 2026, 09:20</p>
                  </div>
                  <div className="py-2.5">
                    <p className="font-semibold text-on-surface">
                      Submitted by {CONTRACTOR_PROFILE.companyName}
                    </p>
                    <p className="text-[12px] text-on-surface-variant">01 Dec 2026, 09:15</p>
                  </div>
                  <div className="py-2.5">
                    <p className="font-semibold text-on-surface">Draft created</p>
                    <p className="text-[12px] text-on-surface-variant">30 Nov 2026, 17:20</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit / Resubmit Modal */}
      {editModalMode && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl max-w-lg w-full p-6 flex flex-col gap-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <h3 className="text-[16px] font-semibold text-on-surface">
                {editModalMode === 'resubmit'
                  ? `Correct & Resubmit ${rfi.id}`
                  : `Edit ${rfi.id}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditModalMode(null)}
                className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-on-surface">
                Updated Work Description / Corrective Action
              </span>
              <textarea
                rows={4}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-action focus:outline-none"
              />
            </label>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditModalMode(null)}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-medium text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || !editDescription.trim()}
                onClick={handleSaveEditOrResubmit}
                className="px-5 py-2 rounded-lg bg-action text-[13px] font-medium text-on-action hover:bg-action-hover cursor-pointer disabled:opacity-60"
              >
                {saving
                  ? 'Saving...'
                  : editModalMode === 'resubmit'
                  ? 'Save & Resubmit RFI'
                  : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
