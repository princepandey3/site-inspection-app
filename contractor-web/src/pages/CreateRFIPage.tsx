import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PortalLayout from '../components/PortalLayout';
import { CONTRACTOR_PROFILE, type ContractorRFI } from '../data/mockData';
import { createRFIOnBackend, getAuthToken, uploadRFIPhotoOnBackend } from '../services/api';

interface CreateRFIPageProps {
  onCreateRFI: (newRfi: ContractorRFI) => void;
}

interface PhotoItem {
  id: string;
  name: string;
  size: string;
  url: string;
  alt: string;
  file?: File;
}

function parseChainageToMetres(val: string): number | null {
  const cleaned = val.trim();
  const plusMatch = cleaned.match(/^(\d+)\+(\d{1,3})$/);
  if (plusMatch) {
    return (
      parseInt(plusMatch[1], 10) * 1000 +
      parseInt(plusMatch[2].padEnd(3, '0').slice(0, 3), 10)
    );
  }
  const num = parseFloat(cleaned);
  return Number.isNaN(num) ? null : Math.round(num);
}

function formatChainage(metres: number) {
  const km = Math.floor(metres / 1000);
  const rem = String(metres % 1000).padStart(3, '0');
  return { chainage: `${km}+${rem}`, km: `${(metres / 1000).toFixed(3)} km` };
}

