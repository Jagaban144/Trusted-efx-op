import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Bell,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  Upload,
  User,
} from 'lucide-react';
import {
  ALLOWED_ID_MIME_TYPES,
  CURRENCIES,
  CurrencyCode,
  IdDocType,
  IdFileMimeType,
  MAX_ID_FILE_BYTES,
  Portfolio,
  UserProfile,
} from '../types/broker';
import { formatAuthError } from '../lib/firebase';

type SettingsTab = 'verification' | 'profile' | 'security' | 'preferences';

interface SettingsViewProps {
  profile: UserProfile;
  portfolio: Portfolio;
  emailVerified: boolean;
  canChangePassword: boolean;
  isAdmin: boolean;
  onUpdateProfile: (
    patch: Partial<
      Pick<
        UserProfile,
        | 'displayName'
        | 'firstName'
        | 'surname'
        | 'username'
        | 'dateOfBirth'
        | 'currency'
        | 'phone'
        | 'country'
        | 'city'
        | 'postalCode'
        | 'address'
        | 'occupation'
        | 'twoFactorEnabled'
        | 'notifyEmails'
        | 'notifyAlerts'
      >
    >
  ) => Promise<void>;
  onSubmitVerification: (payload: {
    idDocType: IdDocType;
    idDocNumber: string;
    idFileName?: string;
    idFileSizeBytes?: number;
    idFileMimeType?: IdFileMimeType;
    idFileUploadedAtMs?: number;
    proofOfAddressFileName?: string;
    country: string;
    city?: string;
    postalCode?: string;
    address: string;
    phone: string;
    occupation: string;
    dateOfBirth?: string;
  }) => Promise<void>;
  onToggleWOtp: (enabled: boolean) => Promise<void>;
  onSendVerificationEmail: () => Promise<void>;
  onSendPasswordReset: () => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onExportCsv: () => void;
  onExportJson: () => void;
  onSignOut: () => Promise<void>;
  onOpenAdmin?: () => void;
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SettingsView({
  profile,
  portfolio,
  emailVerified,
  canChangePassword,
  isAdmin,
  onUpdateProfile,
  onSubmitVerification,
  onToggleWOtp,
  onSendVerificationEmail,
  onSendPasswordReset,
  onChangePassword,
  onExportCsv,
  onExportJson,
  onSignOut,
  onOpenAdmin,
}: SettingsViewProps) {
  const [tab, setTab] = useState<SettingsTab>('verification');
  const [busy, setBusy] = useState(false);

  // Profile fields
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [firstName, setFirstName] = useState(profile.firstName);
  const [surname, setSurname] = useState(profile.surname);
  const [username, setUsername] = useState(profile.username);
  const [dateOfBirth, setDateOfBirth] = useState(profile.dateOfBirth);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [phone, setPhone] = useState(profile.phone);
  const [country, setCountry] = useState(profile.country);
  const [city, setCity] = useState(profile.city);
  const [postalCode, setPostalCode] = useState(profile.postalCode);
  const [address, setAddress] = useState(profile.address);
  const [occupation, setOccupation] = useState(profile.occupation);

  // KYC & ID Upload fields
  const [idDocType, setIdDocType] = useState<IdDocType>(profile.idDocType || 'passport');
  const [idDocNumber, setIdDocNumber] = useState(profile.idDocNumber);
  const [idFileName, setIdFileName] = useState(profile.idFileName);
  const [idFileSizeBytes, setIdFileSizeBytes] = useState(profile.idFileSizeBytes);
  const [idFileMimeType, setIdFileMimeType] = useState<IdFileMimeType>(profile.idFileMimeType);
  const [idFileUploadedAtMs, setIdFileUploadedAtMs] = useState<number | undefined>(profile.idFileUploadedAtMs);
  const [proofOfAddressFileName, setProofOfAddressFileName] = useState(profile.proofOfAddressFileName);
  const [idPreviewUrl, setIdPreviewUrl] = useState<string | null>(null);
  const [kycError, setKycError] = useState<string | null>(null);

  // Change password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setFirstName(profile.firstName);
    setSurname(profile.surname);
    setUsername(profile.username);
    setDateOfBirth(profile.dateOfBirth);
    setCurrency(profile.currency);
    setPhone(profile.phone);
    setCountry(profile.country);
    setCity(profile.city);
    setPostalCode(profile.postalCode);
    setAddress(profile.address);
    setOccupation(profile.occupation);
    if (profile.idDocType) setIdDocType(profile.idDocType);
    setIdDocNumber(profile.idDocNumber);
    setIdFileName(profile.idFileName);
    setIdFileSizeBytes(profile.idFileSizeBytes);
    setIdFileMimeType(profile.idFileMimeType);
    setIdFileUploadedAtMs(profile.idFileUploadedAtMs);
    setProofOfAddressFileName(profile.proofOfAddressFileName);
  }, [profile]);

  useEffect(() => {
    return () => {
      if (idPreviewUrl) URL.revokeObjectURL(idPreviewUrl);
    };
  }, [idPreviewUrl]);

  const handleIdFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setKycError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_ID_MIME_TYPES.includes(file.type as IdFileMimeType)) {
      setKycError('Upload a PNG, JPG, WEBP image or PDF document.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_ID_FILE_BYTES) {
      setKycError('Selected file must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    if (idPreviewUrl) URL.revokeObjectURL(idPreviewUrl);
    setIdPreviewUrl(file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
    setIdFileName(file.name.slice(0, 120));
    setIdFileSizeBytes(file.size);
    setIdFileMimeType(file.type as IdFileMimeType);
    setIdFileUploadedAtMs(Date.now());
  };

  const handleProofFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setKycError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_ID_MIME_TYPES.includes(file.type as IdFileMimeType)) {
      setKycError('Proof of address must be a PNG, JPG, WEBP image or PDF.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_ID_FILE_BYTES) {
      setKycError('Proof of address file must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    setProofOfAddressFileName(file.name.slice(0, 120));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const combinedName =
        displayName.trim() || `${firstName.trim()} ${surname.trim()}`.trim() || 'Account Holder';
      await onUpdateProfile({
        displayName: combinedName,
        firstName,
        surname,
        username: username.replace(/[^a-zA-Z0-9._-]/g, ''),
        dateOfBirth,
        currency,
        phone,
        country,
        city,
        postalCode,
        address,
        occupation,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setKycError(null);
    if (!idDocNumber.trim()) {
      setKycError('Enter a document reference ID (avoid real government numbers).');
      return;
    }
    if (!country.trim()) {
      setKycError('Enter your country of residence.');
      return;
    }
    setBusy(true);
    try {
      await onSubmitVerification({
        idDocType,
        idDocNumber,
        idFileName,
        idFileSizeBytes,
        idFileMimeType,
        idFileUploadedAtMs,
        proofOfAddressFileName,
        country,
        city,
        postalCode,
        address,
        phone,
        occupation,
        dateOfBirth,
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);
    if (!currentPassword) {
      setPwError('Enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setPwBusy(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwSuccess('Password updated successfully.');
    } catch (err) {
      setPwError(formatAuthError(err));
    } finally {
      setPwBusy(false);
    }
  };

  const statusMeta =
    profile.verificationStatus === 'verified'
      ? { label: 'Verified', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: BadgeCheck }
      : profile.verificationStatus === 'pending'
        ? { label: 'Pending Review', cls: 'bg-blue-50 text-[#003580] border-blue-200', icon: Clock }
        : profile.verificationStatus === 'rejected'
          ? { label: 'Action Required', cls: 'bg-rose-50 text-rose-800 border-rose-200', icon: AlertTriangle }
          : { label: 'Unverified', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: FileCheck2 };
  const StatusIcon = statusMeta.icon;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight">
            Settings &amp; Verification
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage identity verification, ID credentials, profile details, password security, and preferences.
          </p>
        </div>
        <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium w-fit ${statusMeta.cls}`}>
          <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            KYC: {statusMeta.label} · {profile.verificationTier.replace('_', ' ').toUpperCase()}
          </span>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div
        className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 w-fit"
        role="tablist"
        aria-label="Settings sections"
      >
        {[
          { id: 'verification' as SettingsTab, label: 'Verification & ID', icon: FileCheck2 },
          { id: 'profile' as SettingsTab, label: 'Profile', icon: User },
          { id: 'security' as SettingsTab, label: 'Security & Password', icon: Lock },
          { id: 'preferences' as SettingsTab, label: 'Preferences', icon: Bell },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                active ? 'bg-white text-[#0A192F] shadow-xs' : 'text-slate-600 hover:text-[#0A192F]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'verification' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSubmitKyc} className="lg:col-span-7 card-elevated rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0A192F]">
                Identity Verification (KYC)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Submit document details and upload credential references (PNG, JPG, WEBP, or PDF up to 5 MB). Only document metadata syncs to your account record; previews stay local to this browser session.
              </p>
            </div>

            {profile.verificationNote && (
              <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-blue-100 text-xs text-[#003580]">
                <p className="font-medium">Reviewer note:</p>
                <p className="mt-0.5">{profile.verificationNote}</p>
              </div>
            )}

            {kycError && (
              <p role="alert" className="text-xs px-3 py-2 rounded-lg bg-rose-50 text-rose-800">
                {kycError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="kyc-doc-type" className="block text-xs font-medium text-[#0A192F] mb-1">
                  Document type
                </label>
                <select
                  id="kyc-doc-type"
                  value={idDocType}
                  onChange={(e) => setIdDocType(e.target.value as IdDocType)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] bg-white focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                >
                  <option value="passport">Passport</option>
                  <option value="national_id">National ID</option>
                  <option value="drivers_license">Driver&apos;s License</option>
                </select>
              </div>

              <div>
                <label htmlFor="kyc-doc-num" className="block text-xs font-medium text-[#0A192F] mb-1">
                  Document reference code
                </label>
                <input
                  id="kyc-doc-num"
                  type="text"
                  maxLength={40}
                  value={idDocNumber}
                  onChange={(e) => setIdDocNumber(e.target.value)}
                  placeholder="e.g. REF-ID-8421"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </div>
            </div>

            {/* ID & Proof of Address Upload Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 space-y-2">
                <label htmlFor="kyc-id-file" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A192F] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#0066FF]" aria-hidden="true" />
                  Upload ID Document
                </label>
                <input
                  id="kyc-id-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={handleIdFileSelect}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-[#0A192F] file:text-white file:text-xs file:font-medium hover:file:bg-[#0D2342] cursor-pointer"
                />
                {idFileName && (
                  <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 break-all">
                    <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {idFileName}
                      {idFileSizeBytes > 0 ? ` (${formatFileSize(idFileSizeBytes)})` : ''}
                    </span>
                  </p>
                )}
              </div>

              <div className="p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 space-y-2">
                <label htmlFor="kyc-poa-file" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A192F] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#0066FF]" aria-hidden="true" />
                  Proof of Address (optional)
                </label>
                <input
                  id="kyc-poa-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={handleProofFileSelect}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-[#0A192F] file:text-white file:text-xs file:font-medium hover:file:bg-[#0D2342] cursor-pointer"
                />
                {proofOfAddressFileName && (
                  <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 break-all">
                    <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{proofOfAddressFileName}</span>
                  </p>
                )}
              </div>
            </div>

            {idPreviewUrl && (
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 p-2 max-w-xs">
                <img
                  src={idPreviewUrl}
                  alt="Selected identity document preview"
                  className="w-full h-36 object-cover rounded-lg"
                />
                <p className="text-[11px] text-slate-500 mt-1.5">Local session preview only</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="kyc-country" className="block text-xs font-medium text-[#0A192F] mb-1">
                  Country of residence
                </label>
                <input
                  id="kyc-country"
                  type="text"
                  maxLength={80}
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="e.g. United Kingdom"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </div>
              <div>
                <label htmlFor="kyc-phone" className="block text-xs font-medium text-[#0A192F] mb-1">
                  Phone number
                </label>
                <input
                  id="kyc-phone"
                  type="tel"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 0100"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="kyc-city" className="block text-xs font-medium text-[#0A192F] mb-1">
                  City
                </label>
                <input
                  id="kyc-city"
                  type="text"
                  maxLength={80}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. London"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </div>
              <div>
                <label htmlFor="kyc-postal" className="block text-xs font-medium text-[#0A192F] mb-1">
                  Postal / ZIP code
                </label>
                <input
                  id="kyc-postal"
                  type="text"
                  maxLength={24}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="e.g. SW1A 1AA"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="kyc-address" className="block text-xs font-medium text-[#0A192F] mb-1">
                Residential address
              </label>
              <input
                id="kyc-address"
                type="text"
                maxLength={160}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street address"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] disabled:opacity-60 text-white text-sm font-medium transition-colors"
            >
              {busy
                ? 'Submitting...'
                : profile.verificationStatus === 'pending'
                  ? 'Update Verification Submission'
                  : 'Submit for Verification'}
            </button>
          </form>

          <aside className="lg:col-span-5 space-y-4">
            <div className="card-elevated rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-[#0A192F]">Verification Checklist</h3>
              <ul className="space-y-3 text-sm">
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">Email verification</span>
                  <span className={emailVerified ? 'text-xs font-medium text-emerald-700' : 'text-xs font-medium text-amber-700'}>
                    {emailVerified ? 'Verified' : 'Unverified'}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">Identity document</span>
                  <span className="text-xs font-medium text-[#0A192F]">{statusMeta.label}</span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">ID file attached</span>
                  <span className="text-xs font-medium text-[#0A192F] truncate max-w-[160px]">
                    {idFileName || 'None yet'}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">Account status</span>
                  <span className="text-xs font-medium capitalize text-[#0A192F]">
                    {profile.accountStatus.replace('_', ' ')}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">Account code</span>
                  <span className="font-mono text-xs text-slate-600">{profile.accountCode}</span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">Withdrawal lock</span>
                  <span className={portfolio.withdrawalLocked ? 'text-xs font-medium text-rose-700' : 'text-xs font-medium text-emerald-700'}>
                    {portfolio.withdrawalLocked ? 'Temporarily Locked' : 'Unlocked'}
                  </span>
                </li>
              </ul>

              {!emailVerified && (
                <button
                  type="button"
                  onClick={onSendVerificationEmail}
                  className="w-full py-2.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#003580] text-xs font-medium transition-colors"
                >
                  Send Email Verification Link
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="card-elevated rounded-2xl p-6 max-w-2xl space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#0A192F]">Profile Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-first" className="block text-xs font-medium text-[#0A192F] mb-1">
                First name
              </label>
              <input
                id="prof-first"
                type="text"
                maxLength={60}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
            <div>
              <label htmlFor="prof-surname" className="block text-xs font-medium text-[#0A192F] mb-1">
                Surname
              </label>
              <input
                id="prof-surname"
                type="text"
                maxLength={60}
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-username" className="block text-xs font-medium text-[#0A192F] mb-1">
                Username
              </label>
              <input
                id="prof-username"
                type="text"
                maxLength={40}
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9._-]/g, ''))}
                placeholder="e.g. jordan.r"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-[#0A192F] mb-1">
                Display name
              </label>
              <input
                id="prof-name"
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-email" className="block text-xs font-medium text-[#0A192F] mb-1">
                Email (login identifier)
              </label>
              <input
                id="prof-email"
                type="email"
                readOnly
                value={profile.email}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-600"
              />
            </div>
            <div>
              <label htmlFor="prof-dob" className="block text-xs font-medium text-[#0A192F] mb-1">
                Date of birth
              </label>
              <input
                id="prof-dob"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-phone" className="block text-xs font-medium text-[#0A192F] mb-1">
                Phone number
              </label>
              <input
                id="prof-phone"
                type="tel"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
            <div>
              <label htmlFor="prof-currency" className="block text-xs font-medium text-[#0A192F] mb-1">
                Display currency
              </label>
              <select
                id="prof-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] bg-white focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prof-country" className="block text-xs font-medium text-[#0A192F] mb-1">
                Country
              </label>
              <input
                id="prof-country"
                type="text"
                maxLength={80}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
            <div>
              <label htmlFor="prof-city" className="block text-xs font-medium text-[#0A192F] mb-1">
                City
              </label>
              <input
                id="prof-city"
                type="text"
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
            <div>
              <label htmlFor="prof-postal" className="block text-xs font-medium text-[#0A192F] mb-1">
                Postal / ZIP
              </label>
              <input
                id="prof-postal"
                type="text"
                maxLength={24}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-address" className="block text-xs font-medium text-[#0A192F] mb-1">
                Street address
              </label>
              <input
                id="prof-address"
                type="text"
                maxLength={160}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
            <div>
              <label htmlFor="prof-occupation" className="block text-xs font-medium text-[#0A192F] mb-1">
                Occupation
              </label>
              <input
                id="prof-occupation"
                type="text"
                maxLength={80}
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-sm font-medium transition-colors"
          >
            {busy ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}

      {tab === 'security' && (
        <div className="max-w-2xl space-y-4">
          <div className="card-elevated rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#0A192F]">Security Controls</h2>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100">
              <div>
                <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0A192F]">
                  <ShieldCheck className="w-4 h-4 text-[#0066FF]" aria-hidden="true" />
                  W-OTP debit protection
                </p>
                <p className="text-xs text-slate-500">Require a 6-digit code before outbound wires and withdrawals</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={portfolio.wOtpEnabled}
                onClick={() => onToggleWOtp(!portfolio.wOtpEnabled)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                  portfolio.wOtpEnabled ? 'bg-[#0066FF] text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {portfolio.wOtpEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100">
              <div>
                <p className="text-sm font-medium text-[#0A192F]">Two-factor preference</p>
                <p className="text-xs text-slate-500">Flag account as 2FA-preferred for high-value actions</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={profile.twoFactorEnabled}
                onClick={() => onUpdateProfile({ twoFactorEnabled: !profile.twoFactorEnabled })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                  profile.twoFactorEnabled ? 'bg-[#0066FF] text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {profile.twoFactorEnabled ? 'Enabled' : 'Off'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onSendPasswordReset}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-[#0A192F]"
              >
                <KeyRound className="w-4 h-4 text-[#0066FF]" aria-hidden="true" />
                Send Password Reset Email
              </button>

              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-sm font-medium"
                >
                  Open Admin Control Center
                </button>
              )}
            </div>
          </div>

          <div className="card-elevated rounded-2xl p-6 space-y-4">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0A192F]">Change Password</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {canChangePassword
                  ? 'Update your account password securely. Your password is encrypted by Firebase Authentication.'
                  : 'Your account currently signs in with Google. Use the reset email button above to configure a separate email password.'}
              </p>
            </div>

            {canChangePassword && (
              <form onSubmit={handlePasswordSubmit} className="space-y-3">
                {pwError && (
                  <p role="alert" className="text-xs px-3 py-2 rounded-lg bg-rose-50 text-rose-800">
                    {pwError}
                  </p>
                )}
                {pwSuccess && (
                  <p role="status" className="text-xs px-3 py-2 rounded-lg bg-emerald-50 text-emerald-800">
                    {pwSuccess}
                  </p>
                )}

                <div>
                  <label htmlFor="pw-current" className="block text-xs font-medium text-[#0A192F] mb-1">
                    Current password
                  </label>
                  <div className="relative">
                    <input
                      id="pw-current"
                      type={showPw ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Hide passwords' : 'Show passwords'}
                      className="p-1.5 text-slate-400 hover:text-[#0A192F] absolute right-2 top-1/2 -translate-y-1/2"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="pw-new" className="block text-xs font-medium text-[#0A192F] mb-1">
                      New password
                    </label>
                    <input
                      id="pw-new"
                      type={showPw ? 'text' : 'password'}
                      minLength={6}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pw-confirm" className="block text-xs font-medium text-[#0A192F] mb-1">
                      Confirm new password
                    </label>
                    <input
                      id="pw-confirm"
                      type={showPw ? 'text' : 'password'}
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={pwBusy}
                  className="px-4 py-2.5 rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] disabled:opacity-60 text-white text-sm font-medium transition-colors"
                >
                  {pwBusy ? 'Updating password...' : 'Update Password'}
                </button>
              </form>
            )}
          </div>

          <div className="card-elevated rounded-2xl p-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#0A192F]">Active session</p>
              <p className="text-xs text-slate-500">{profile.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium text-[#0A192F]"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {tab === 'preferences' && (
        <div className="max-w-2xl space-y-4">
          <div className="card-elevated rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#0A192F]">Notifications &amp; Exports</h2>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100">
              <div>
                <p className="text-sm font-medium text-[#0A192F]">Email notifications</p>
                <p className="text-xs text-slate-500">Receive ledger summaries and verification status updates</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={profile.notifyEmails}
                onClick={() => onUpdateProfile({ notifyEmails: !profile.notifyEmails })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                  profile.notifyEmails ? 'bg-[#0066FF] text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {profile.notifyEmails ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-100">
              <div>
                <p className="text-sm font-medium text-[#0A192F]">Security alerts</p>
                <p className="text-xs text-slate-500">In-app notices for debits, profit credits, and timer updates</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={profile.notifyAlerts}
                onClick={() => onUpdateProfile({ notifyAlerts: !profile.notifyAlerts })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                  profile.notifyAlerts ? 'bg-[#0066FF] text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {profile.notifyAlerts ? 'On' : 'Off'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={onExportCsv}
                className="py-2.5 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium text-[#0A192F]"
              >
                Export Ledger CSV
              </button>
              <button
                type="button"
                onClick={onExportJson}
                className="py-2.5 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium text-[#0A192F]"
              >
                Export Full JSON Backup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