export default function CreateRFIPage({ onCreateRFI }: CreateRFIPageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [projectName, setProjectName] = useState('NH-44 Four-Laning & Bypass Corridor');
  const [packageName, setPackageName] = useState('NH-44 Pkg 3 — Flyover & Approaches');
  const [startChainage, setStartChainage] = useState('2+000');
  const [endChainage, setEndChainage] = useState('2+500');
  const [layer, setLayer] = useState('Wet Mix Macadam (WMM)');
  const [workDescription, setWorkDescription] = useState(
    'Completed 250 mm compacted Wet Mix Macadam (WMM) layer along LHS carriageway from CH 2+000 to CH 2+500. Field moisture content and density checks completed prior to RFI.'
  );
  const [remarks, setRemarks] = useState('');
  const [targetLat, setTargetLat] = useState('28.6139');
  const [targetLng, setTargetLng] = useState('77.2090');
  const [gpsLoading, setGpsLoading] = useState(false);

  const [photos, setPhotos] = useState<PhotoItem[]>([]);

  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; name: string } | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);

  const startMetres = parseChainageToMetres(startChainage);
  const endMetres = parseChainageToMetres(endChainage);
  const startFormatted = startMetres !== null ? formatChainage(startMetres) : null;
  const endFormatted = endMetres !== null ? formatChainage(endMetres) : null;
  const lengthMetres =
    startMetres !== null && endMetres !== null && endMetres >= startMetres
      ? endMetres - startMetres
      : null;

  const handleFilesSelected = (files: FileList | null) => {
    if (!files) return;
    const added: PhotoItem[] = Array.from(files).map((file) => ({
      id: `${Date.now()}-${file.name}`,
      name: file.name,
      size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      url: URL.createObjectURL(file),
      alt: file.name,
      file,
    }));
    setPhotos((prev) => [...prev, ...added]);
  };

  const buildRfiRecord = (status: 'Draft' | 'Submitted', id: string): ContractorRFI => {
    const shortPkg = packageName.split('—')[0].trim();
    const shortLayer =
      layer.match(/\(([^)]+)\)/)?.[1] || layer;
    return {
      id,
      packageName: shortPkg,
      projectName,
      layer,
      layerShort: shortLayer,
      startChainage: startFormatted?.chainage ?? startChainage,
      endChainage: endFormatted?.chainage ?? endChainage,
      startKm: startFormatted?.km ?? '0.000 km',
      endKm: endFormatted?.km ?? '0.000 km',
      lengthMetres: lengthMetres ?? 0,
      submittedDate: status === 'Draft' ? '—' : '02 Dec 2026',
      updatedDate: '02 Dec 2026',
      status,
      description: workDescription,
      assignedEngineer: 'Er. R. Kulkarni',
    };
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workDescription.trim() || lengthMetres === null) {
      setFormError('Please enter valid chainage values and a work description.');
      return;
    }
    setFormError(null);
    setShowConfirmModal(true);
  };

  const uploadAttachedFiles = async (rfiId: string) => {
    for (const p of photos) {
      if (p.file) {
        await uploadRFIPhotoOnBackend(rfiId, p.file, p.id, startChainage, p.name);
      }
    }
  };

  const handleConfirmSubmit = async () => {
    setSubmitting(true);
    const newId = `RFI-2026-${Math.floor(420 + Math.random() * 70)}`;
    let created = buildRfiRecord('Submitted', newId);
    try {
      if (getAuthToken()) {
        try {
          created = await createRFIOnBackend({
            projectName,
            packageName: packageName.split('—')[0].trim(),
            chainageFrom: startChainage,
            chainageTo: endChainage,
            layer,
            description: workDescription,
            remarks,
            status: 'Submitted',
            targetLat: parseFloat(targetLat) || 28.6139,
            targetLng: parseFloat(targetLng) || 77.209,
          });
          await uploadAttachedFiles(created.id);
        } catch {
          // Fallback to local state if backend is unavailable
        }
      }
      onCreateRFI(created);
      setShowConfirmModal(false);
      setDraftSaved(false);
      setSubmittedId(created.id);
      setShowSuccessModal(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDraft = async () => {
    const draftId = `RFI-2026-${Math.floor(420 + Math.random() * 70)}`;
    let created = buildRfiRecord('Draft', draftId);
    if (getAuthToken()) {
      try {
        created = await createRFIOnBackend({
          projectName,
          packageName: packageName.split('—')[0].trim(),
          chainageFrom: startChainage,
          chainageTo: endChainage,
          layer,
          description: workDescription,
          remarks,
          status: 'Draft',
          targetLat: parseFloat(targetLat) || 28.6139,
          targetLng: parseFloat(targetLng) || 77.209,
        });
        await uploadAttachedFiles(created.id);
      } catch {
        // Fallback to local state if backend is unavailable
      }
    }
    onCreateRFI(created);
    setSubmittedId(null);
    setDraftSaved(true);
  };

  return (
    <PortalLayout pageTitle="Create New RFI">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-6 max-w-5xl w-full mx-auto">
        {/* Breadcrumb & Subtitle */}
        <div className="flex flex-col gap-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12px] font-medium">
            <Link to="/dashboard" className="text-action hover:text-action-hover">
              Dashboard
            </Link>
            <span className="text-on-surface-variant">/</span>
            <span className="text-on-surface-variant">Create New RFI</span>
          </nav>
          <p className="text-[14px] text-on-surface-variant">
            Submit a new Request for Inspection for completed construction work.
          </p>
        </div>

        {/* Submission Success Banner */}
        {submittedId && (
          <div
            role="status"
            className="bg-success-container border border-success/30 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4"
          >
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-2xl text-on-success-container shrink-0">
                check_circle
              </span>
              <div className="flex flex-col gap-1">
                <span className="text-[16px] font-semibold text-on-success-container">
                  RFI Submitted Successfully
                </span>
                <p className="text-[14px] text-on-success-container">
                  Your inspection request has been queued for the Resident Engineer. Generated RFI
                  ID: <strong className="font-semibold tabular-nums">{submittedId}</strong>
                </p>
              </div>
            </div>
            <Link
              to="/dashboard"
              className="text-[13px] font-medium text-on-success-container underline whitespace-nowrap"
            >
              Return to Dashboard
            </Link>
          </div>
        )}

        {/* Draft Saved Banner */}
        {draftSaved && (
          <div
            role="status"
            className="bg-info-container border border-action/30 rounded-xl p-4 flex items-center gap-3"
          >
            <span className="material-symbols-outlined text-xl text-on-info-container">save</span>
            <span className="text-[14px] text-on-info-container">
              Draft saved locally. You can resume and submit this RFI anytime from My RFIs.
            </span>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="flex flex-col gap-4 sm:gap-6" noValidate>
          {/* Section A: Project Information */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1 border-b border-outline-variant pb-4">
              <h2 className="text-[16px] font-semibold text-on-surface">Project Information</h2>
              <p className="text-[12px] text-on-surface-variant">
                Select the highway corridor and work package for this inspection request.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-on-surface">
                  Project Name <span className="text-error">*</span>
                </span>
                <select
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
                >
                  <option value="NH-44 Four-Laning & Bypass Corridor">
                    NH-44 Four-Laning &amp; Bypass Corridor
                  </option>
                  <option value="SH-17 Expressway Expansion">SH-17 Expressway Expansion</option>
                  <option value="Outer Ring Road Package B">Outer Ring Road Package B</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-on-surface">
                  Package Name <span className="text-error">*</span>
                </span>
                <select
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
                >
                  <option value="NH-44 Pkg 3 — Flyover & Approaches">
                    NH-44 Pkg 3 — Flyover &amp; Approaches
                  </option>
                  <option value="NH-44 Pkg 1 — Mainline Carriageway">
                    NH-44 Pkg 1 — Mainline Carriageway
                  </option>
                  <option value="NH-44 Pkg 2 — Grade-Separated Interchange">
                    NH-44 Pkg 2 — Grade-Separated Interchange
                  </option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 md:col-span-2">
                <span className="text-[13px] font-medium text-on-surface">Contractor Name</span>
                <input
                  type="text"
                  value={`${CONTRACTOR_PROFILE.companyName} (${CONTRACTOR_PROFILE.contractorId})`}
                  readOnly
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface text-[14px] text-on-surface-variant cursor-not-allowed"
                />
              </label>
            </div>
          </section>

          {/* Section B: Inspection Location */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1 border-b border-outline-variant pb-4">
              <h2 className="text-[16px] font-semibold text-on-surface">
                Where is the work located?
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Chainage identifies the exact location along the project road, measured from its
                starting point.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-on-surface">
                  Starting Chainage <span className="text-error">*</span>
                </span>
                <input
                  type="text"
                  value={startChainage}
                  onChange={(e) => setStartChainage(e.target.value)}
                  placeholder="e.g. 2+000"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface tabular-nums focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-on-surface">
                  Ending Chainage <span className="text-error">*</span>
                </span>
                <input
                  type="text"
                  value={endChainage}
                  onChange={(e) => setEndChainage(e.target.value)}
                  placeholder="e.g. 2+500"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface tabular-nums focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
                />
              </label>
            </div>

            <div className="bg-surface border border-outline-variant rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-[12px] font-medium text-on-surface-variant">Starting</span>
                <span className="text-[14px] font-semibold text-on-surface tabular-nums">
                  {startFormatted ? `${startFormatted.chainage} (${startFormatted.km})` : '—'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[12px] font-medium text-on-surface-variant">Ending</span>
                <span className="text-[14px] font-semibold text-on-surface tabular-nums">
                  {endFormatted ? `${endFormatted.chainage} (${endFormatted.km})` : '—'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[12px] font-medium text-on-surface-variant">
                  Total Section Length
                </span>
                <span className="text-[14px] font-semibold text-primary tabular-nums">
                  {lengthMetres !== null ? `${lengthMetres} metres` : 'Invalid range'}
                </span>
              </div>
            </div>

            <div className="border-t border-outline-variant pt-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[13px] font-medium text-on-surface">
                    Target Site GPS Coordinates
                  </span>
                  <p className="text-[12px] text-on-surface-variant">
                    Used to verify the inspecting engineer is within 200 m of the site.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={gpsLoading}
                  onClick={() => {
                    if (!navigator.geolocation) {
                      setFormError('Geolocation is not supported by your browser.');
                      return;
                    }
                    setGpsLoading(true);
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        setTargetLat(pos.coords.latitude.toFixed(6));
                        setTargetLng(pos.coords.longitude.toFixed(6));
                        setGpsLoading(false);
                      },
                      () => {
                        setFormError('Unable to read browser location. Enter coordinates manually.');
                        setGpsLoading(false);
                      },
                      { enableHighAccuracy: true, timeout: 8000 }
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[12px] font-medium text-action hover:bg-surface-container-low cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">my_location</span>
                  <span>{gpsLoading ? 'Locating...' : 'Use Current Location'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-on-surface-variant">
                    Target Latitude
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={targetLat}
                    onChange={(e) => setTargetLat(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface tabular-nums focus:border-action focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-on-surface-variant">
                    Target Longitude
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={targetLng}
                    onChange={(e) => setTargetLng(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface tabular-nums focus:border-action focus:outline-none"
                  />
                </label>
              </div>
            </div>
          </section>

          {/* Section C: Construction Details */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1 border-b border-outline-variant pb-4">
              <h2 className="text-[16px] font-semibold text-on-surface">Construction Details</h2>
              <p className="text-[12px] text-on-surface-variant">
                Specify the highway pavement or structural layer and describe the completed work.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 max-w-md">
                <span className="text-[13px] font-medium text-on-surface">
                  Layer <span className="text-error">*</span>
                </span>
                <select
                  value={layer}
                  onChange={(e) => setLayer(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
                >
                  <option value="Subgrade">Subgrade</option>
                  <option value="Granular Sub-base (GSB)">Granular Sub-base (GSB)</option>
                  <option value="Wet Mix Macadam (WMM)">Wet Mix Macadam (WMM)</option>
                  <option value="Dense Bituminous Macadam (DBM)">
                    Dense Bituminous Macadam (DBM)
                  </option>
                  <option value="Bituminous Concrete (BC)">Bituminous Concrete (BC)</option>
                  <option value="Other">Other</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-on-surface">
                  Work Description <span className="text-error">*</span>
                </span>
                <textarea
                  rows={4}
                  value={workDescription}
                  onChange={(e) => setWorkDescription(e.target.value)}
                  placeholder="Describe the completed construction activity, compacted thickness, equipment used, and readiness for field testing..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface placeholder:text-outline focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-on-surface">
                  Remarks <span className="text-[12px] text-on-surface-variant">(Optional)</span>
                </span>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Add any access instructions, traffic diversion notes, or lab test references..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface placeholder:text-outline focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* Section D: Upload Site Photos */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1 border-b border-outline-variant pb-4">
              <h2 className="text-[16px] font-semibold text-on-surface">Upload Site Photos</h2>
              <p className="text-[12px] text-on-surface-variant">
                Attach clear site photographs showing layer preparation, survey pegs, and finished
                surface.
              </p>
            </div>

            <div className="border-2 border-dashed border-outline-variant rounded-xl bg-surface p-5 sm:p-8 flex flex-col items-center justify-center text-center gap-2 hover:border-action transition-colors">
              <div className="w-12 h-12 rounded-full bg-info-container text-on-info-container flex items-center justify-center">
                <span className="material-symbols-outlined text-2xl">cloud_upload</span>
              </div>
              <span className="text-[14px] font-semibold text-on-surface">
                Drag and drop site photos here
              </span>
              <span className="text-[12px] text-on-surface-variant">
                Accepted formats: JPG, PNG, WEBP · Maximum file size: 10 MB per image
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => handleFilesSelected(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low cursor-pointer text-[14px] font-semibold"
              >
                <span className="material-symbols-outlined text-lg text-on-surface-variant">
                  folder_open
                </span>
                <span>Browse Files</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {photos.map((photo) => (
                <article
                  key={photo.id}
                  className="border border-outline-variant rounded-xl overflow-hidden bg-surface-container-lowest flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-surface overflow-hidden">
                    <img
                      src={photo.url}
                      alt={photo.alt}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="text-[12px] font-medium text-on-surface truncate">
                        {photo.name}
                      </span>
                      <span className="text-[12px] text-on-surface-variant">{photo.size}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewPhoto({ url: photo.url, name: photo.name })}
                        aria-label={`Preview ${photo.name}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-action hover:bg-surface-container-low cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-lg">zoom_in</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotos((prev) => prev.filter((item) => item.id !== photo.id))
                        }
                        aria-label={`Remove ${photo.name}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-error hover:bg-error-container cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-lg">delete</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {formError && (
            <p role="alert" className="text-[12px] text-error font-medium">
              {formError}
            </p>
          )}

          {/* Section E: Submission Actions */}
          <section className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4 pt-2 pb-6">
            <span className="text-[12px] text-on-surface-variant">
              Fields marked with <span className="text-error">*</span> are required for inspection
              scheduling.
            </span>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low cursor-pointer text-[13px] sm:text-[14px] font-semibold"
              >
                Save as Draft
              </button>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 rounded-lg bg-action text-on-action hover:bg-action-hover cursor-pointer text-[13px] sm:text-[14px] font-semibold"
              >
                Submit RFI
              </button>
            </div>
          </section>
        </form>
      </main>

      {/* Confirmation Dialog Modal */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl max-w-md w-full p-6 flex flex-col gap-4 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-info-container text-on-info-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-xl">fact_check</span>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-[16px] font-semibold text-on-surface">
                  Confirm RFI Submission
                </h3>
                <p className="text-[14px] text-on-surface-variant">
                  Are you sure you want to submit this RFI for inspection?
                </p>
              </div>
            </div>

            <div className="bg-surface border border-outline-variant rounded-lg p-3.5 flex flex-col gap-1">
              <span className="text-[12px] font-medium text-on-surface-variant">
                Inspection Summary
              </span>
              <span className="text-[12px] text-on-surface tabular-nums">
                {layer} · {startChainage} to {endChainage} ({lengthMetres ?? 0} metres)
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-medium text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSubmit}
                className="px-5 py-2 rounded-lg bg-action text-[13px] font-medium text-on-action hover:bg-action-hover cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Animated Success Popup Modal */}
      {showSuccessModal && submittedId && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="RFI submitted successfully"
        >
          <div className="rfi-modal-pop bg-surface-container-lowest border border-outline-variant rounded-2xl max-w-md w-full p-5 sm:p-7 flex flex-col items-center text-center gap-4 sm:gap-5 shadow-xl">
            <div className="relative flex items-center justify-center w-20 h-20">
              <span className="rfi-pulse-ring absolute inset-0 rounded-full bg-success/25" />
              <div className="w-20 h-20 rounded-full bg-success-container flex items-center justify-center">
                <svg className="w-12 h-12" viewBox="0 0 52 52" fill="none" aria-hidden="true">
                  <circle
                    className="rfi-circle-stroke"
                    cx="26"
                    cy="26"
                    r="23"
                    stroke="#15803D"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <path
                    className="rfi-check-stroke"
                    d="M15 27.5L22.5 34.5L37.5 18.5"
                    stroke="#15803D"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="inline-flex items-center justify-center self-center px-3 py-1 rounded-full bg-success-container text-[12px] font-semibold text-on-success-container tabular-nums">
                {submittedId}
              </span>
              <h3 className="text-[22px] leading-[28px] font-semibold text-on-surface mt-1">
                RFI Submitted Successfully!
              </h3>
              <p className="text-[14px] text-on-surface-variant">
                Your inspection request has been saved and dispatched to the Resident Engineer.
              </p>
            </div>

            <div className="w-full bg-surface border border-outline-variant rounded-xl p-3.5 text-left flex flex-col gap-1.5 text-[12px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-on-surface-variant shrink-0">Package &amp; Layer</span>
                <span className="font-medium text-on-surface text-right">{layer}</span>
              </div>
              <div className="flex items-center justify-between gap-3 tabular-nums">
                <span className="text-on-surface-variant shrink-0">Chainage Scope</span>
                <span className="font-medium text-on-surface text-right">
                  {startChainage} → {endChainage} ({lengthMetres ?? 0} m)
                </span>
              </div>
            </div>

            <div className="w-full flex flex-col sm:flex-row items-center gap-2.5 pt-1">
              <Link
                to={`/rfis/${submittedId}`}
                className="w-full sm:flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-action text-[13px] font-semibold text-on-action hover:bg-action-hover"
              >
                <span>View RFI Details</span>
                <span className="material-symbols-outlined text-base">arrow_forward</span>
              </Link>
              <Link
                to="/my-rfis"
                className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-semibold text-on-surface hover:bg-surface-container-low"
              >
                My RFIs
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="text-[12px] font-medium text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              Close &amp; Create Another
            </button>
          </div>
        </div>
      )}

      {/* Photo Preview Lightbox Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl max-w-2xl w-full overflow-hidden flex flex-col shadow-lg">
            <div className="px-5 py-3.5 border-b border-outline-variant flex items-center justify-between gap-4">
              <span className="text-[16px] font-semibold text-on-surface">
                {previewPhoto.name}
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                aria-label="Close preview"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>
            <div className="p-4 bg-surface flex items-center justify-center">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.name}
                className="max-h-96 w-auto rounded object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
