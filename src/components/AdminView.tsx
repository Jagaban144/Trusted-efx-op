import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  History,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  Sparkles,
  Trash2,
  TrendingUp,
  Unlock,
  Upload,
  User,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  ALLOWED_ID_MIME_TYPES,
  AccountStatus,
  AccountTier,
  CURRENCIES,
  CurrencyCode,
  DEFAULT_COUNTDOWN_DURATION_MS,
  DEFAULT_COUNTDOWN_LABEL,
  IdDocType,
  IdFileMimeType,
  MAX_ID_FILE_BYTES,
  ManagedAccount,
  PREPROVISIONED_PRIMARY_BALANCE_USD,
  PREPROVISIONED_PROFIT_BALANCE_USD,
  ProfitOption,
  RegisteredClientSummary,
  VerificationStatus,
  VerificationTier,
} from '../types/broker';
import {
  ClientTxSummary,
  PendingApprovalItem,
  adminDeleteManagedAccount,
  adminReplaceSeededHistory,
  adminReviewTransaction,
  adminSaveManagedAccount,
  adminSetClientAccountStatus,
  adminUpdateRegisteredClient,
  fetchAdminClientTxSummary,
  fetchAdminManagedAccounts,
  fetchAdminPendingApprovals,
  fetchAdminPrivateNote,
  fetchAdminRegisteredClients,
  saveAdminPrivateNote,
} from '../lib/brokerStorage';
import {
  JOHN_PADULA_TWO_TX_COUNT,
  JOHN_REGULAR_TX_COUNT,
  buildJohnPadulaTwoTxHistory,
  buildJohnRegularHistory,
  isJohnPadulaClient,
} from '../utils/johnRegularHistory';
import { formatAuthError, sendResetPassword } from '../lib/firebase';
import {
  formatAssetUnits,
  formatFiat,
  generateReferenceCode,
  generateSafeId,
  getAccountLabel,
  getTxLabel,
  inferTxAsset,
} from '../utils/brokerMath';
import { CountdownBanner } from './CountdownBanner';

interface AdminViewProps {
  adminUid: string;
  adminEmail: string;
  canChangeOwnPassword: boolean;
  currency: CurrencyCode;
  onNotify: (msg: string) => void;
  onChangeOwnPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onSendOwnPasswordReset: () => Promise<void>;
  onOwnAccountUpdated: () => Promise<void>;
}

type AdminRecord =
  | { kind: 'managed'; id: string; data: ManagedAccount }
  | { kind: 'registered'; id: string; data: RegisteredClientSummary };

type ClientEditorTab = 'profile' | 'balances' | 'security';

interface EditorState {
  displayName: string;
  firstName: string;
  surname: string;
  username: string;
  dateOfBirth: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  postalCode: string;
  address: string;
  occupation: string;
  idDocType: IdDocType;
  idDocNumber: string;
  idFileName: string;
  idFileSizeBytes: number;
  idFileMimeType: IdFileMimeType;
  idFileUploadedAtMs?: number;
  proofOfAddressFileName: string;
  idSubmittedAtMs?: number;
  accountCode: string;
  currency: CurrencyCode;
  accountStatus: AccountStatus;
  accountTier: AccountTier;
  verificationStatus: VerificationStatus;
  verificationTier: VerificationTier;
  verificationNote: string;
  checkingBalanceUsd: string;
  savingsBalanceUsd: string;
  cashBalanceUsd: string;
  profitBalanceUsd: string;
  btcBalance: string;
  ethBalance: string;
  pyusdBalance: string;
  profitOption: ProfitOption;
  profitRatePct: string;
  profitCycleLabel: string;
  wOtpEnabled: boolean;
  withdrawalLocked: boolean;
  countdownLabel: string;
  countdownTargetMs: number;
  countdownActive: boolean;
  notes: string;
  auditCreditUsd: string;
  auditType: 'profit_credit' | 'admin_adjustment';
  auditNote: string;
}

function toDatetimeLocal(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildEditor(rec: AdminRecord): EditorState {
  if (rec.kind === 'managed') {
    const m = rec.data;
    return {
      displayName: m.displayName,
      firstName: m.firstName,
      surname: m.surname,
      username: m.username,
      dateOfBirth: m.dateOfBirth,
      email: m.email,
      phone: m.phone,
      country: m.country,
      city: m.city,
      postalCode: m.postalCode,
      address: m.address,
      occupation: m.occupation,
      idDocType: m.idDocType || 'passport',
      idDocNumber: m.idDocNumber,
      idFileName: m.idFileName,
      idFileSizeBytes: m.idFileSizeBytes,
      idFileMimeType: m.idFileMimeType,
      idFileUploadedAtMs: m.idFileUploadedAtMs,
      proofOfAddressFileName: m.proofOfAddressFileName,
      idSubmittedAtMs: m.idSubmittedAtMs,
      accountCode: m.accountCode,
      currency: m.currency,
      accountStatus: m.accountStatus,
      accountTier: m.accountTier,
      verificationStatus: m.verificationStatus,
      verificationTier: m.verificationTier,
      verificationNote: m.verificationNote,
      checkingBalanceUsd: String(m.checkingBalanceUsd),
      savingsBalanceUsd: String(m.savingsBalanceUsd),
      cashBalanceUsd: String(m.cashBalanceUsd),
      profitBalanceUsd: String(m.profitBalanceUsd),
      btcBalance: String(m.btcBalance),
      ethBalance: String(m.ethBalance),
      pyusdBalance: String(m.pyusdBalance),
      profitOption: m.profitOption,
      profitRatePct: String(m.profitRatePct),
      profitCycleLabel: m.profitCycleLabel,
      wOtpEnabled: m.wOtpEnabled,
      withdrawalLocked: m.withdrawalLocked,
      countdownLabel: m.countdownLabel,
      countdownTargetMs: m.countdownTargetMs,
      countdownActive: m.countdownActive,
      notes: m.notes,
      auditCreditUsd: '',
      auditType: 'profit_credit',
      auditNote: '',
    };
  }
  const { profile, portfolio } = rec.data;
  return {
    displayName: profile.displayName,
    firstName: profile.firstName,
    surname: profile.surname,
    username: profile.username,
    dateOfBirth: profile.dateOfBirth,
    email: profile.email,
    phone: profile.phone,
    country: profile.country,
    city: profile.city,
    postalCode: profile.postalCode,
    address: profile.address,
    occupation: profile.occupation,
    idDocType: profile.idDocType || 'passport',
    idDocNumber: profile.idDocNumber,
    idFileName: profile.idFileName,
    idFileSizeBytes: profile.idFileSizeBytes,
    idFileMimeType: profile.idFileMimeType,
    idFileUploadedAtMs: profile.idFileUploadedAtMs,
    proofOfAddressFileName: profile.proofOfAddressFileName,
    idSubmittedAtMs: profile.idSubmittedAtMs,
    accountCode: profile.accountCode,
    currency: profile.currency,
    accountStatus: profile.accountStatus,
    accountTier: portfolio.accountTier,
    verificationStatus: profile.verificationStatus,
    verificationTier: profile.verificationTier,
    verificationNote: profile.verificationNote,
    checkingBalanceUsd: String(portfolio.checkingBalanceUsd),
    savingsBalanceUsd: String(portfolio.savingsBalanceUsd),
    cashBalanceUsd: String(portfolio.cashBalanceUsd),
    profitBalanceUsd: String(portfolio.profitBalanceUsd),
    btcBalance: String(portfolio.btcBalance),
    ethBalance: String(portfolio.ethBalance),
    pyusdBalance: String(portfolio.pyusdBalance),
    profitOption: portfolio.profitOption,
    profitRatePct: String(portfolio.profitRatePct),
    profitCycleLabel: portfolio.profitCycleLabel,
    wOtpEnabled: portfolio.wOtpEnabled,
    withdrawalLocked: portfolio.withdrawalLocked,
    countdownLabel: profile.countdownLabel,
    countdownTargetMs: profile.countdownTargetMs,
    countdownActive: profile.countdownActive,
    notes: '',
    auditCreditUsd: '',
    auditType: 'profit_credit',
    auditNote: '',
  };
}

export function AdminView({
  adminUid,
  adminEmail,
  canChangeOwnPassword,
  currency,
  onNotify,
  onChangeOwnPassword,
  onSendOwnPasswordReset,
  onOwnAccountUpdated,
}: AdminViewProps) {
  const [adminTab, setAdminTab] = useState<'approvals' | 'clients' | 'password'>('approvals');
  const [editorTab, setEditorTab] = useState<ClientEditorTab>('profile');
  const [managed, setManaged] = useState<ManagedAccount[]>([]);
  const [registered, setRegistered] = useState<RegisteredClientSummary[]>([]);
  const [approvals, setApprovals] = useState<PendingApprovalItem[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [queryText, setQueryText] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'verified' | 'restricted' | 'closed'>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [privateNote, setPrivateNote] = useState('');
  const [idPreviewUrl, setIdPreviewUrl] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showClosePanel, setShowClosePanel] = useState(false);
  const [closePublicNote, setClosePublicNote] = useState('');
  const [closeInternalNote, setCloseInternalNote] = useState('');
  const [sendingClientReset, setSendingClientReset] = useState(false);
  const [clientTxSummary, setClientTxSummary] = useState<ClientTxSummary | null>(null);
  const [loadingTxSummary, setLoadingTxSummary] = useState(false);
  const [seedingHistory, setSeedingHistory] = useState(false);

  // Admin own password state
  const [ownCurrentPw, setOwnCurrentPw] = useState('');
  const [ownNewPw, setOwnNewPw] = useState('');
  const [ownConfirmPw, setOwnConfirmPw] = useState('');
  const [showOwnPw, setShowOwnPw] = useState(false);
  const [ownPwBusy, setOwnPwBusy] = useState(false);
  const [ownPwError, setOwnPwError] = useState<string | null>(null);
  const [ownPwSuccess, setOwnPwSuccess] = useState<string | null>(null);

  // Create managed client quick form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newChecking, setNewChecking] = useState(String(PREPROVISIONED_PRIMARY_BALANCE_USD));
  const [newProfit, setNewProfit] = useState(String(PREPROVISIONED_PROFIT_BALANCE_USD));

  useEffect(() => {
    return () => {
      if (idPreviewUrl) URL.revokeObjectURL(idPreviewUrl);
    };
  }, [idPreviewUrl]);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [mList, rList] = await Promise.all([
        fetchAdminManagedAccounts(adminEmail),
        fetchAdminRegisteredClients(),
      ]);
      setManaged(mList);
      setRegistered(rList);
      const pendingList = await fetchAdminPendingApprovals(rList);
      setApprovals(pendingList);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? 'Admin directory could not be loaded. Confirm you are signed in with the verified admin account.'
          : 'Could not load admin directory.'
      );
    } finally {
      setLoading(false);
    }
  }, [adminEmail]);

  const loadPrivateNoteForRecord = useCallback(async (rec: AdminRecord) => {
    if (rec.kind === 'registered') {
      setLoadingTxSummary(true);
      const [note, summary] = await Promise.all([
        fetchAdminPrivateNote(rec.data.id),
        fetchAdminClientTxSummary(rec.data.id).catch(() => null),
      ]);
      setPrivateNote(note);
      setClientTxSummary(summary);
      setLoadingTxSummary(false);
    } else {
      setClientTxSummary(null);
      setLoadingTxSummary(false);
      const note = await fetchAdminPrivateNote(rec.data.id);
      setPrivateNote(note || rec.data.notes);
    }
  }, []);

  const handleSeedClientHistory = async (mode: 'two' | 'full') => {
    if (!selectedRecord || selectedRecord.kind !== 'registered') return;
    setSeedingHistory(true);
    try {
      const targetId = selectedRecord.data.id;
      const targetName = selectedRecord.data.profile.displayName || 'this client';
      const targetCurrency = selectedRecord.data.profile.currency || 'USD';
      const txs =
        mode === 'two'
          ? buildJohnPadulaTwoTxHistory(targetId, targetCurrency)
          : buildJohnRegularHistory(targetId, targetCurrency);
      const result = await adminReplaceSeededHistory(targetId, txs, adminUid);
      const refreshed = await fetchAdminClientTxSummary(targetId).catch(() => null);
      setClientTxSummary(refreshed);
      if (targetId === adminUid) {
        await onOwnAccountUpdated();
      }
      if (mode === 'two') {
        onNotify(
          `Set historical ledger for ${targetName} to ${result.added} transactions (Dec 2025 + 2026 transfer 4 months back).`
        );
      } else {
        onNotify(
          `Loaded full ${result.added}-transaction history for ${targetName} (Jan 2020 – Dec 2025 + 2026 transfers up to 4 months back).`
        );
      }
    } catch {
      onNotify('Could not update historical transactions. Check permissions and try again.');
    } finally {
      setSeedingHistory(false);
    }
  };

  const handleReviewApproval = async (item: PendingApprovalItem, decision: 'approve' | 'decline') => {
    setReviewBusyId(item.id);
    try {
      const note = reviewNotes[item.id] || '';
      const res = await adminReviewTransaction(item.ownerId, item.tx, decision, adminUid, note);
      if (!res.ok) {
        onNotify(res.error || 'Could not process approval decision.');
        return;
      }
      setReviewNotes((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      await loadDirectory();
      await onOwnAccountUpdated();
      onNotify(
        decision === 'approve'
          ? `Approved ${getTxLabel(item.tx.type)} for ${item.clientName}. Balance updated.`
          : `Declined ${getTxLabel(item.tx.type)} for ${item.clientName}. Balance unchanged.`
      );
    } catch {
      onNotify('Approval decision failed. Check your connection and try again.');
    } finally {
      setReviewBusyId(null);
    }
  };

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const allRecords: AdminRecord[] = useMemo(() => {
    const merged: AdminRecord[] = [
      ...managed.map((m) => ({ kind: 'managed' as const, id: `m:${m.id}`, data: m })),
      ...registered.map((r) => ({ kind: 'registered' as const, id: `r:${r.id}`, data: r })),
    ];
    return merged.filter((rec) => {
      const name = rec.kind === 'managed' ? rec.data.displayName : rec.data.profile.displayName;
      const username = rec.kind === 'managed' ? rec.data.username : rec.data.profile.username;
      const mail = rec.kind === 'managed' ? rec.data.email : rec.data.profile.email;
      const code = rec.kind === 'managed' ? rec.data.accountCode : rec.data.profile.accountCode;
      const vStatus = rec.kind === 'managed' ? rec.data.verificationStatus : rec.data.profile.verificationStatus;
      const aStatus = rec.kind === 'managed' ? rec.data.accountStatus : rec.data.profile.accountStatus;

      if (filterMode === 'pending' && vStatus !== 'pending') return false;
      if (filterMode === 'verified' && vStatus !== 'verified') return false;
      if (filterMode === 'restricted' && aStatus !== 'restricted' && aStatus !== 'suspended') return false;
      if (filterMode === 'closed' && aStatus !== 'closed') return false;

      if (queryText.trim()) {
        const needle = queryText.toLowerCase();
        return (
          name.toLowerCase().includes(needle) ||
          username.toLowerCase().includes(needle) ||
          mail.toLowerCase().includes(needle) ||
          code.toLowerCase().includes(needle)
        );
      }
      return true;
    });
  }, [managed, registered, filterMode, queryText]);

  useEffect(() => {
    if (!selectedKey && allRecords.length > 0) {
      setSelectedKey(allRecords[0].id);
      setEditor(buildEditor(allRecords[0]));
      void loadPrivateNoteForRecord(allRecords[0]);
      return;
    }
    const found = allRecords.find((r) => r.id === selectedKey);
    if (found && !editor) {
      setEditor(buildEditor(found));
      void loadPrivateNoteForRecord(found);
    }
  }, [allRecords, selectedKey, editor, loadPrivateNoteForRecord]);

  const selectedRecord = useMemo(
    () => allRecords.find((r) => r.id === selectedKey) || null,
    [allRecords, selectedKey]
  );

  const selectRecord = (rec: AdminRecord) => {
    if (idPreviewUrl) {
      URL.revokeObjectURL(idPreviewUrl);
      setIdPreviewUrl(null);
    }
    setSelectedKey(rec.id);
    setEditor(buildEditor(rec));
    setConfirmDeleteId(null);
    setShowClosePanel(false);
    setClosePublicNote('');
    setCloseInternalNote('');
    void loadPrivateNoteForRecord(rec);
  };

  const kpis = useMemo(() => {
    let totalPrimary = 0;
    let totalProfit = 0;
    let pendingKyc = 0;
    for (const m of managed) {
      totalPrimary += m.checkingBalanceUsd + m.savingsBalanceUsd + m.cashBalanceUsd;
      totalProfit += m.profitBalanceUsd;
      if (m.verificationStatus === 'pending') pendingKyc += 1;
    }
    for (const r of registered) {
      totalPrimary +=
        r.portfolio.checkingBalanceUsd + r.portfolio.savingsBalanceUsd + r.portfolio.cashBalanceUsd;
      totalProfit += r.portfolio.profitBalanceUsd;
      if (r.profile.verificationStatus === 'pending') pendingKyc += 1;
    }
    return {
      totalClients: managed.length + registered.length,
      pendingKyc,
      totalPrimary,
      totalProfit,
    };
  }, [managed, registered]);

  const parseNum = (raw: string, fallback: number = 0) => {
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  const handleAdminIdUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editor) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_ID_MIME_TYPES.includes(file.type as IdFileMimeType)) {
      onNotify('Upload a PNG, JPG, WEBP image or PDF document.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_ID_FILE_BYTES) {
      onNotify('File must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    if (idPreviewUrl) URL.revokeObjectURL(idPreviewUrl);
    setIdPreviewUrl(file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
    setEditor({
      ...editor,
      idFileName: file.name.slice(0, 120),
      idFileSizeBytes: file.size,
      idFileMimeType: file.type as IdFileMimeType,
      idFileUploadedAtMs: Date.now(),
      idSubmittedAtMs: Date.now(),
    });
  };

  const handleAdminProofUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editor) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_ID_MIME_TYPES.includes(file.type as IdFileMimeType)) {
      onNotify('Proof of address must be PNG, JPG, WEBP, or PDF.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_ID_FILE_BYTES) {
      onNotify('Proof of address file must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    setEditor({ ...editor, proofOfAddressFileName: file.name.slice(0, 120) });
  };

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord || !editor) return;
    setSaving(true);
    try {
      const checkingVal = parseNum(editor.checkingBalanceUsd);
      const savingsVal = parseNum(editor.savingsBalanceUsd);
      const cashVal = parseNum(editor.cashBalanceUsd);
      const profitVal = parseNum(editor.profitBalanceUsd);
      const auditAmt = parseNum(editor.auditCreditUsd);
      const resolvedName =
        editor.displayName.trim() || `${editor.firstName.trim()} ${editor.surname.trim()}`.trim() || 'Account Holder';

      if (selectedRecord.kind === 'managed') {
        const next: ManagedAccount = {
          ...selectedRecord.data,
          displayName: resolvedName,
          firstName: editor.firstName.trim(),
          surname: editor.surname.trim(),
          username: editor.username.trim().replace(/[^a-zA-Z0-9._-]/g, ''),
          dateOfBirth: editor.dateOfBirth.trim(),
          email: editor.email.trim(),
          phone: editor.phone.trim(),
          country: editor.country.trim(),
          city: editor.city.trim(),
          postalCode: editor.postalCode.trim(),
          address: editor.address.trim(),
          occupation: editor.occupation.trim(),
          idDocType: editor.idDocType,
          idDocNumber: editor.idDocNumber.trim(),
          idFileName: editor.idFileName.trim(),
          idFileSizeBytes: editor.idFileSizeBytes,
          idFileMimeType: editor.idFileMimeType,
          idFileUploadedAtMs: editor.idFileUploadedAtMs,
          proofOfAddressFileName: editor.proofOfAddressFileName.trim(),
          idSubmittedAtMs: editor.idSubmittedAtMs,
          accountCode: editor.accountCode.trim() || selectedRecord.data.accountCode,
          currency: editor.currency,
          accountStatus: editor.accountStatus,
          accountTier: editor.accountTier,
          verificationStatus: editor.verificationStatus,
          verificationTier: editor.verificationTier,
          verificationNote: editor.verificationNote.trim(),
          checkingBalanceUsd:
            auditAmt > 0 && editor.auditType === 'admin_adjustment' ? checkingVal + auditAmt : checkingVal,
          savingsBalanceUsd: savingsVal,
          cashBalanceUsd: cashVal,
          profitBalanceUsd:
            auditAmt > 0 && editor.auditType === 'profit_credit' ? profitVal + auditAmt : profitVal,
          btcBalance: parseNum(editor.btcBalance),
          ethBalance: parseNum(editor.ethBalance),
          pyusdBalance: parseNum(editor.pyusdBalance),
          profitOption: editor.profitOption,
          profitRatePct: Math.min(100, parseNum(editor.profitRatePct)),
          profitCycleLabel: editor.profitCycleLabel.trim(),
          wOtpEnabled: editor.wOtpEnabled,
          withdrawalLocked: editor.withdrawalLocked,
          countdownLabel: editor.countdownLabel.trim() || DEFAULT_COUNTDOWN_LABEL,
          countdownTargetMs: editor.countdownTargetMs,
          countdownActive: editor.countdownActive,
          notes: privateNote.slice(0, 240),
          updatedAtMs: Date.now(),
        };
        await Promise.all([
          adminSaveManagedAccount(next, false),
          saveAdminPrivateNote(next.id, privateNote, adminUid),
        ]);
        setManaged((prev) => prev.map((m) => (m.id === next.id ? next : m)));
        setEditor(buildEditor({ kind: 'managed', id: `m:${next.id}`, data: next }));
        onNotify(`Saved changes silently for ${next.displayName}.`);
      } else {
        const clientId = selectedRecord.data.id;
        const nextChecking =
          auditAmt > 0 && editor.auditType === 'admin_adjustment' ? checkingVal + auditAmt : checkingVal;
        const nextProfit =
          auditAmt > 0 && editor.auditType === 'profit_credit' ? profitVal + auditAmt : profitVal;

        await Promise.all([
          adminUpdateRegisteredClient(
            clientId,
            {
              displayName: resolvedName,
              firstName: editor.firstName.trim(),
              surname: editor.surname.trim(),
              username: editor.username.trim().replace(/[^a-zA-Z0-9._-]/g, ''),
              dateOfBirth: editor.dateOfBirth.trim(),
              phone: editor.phone.trim(),
              country: editor.country.trim(),
              city: editor.city.trim(),
              postalCode: editor.postalCode.trim(),
              address: editor.address.trim(),
              occupation: editor.occupation.trim(),
              idDocType: editor.idDocType,
              idDocNumber: editor.idDocNumber.trim(),
              idFileName: editor.idFileName.trim(),
              idFileSizeBytes: editor.idFileSizeBytes,
              idFileMimeType: editor.idFileMimeType,
              idFileUploadedAtMs: editor.idFileUploadedAtMs,
              proofOfAddressFileName: editor.proofOfAddressFileName.trim(),
              idSubmittedAtMs: editor.idSubmittedAtMs,
              currency: editor.currency,
              accountStatus: editor.accountStatus,
              verificationStatus: editor.verificationStatus,
              verificationTier: editor.verificationTier,
              verificationNote: editor.verificationNote.trim(),
              countdownLabel: editor.countdownLabel.trim() || DEFAULT_COUNTDOWN_LABEL,
              countdownTargetMs: editor.countdownTargetMs,
              countdownActive: editor.countdownActive,
              accountCode: editor.accountCode.trim(),
            },
            {
              checkingBalanceUsd: nextChecking,
              savingsBalanceUsd: savingsVal,
              cashBalanceUsd: cashVal,
              profitBalanceUsd: nextProfit,
              profitOption: editor.profitOption,
              profitRatePct: Math.min(100, parseNum(editor.profitRatePct)),
              profitCycleLabel: editor.profitCycleLabel.trim(),
              btcBalance: parseNum(editor.btcBalance),
              ethBalance: parseNum(editor.ethBalance),
              pyusdBalance: parseNum(editor.pyusdBalance),
              wOtpEnabled: editor.wOtpEnabled,
              withdrawalLocked: editor.withdrawalLocked,
              accountTier: editor.accountTier,
            },
            auditAmt > 0
              ? {
                  type: editor.auditType,
                  amountUsd: auditAmt,
                  note:
                    editor.auditNote.trim() ||
                    `Admin ${editor.auditType === 'profit_credit' ? 'profit credit' : 'balance adjustment'}`,
                  currency: editor.currency,
                }
              : undefined
          ),
          saveAdminPrivateNote(clientId, privateNote, adminUid),
        ]);
        await loadDirectory();
        await onOwnAccountUpdated();
        setEditor((prev) =>
          prev
            ? {
                ...prev,
                checkingBalanceUsd: String(nextChecking),
                profitBalanceUsd: String(nextProfit),
                auditCreditUsd: '',
                auditNote: '',
              }
            : prev
        );
        onNotify(
          auditAmt > 0
            ? `Updated ${resolvedName} and posted ledger credit.`
            : `Updated ${resolvedName} silently (no client alert sent).`
        );
      }
    } catch {
      onNotify('Could not save admin changes. Check your connection and permissions.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendClientPasswordReset = async (email: string) => {
    if (!email || !email.includes('@')) {
      onNotify('This account does not have a valid email address.');
      return;
    }
    setSendingClientReset(true);
    try {
      await sendResetPassword(email);
      onNotify(`Password reset email sent to ${email}.`);
    } catch (err) {
      onNotify(formatAuthError(err));
    } finally {
      setSendingClientReset(false);
    }
  };

  const handleUpdateOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnPwError(null);
    setOwnPwSuccess(null);
    if (!ownCurrentPw) {
      setOwnPwError('Enter your current password.');
      return;
    }
    if (ownNewPw.length < 6) {
      setOwnPwError('New password must be at least 6 characters.');
      return;
    }
    if (ownNewPw !== ownConfirmPw) {
      setOwnPwError('New passwords do not match.');
      return;
    }
    setOwnPwBusy(true);
    try {
      await onChangeOwnPassword(ownCurrentPw, ownNewPw);
      setOwnCurrentPw('');
      setOwnNewPw('');
      setOwnConfirmPw('');
      setOwnPwSuccess('Administrator password updated successfully.');
    } catch (err) {
      setOwnPwError(formatAuthError(err));
    } finally {
      setOwnPwBusy(false);
    }
  };

  const applyFlagshipPreset = () => {
    if (!editor) return;
    setEditor({
      ...editor,
      checkingBalanceUsd: String(PREPROVISIONED_PRIMARY_BALANCE_USD),
      savingsBalanceUsd: '0',
      cashBalanceUsd: '0',
      profitBalanceUsd: String(PREPROVISIONED_PROFIT_BALANCE_USD),
      profitOption: 'institutional',
      profitRatePct: '8.5',
      profitCycleLabel: 'Institutional Yield Cycle',
      accountTier: 'institutional',
      countdownLabel: DEFAULT_COUNTDOWN_LABEL,
      countdownTargetMs: Date.now() + DEFAULT_COUNTDOWN_DURATION_MS,
      countdownActive: true,
    });
    onNotify('Applied $8,026,000 balance and $404,000 profit preset. Click Save to commit.');
  };

  const extendCountdown = (hours: number) => {
    if (!editor) return;
    const base = editor.countdownTargetMs > Date.now() ? editor.countdownTargetMs : Date.now();
    setEditor({
      ...editor,
      countdownTargetMs: base + hours * 3600 * 1000,
      countdownActive: true,
    });
  };

  const handleCreateManaged = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const parts = newName.trim().split(/\s+/);
      const account: ManagedAccount = {
        id: generateSafeId('acct'),
        source: 'managed',
        accountCode: generateReferenceCode('TEFX'),
        displayName: newName.trim(),
        firstName: parts[0] || '',
        surname: parts.slice(1).join(' '),
        username: parts.join('.').toLowerCase().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 40),
        dateOfBirth: '',
        email: newEmail.trim() || 'client@trustedefx.local',
        phone: '',
        country: '',
        city: '',
        postalCode: '',
        address: '',
        occupation: '',
        idDocType: '',
        idDocNumber: '',
        idFileName: '',
        idFileSizeBytes: 0,
        idFileMimeType: '',
        proofOfAddressFileName: '',
        currency: 'USD',
        accountStatus: 'active',
        accountTier: 'private',
        verificationStatus: 'pending',
        verificationTier: 'tier_1',
        verificationNote: '',
        checkingBalanceUsd: parseNum(newChecking),
        savingsBalanceUsd: 0,
        cashBalanceUsd: 0,
        profitBalanceUsd: parseNum(newProfit),
        btcBalance: 0,
        ethBalance: 0,
        pyusdBalance: 0,
        profitRatePct: 8.5,
        profitOption: 'institutional',
        profitCycleLabel: 'Institutional Yield Cycle',
        wOtpEnabled: true,
        withdrawalLocked: false,
        countdownLabel: DEFAULT_COUNTDOWN_LABEL,
        countdownTargetMs: Date.now() + DEFAULT_COUNTDOWN_DURATION_MS,
        countdownActive: true,
        notes: 'Created from Admin Control Center.',
        updatedAtMs: Date.now(),
      };
      await adminSaveManagedAccount(account, true);
      setManaged((prev) => [account, ...prev]);
      setSelectedKey(`m:${account.id}`);
      setEditor(buildEditor({ kind: 'managed', id: `m:${account.id}`, data: account }));
      setPrivateNote(account.notes);
      setNewName('');
      setNewEmail('');
      setShowCreateForm(false);
      setAdminTab('clients');
      setEditorTab('profile');
      onNotify(`Created managed account ${account.displayName}.`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteManaged = async (id: string) => {
    setSaving(true);
    try {
      await adminDeleteManagedAccount(id);
      setManaged((prev) => prev.filter((m) => m.id !== id));
      setSelectedKey(null);
      setEditor(null);
      setPrivateNote('');
      setConfirmDeleteId(null);
      onNotify('Managed account removed.');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseClientAccount = async () => {
    if (!selectedRecord || !editor) return;
    if (selectedRecord.kind === 'registered' && selectedRecord.data.id === adminUid) {
      onNotify('You cannot close your own administrator account.');
      return;
    }
    setSaving(true);
    try {
      const publicReason = closePublicNote.trim();
      const internalReason = closeInternalNote.trim();
      const mergedPrivate = internalReason
        ? `${privateNote ? `${privateNote}\n` : ''}[Closed ${new Date().toISOString().slice(0, 10)}] ${internalReason}`.slice(0, 500)
        : privateNote;

      if (selectedRecord.kind === 'managed') {
        const next: ManagedAccount = {
          ...selectedRecord.data,
          accountStatus: 'closed',
          withdrawalLocked: true,
          countdownActive: false,
          verificationNote: publicReason || selectedRecord.data.verificationNote,
          notes: mergedPrivate.slice(0, 240),
          updatedAtMs: Date.now(),
        };
        await Promise.all([
          adminSaveManagedAccount(next, false),
          saveAdminPrivateNote(next.id, mergedPrivate, adminUid),
        ]);
        setManaged((prev) => prev.map((m) => (m.id === next.id ? next : m)));
        setEditor(buildEditor({ kind: 'managed', id: `m:${next.id}`, data: next }));
        setPrivateNote(mergedPrivate);
      } else {
        await adminSetClientAccountStatus(selectedRecord.data.id, 'closed', adminUid, {
          publicNote: publicReason || undefined,
          privateNote: mergedPrivate,
          lockWithdrawals: true,
          pauseCountdown: true,
        });
        await loadDirectory();
        setEditor((prev) =>
          prev
            ? {
                ...prev,
                accountStatus: 'closed',
                withdrawalLocked: true,
                countdownActive: false,
                verificationNote: publicReason || prev.verificationNote,
              }
            : prev
        );
        setPrivateNote(mergedPrivate);
      }
      setShowClosePanel(false);
      setClosePublicNote('');
      setCloseInternalNote('');
      onNotify(`Closed account for ${editor.displayName}. Dashboard access and withdrawals are now locked.`);
    } catch {
      onNotify('Could not close client account. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleReopenClientAccount = async () => {
    if (!selectedRecord || !editor) return;
    setSaving(true);
    try {
      if (selectedRecord.kind === 'managed') {
        const next: ManagedAccount = {
          ...selectedRecord.data,
          accountStatus: 'active',
          withdrawalLocked: false,
          countdownActive: true,
          updatedAtMs: Date.now(),
        };
        await adminSaveManagedAccount(next, false);
        setManaged((prev) => prev.map((m) => (m.id === next.id ? next : m)));
        setEditor(buildEditor({ kind: 'managed', id: `m:${next.id}`, data: next }));
      } else {
        await adminSetClientAccountStatus(selectedRecord.data.id, 'active', adminUid, {
          lockWithdrawals: false,
          pauseCountdown: false,
        });
        await loadDirectory();
        setEditor((prev) =>
          prev
            ? {
                ...prev,
                accountStatus: 'active',
                withdrawalLocked: false,
                countdownActive: true,
              }
            : prev
        );
      }
      onNotify(`Reactivated account for ${editor.displayName}.`);
    } catch {
      onNotify('Could not reopen account. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0066FF]">
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            Administrator Control Center
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight">
            Client Profiles, Approvals &amp; Oversight
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Silently view and edit client profiles, ID verification credentials, balances, profit cycles, countdown timers, and security settings.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadDirectory()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-[#0A192F]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Client Account
          </button>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {loadError}
        </div>
      )}

      {/* Create Managed Client Inline Panel */}
      {showCreateForm && (
        <form onSubmit={handleCreateManaged} className="card-elevated rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#0A192F]">
            Create Managed Client Account
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              maxLength={80}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Client full name"
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
            />
            <input
              type="email"
              maxLength={200}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Client email"
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
            />
            <input
              type="number"
              min="0"
              step="any"
              value={newChecking}
              onChange={(e) => setNewChecking(e.target.value)}
              placeholder="Checking USD"
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F]"
            />
            <input
              type="number"
              min="0"
              step="any"
              value={newProfit}
              onChange={(e) => setNewProfit(e.target.value)}
              placeholder="Profit USD"
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F]"
            />
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] text-white text-xs font-medium"
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* KPI Strip */}
      <div className="card-elevated rounded-2xl grid grid-cols-2 lg:grid-cols-4 overflow-hidden">
        <button
          type="button"
          onClick={() => setAdminTab('approvals')}
          className="text-left p-4 sm:p-5 border-b border-r border-slate-200/80 lg:border-b-0 hover:bg-slate-50 transition-colors"
        >
          <p className="text-xs text-slate-500">Pending Approvals</p>
          <p className={`mt-1 font-mono tabular-nums text-xl font-semibold ${approvals.length > 0 ? 'text-amber-700' : 'text-[#0A192F]'}`}>
            {approvals.length}
          </p>
          <p className="text-xs text-slate-500">Deposits &amp; withdrawals</p>
        </button>
        <div className="p-4 sm:p-5 border-b border-slate-200/80 lg:border-b-0 lg:border-r">
          <p className="text-xs text-slate-500">Pending Verifications</p>
          <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-[#0066FF]">
            {kpis.pendingKyc}
          </p>
          <p className="text-xs text-slate-500">Awaiting KYC approval</p>
        </div>
        <div className="p-4 sm:p-5 border-r border-slate-200/80">
          <p className="text-xs text-slate-500">Managed Primary Funds</p>
          <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-[#0A192F]">
            {formatFiat(kpis.totalPrimary, currency, { compact: true })}
          </p>
          <p className="text-xs text-slate-500">{kpis.totalClients} total accounts</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500">Total Profit Pool</p>
          <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-emerald-700">
            {formatFiat(kpis.totalProfit, currency, { compact: true })}
          </p>
          <p className="text-xs text-slate-500">Allocated client profits</p>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 w-fit" role="tablist" aria-label="Admin section">
        <button
          type="button"
          role="tab"
          aria-selected={adminTab === 'approvals'}
          onClick={() => setAdminTab('approvals')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
            adminTab === 'approvals' ? 'bg-white text-[#0A192F] shadow-xs' : 'text-slate-600 hover:text-[#0A192F]'
          }`}
        >
          Pending Approvals {approvals.length > 0 ? `(${approvals.length})` : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={adminTab === 'clients'}
          onClick={() => setAdminTab('clients')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
            adminTab === 'clients' ? 'bg-white text-[#0A192F] shadow-xs' : 'text-slate-600 hover:text-[#0A192F]'
          }`}
        >
          Client Accounts ({kpis.totalClients})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={adminTab === 'password'}
          onClick={() => setAdminTab('password')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
            adminTab === 'password' ? 'bg-white text-[#0A192F] shadow-xs' : 'text-slate-600 hover:text-[#0A192F]'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
          My Password &amp; Security
        </button>
      </div>

      {/* Tab 1: Approvals Queue */}
      {adminTab === 'approvals' && (
        <section className="card-elevated rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0A192F]">
                Deposits &amp; Withdrawals Approval Queue
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Approve to settle client balances immediately, or decline with a reviewer note to keep balances unchanged.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
              {approvals.length} pending
            </span>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading pending requests...</div>
          ) : approvals.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CheckCircle2 className="w-7 h-7 mx-auto text-emerald-600" aria-hidden="true" />
              <p className="text-sm font-medium text-[#0A192F]">All caught up</p>
              <p className="text-xs text-slate-500">No deposits or withdrawals are currently awaiting approval.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {approvals.map((item) => {
                const { tx } = item;
                const asset = tx.asset || inferTxAsset(tx.type);
                const isDeposit = tx.type.includes('deposit');
                const busy = reviewBusyId === item.id;
                return (
                  <li key={item.id} className="p-5 space-y-3 hover:bg-slate-50/50 transition-colors">
                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                              isDeposit
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-blue-50 text-[#003580] border border-blue-200'
                            }`}
                          >
                            {getTxLabel(tx.type)}
                          </span>
                          <span className="text-xs font-mono text-slate-500">
                            {tx.referenceCode || tx.id}
                          </span>
                          <span className="text-xs text-slate-400">
                            {new Date(tx.createdAtMs).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#0A192F]">
                          {item.clientName}{' '}
                          <span className="font-normal text-xs text-slate-500">
                            ({item.clientEmail} · {item.accountCode})
                          </span>
                        </p>
                        <p className="text-xs text-slate-600">
                          Method: <span className="font-medium text-[#0A192F]">{tx.method || tx.accountRail}</span>
                          {tx.accountRail && tx.accountRail !== tx.method ? (
                            <>
                              {' '}· Rail: <span className="font-medium">{tx.accountRail}</span>
                            </>
                          ) : null}
                          {tx.targetAccount ? (
                            <>
                              {' '}· Account: <span className="font-medium">{getAccountLabel(tx.targetAccount)}</span>
                            </>
                          ) : null}
                          {tx.destinationLabel ? (
                            <>
                              {' '}· Details: <span className="font-medium">{tx.destinationLabel}</span>
                            </>
                          ) : null}
                          {tx.wOtpVerified ? ' · W-OTP Verified' : ''}
                        </p>
                        {tx.note && (
                          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 break-words">
                            <span className="font-medium text-[#0A192F]">Submitted details:</span> {tx.note}
                          </p>
                        )}
                      </div>

                      <div className="md:text-right shrink-0">
                        <p className={`font-mono tabular-nums text-lg font-semibold ${isDeposit ? 'text-emerald-700' : 'text-[#0A192F]'}`}>
                          {isDeposit ? '+' : '-'}
                          {formatFiat(tx.amountUsd, currency)}
                        </p>
                        {asset !== 'USD' && tx.btcAmount > 0 && (
                          <p className="font-mono tabular-nums text-xs text-slate-600">
                            {formatAssetUnits(tx.btcAmount, asset, asset === 'PYUSD' ? 2 : 5)}
                          </p>
                        )}
                        {tx.feeUsd > 0 && (
                          <p className="font-mono tabular-nums text-[11px] text-slate-500">
                            Fee: {formatFiat(tx.feeUsd, currency)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                      <input
                        type="text"
                        maxLength={240}
                        value={reviewNotes[item.id] || ''}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Optional approval or decline note visible to client..."
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReviewApproval(item, 'approve')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-medium transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {busy ? 'Working...' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReviewApproval(item, 'decline')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-medium transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Decline
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Tab 2: Client Directory & Full Silent Editor */}
      {adminTab === 'clients' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Client List */}
          <aside className="lg:col-span-4 card-elevated rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-100 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Search name, username, email, code"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['all', 'pending', 'verified', 'restricted', 'closed'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilterMode(f)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-colors ${
                      filterMode === f
                        ? f === 'closed'
                          ? 'bg-rose-700 text-white'
                          : 'bg-[#0A192F] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="p-6 text-center text-xs text-slate-500">Loading client accounts...</div>
            ) : allRecords.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 space-y-2">
                <Users className="w-5 h-5 mx-auto text-slate-400" aria-hidden="true" />
                <p>No matching client accounts.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-[720px] overflow-y-auto">
                {allRecords.map((rec) => {
                  const name = rec.kind === 'managed' ? rec.data.displayName : rec.data.profile.displayName;
                  const uname = rec.kind === 'managed' ? rec.data.username : rec.data.profile.username;
                  const email = rec.kind === 'managed' ? rec.data.email : rec.data.profile.email;
                  const code = rec.kind === 'managed' ? rec.data.accountCode : rec.data.profile.accountCode;
                  const vStatus = rec.kind === 'managed' ? rec.data.verificationStatus : rec.data.profile.verificationStatus;
                  const aStatus = rec.kind === 'managed' ? rec.data.accountStatus : rec.data.profile.accountStatus;
                  const checking = rec.kind === 'managed' ? rec.data.checkingBalanceUsd : rec.data.portfolio.checkingBalanceUsd;
                  const profit = rec.kind === 'managed' ? rec.data.profitBalanceUsd : rec.data.portfolio.profitBalanceUsd;
                  const active = rec.id === selectedKey;

                  return (
                    <li key={rec.id}>
                      <button
                        type="button"
                        onClick={() => selectRecord(rec)}
                        className={`w-full text-left p-4 transition-colors ${
                          active ? 'bg-[#EFF6FF]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0A192F] truncate">
                              {name}
                              {uname ? <span className="ml-1 font-mono text-[11px] font-normal text-slate-500">@{uname}</span> : null}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{email}</p>
                            <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                              {code} · {rec.kind === 'managed' ? 'Managed' : 'Auth User'}
                            </p>
                          </div>
                          <span
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-md capitalize shrink-0 ${
                              aStatus === 'closed'
                                ? 'bg-rose-100 text-rose-800'
                                : aStatus === 'suspended'
                                  ? 'bg-amber-100 text-amber-800'
                                  : vStatus === 'verified'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : vStatus === 'pending'
                                      ? 'bg-blue-50 text-[#003580]'
                                      : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {aStatus === 'closed' ? 'Closed' : aStatus === 'suspended' ? 'Suspended' : vStatus}
                          </span>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-xs font-mono tabular-nums">
                          <span className="text-[#0A192F]">{formatFiat(checking, currency, { compact: true })}</span>
                          <span className="text-emerald-700">+{formatFiat(profit, currency, { compact: true })} profit</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* Right: Selected Client Editor */}
          <section className="lg:col-span-8">
            {!selectedRecord || !editor ? (
              <div className="card-elevated rounded-2xl p-10 text-center text-sm text-slate-500">
                Select a client account on the left to view and silently manage profile details, ID credentials, balances, profit options, countdown timer, and security.
              </div>
            ) : (
              <form onSubmit={handleSaveChanges} className="space-y-5">
                <CountdownBanner
                  label={editor.countdownLabel}
                  targetMs={editor.countdownTargetMs}
                  active={editor.countdownActive}
                  compact
                />

                <div className="card-elevated rounded-2xl p-5 sm:p-6 space-y-5">
                  {/* Editor Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-[#0A192F]">
                        {editor.displayName}
                      </h2>
                      <p className="text-xs text-slate-500 font-mono">
                        {editor.accountCode} · {selectedRecord.kind === 'managed' ? 'Managed Ledger Account' : 'Registered Firebase User'} · Silent edits
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={applyFlagshipPreset}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#003580] text-xs font-medium"
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        $8.026M / $404K Preset
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] text-white text-xs font-medium"
                      >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                        {saving ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </div>

                  {/* Client Sub-Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 w-fit" role="tablist" aria-label="Client editor section">
                    {[
                      { id: 'profile' as ClientEditorTab, label: 'Profile & Credentials', icon: User },
                      { id: 'balances' as ClientEditorTab, label: 'Balances & Profit', icon: Wallet },
                      { id: 'security' as ClientEditorTab, label: 'Timer & Security', icon: Lock },
                    ].map((t) => {
                      const Icon = t.icon;
                      const active = editorTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setEditorTab(t.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            active ? 'bg-white text-[#0A192F] shadow-xs' : 'text-slate-600 hover:text-[#0A192F]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Sub-Tab 1: Profile & ID Credentials */}
                  {editorTab === 'profile' && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">First name</label>
                          <input
                            type="text"
                            maxLength={60}
                            value={editor.firstName}
                            onChange={(e) => setEditor({ ...editor, firstName: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Surname</label>
                          <input
                            type="text"
                            maxLength={60}
                            value={editor.surname}
                            onChange={(e) => setEditor({ ...editor, surname: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Username</label>
                          <input
                            type="text"
                            maxLength={40}
                            value={editor.username}
                            onChange={(e) =>
                              setEditor({ ...editor, username: e.target.value.replace(/[^a-zA-Z0-9._-]/g, '') })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Display name</label>
                          <input
                            type="text"
                            maxLength={80}
                            value={editor.displayName}
                            onChange={(e) => setEditor({ ...editor, displayName: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Email address</label>
                          <input
                            type="email"
                            readOnly={selectedRecord.kind === 'registered'}
                            value={editor.email}
                            onChange={(e) => setEditor({ ...editor, email: e.target.value })}
                            className={`w-full px-3 py-2 rounded-lg border text-sm ${
                              selectedRecord.kind === 'registered'
                                ? 'border-slate-200 bg-slate-50 text-slate-500'
                                : 'border-slate-300 text-[#0A192F]'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Date of birth</label>
                          <input
                            type="date"
                            value={editor.dateOfBirth}
                            onChange={(e) => setEditor({ ...editor, dateOfBirth: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Phone</label>
                          <input
                            type="tel"
                            maxLength={40}
                            value={editor.phone}
                            onChange={(e) => setEditor({ ...editor, phone: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Occupation</label>
                          <input
                            type="text"
                            maxLength={80}
                            value={editor.occupation}
                            onChange={(e) => setEditor({ ...editor, occupation: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Display currency</label>
                          <select
                            value={editor.currency}
                            onChange={(e) => setEditor({ ...editor, currency: e.target.value as CurrencyCode })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F]"
                          >
                            {CURRENCIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Country</label>
                          <input
                            type="text"
                            maxLength={80}
                            value={editor.country}
                            onChange={(e) => setEditor({ ...editor, country: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">City</label>
                          <input
                            type="text"
                            maxLength={80}
                            value={editor.city}
                            onChange={(e) => setEditor({ ...editor, city: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Postal / ZIP code</label>
                          <input
                            type="text"
                            maxLength={24}
                            value={editor.postalCode}
                            onChange={(e) => setEditor({ ...editor, postalCode: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Street address</label>
                          <input
                            type="text"
                            maxLength={160}
                            value={editor.address}
                            onChange={(e) => setEditor({ ...editor, address: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Account code</label>
                          <input
                            type="text"
                            maxLength={32}
                            value={editor.accountCode}
                            onChange={(e) => setEditor({ ...editor, accountCode: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F]"
                          />
                        </div>
                      </div>

                      {/* Verification & ID Upload */}
                      <div className="pt-4 border-t border-slate-100 space-y-3">
                        <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          ID &amp; Verification Credentials
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">ID Document Type</label>
                            <select
                              value={editor.idDocType}
                              onChange={(e) => setEditor({ ...editor, idDocType: e.target.value as IdDocType })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F]"
                            >
                              <option value="passport">Passport</option>
                              <option value="national_id">National ID</option>
                              <option value="drivers_license">Driver&apos;s License</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">ID Reference No.</label>
                            <input
                              type="text"
                              maxLength={40}
                              value={editor.idDocNumber}
                              onChange={(e) => setEditor({ ...editor, idDocNumber: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">KYC Status</label>
                            <select
                              value={editor.verificationStatus}
                              onChange={(e) =>
                                setEditor({ ...editor, verificationStatus: e.target.value as VerificationStatus })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F]"
                            >
                              <option value="unverified">Unverified</option>
                              <option value="pending">Pending Review</option>
                              <option value="verified">Verified</option>
                              <option value="rejected">Rejected / Action Req.</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">KYC Tier</label>
                            <select
                              value={editor.verificationTier}
                              onChange={(e) =>
                                setEditor({ ...editor, verificationTier: e.target.value as VerificationTier })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F]"
                            >
                              <option value="tier_1">Tier 1</option>
                              <option value="tier_2">Tier 2</option>
                              <option value="tier_3">Tier 3</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 space-y-2">
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A192F]">
                              <Upload className="w-3.5 h-3.5 text-[#0066FF]" aria-hidden="true" />
                              Upload / Replace Client ID Document
                            </label>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,application/pdf"
                              onChange={handleAdminIdUpload}
                              className="block w-full text-xs text-slate-600 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-[#0A192F] file:text-white file:text-xs file:font-medium cursor-pointer"
                            />
                            {editor.idFileName && (
                              <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 break-all">
                                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>
                                  {editor.idFileName}
                                  {editor.idFileSizeBytes > 0 ? ` (${formatFileSize(editor.idFileSizeBytes)})` : ''}
                                </span>
                              </p>
                            )}
                          </div>

                          <div className="p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 space-y-2">
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A192F]">
                              <Upload className="w-3.5 h-3.5 text-[#0066FF]" aria-hidden="true" />
                              Proof of Address Upload
                            </label>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,application/pdf"
                              onChange={handleAdminProofUpload}
                              className="block w-full text-xs text-slate-600 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-[#0A192F] file:text-white file:text-xs file:font-medium cursor-pointer"
                            />
                            {editor.proofOfAddressFileName && (
                              <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 break-all">
                                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{editor.proofOfAddressFileName}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        {idPreviewUrl && (
                          <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 p-2 max-w-xs">
                            <img src={idPreviewUrl} alt="Uploaded ID preview" className="w-full h-36 object-cover rounded-lg" />
                            <p className="text-[11px] text-slate-500 mt-1">Local session preview only</p>
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setEditor({ ...editor, verificationStatus: 'verified', verificationTier: 'tier_3' })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Quick Approve KYC (Tier 3)
                          </button>
                        </div>

                        <div>
                          <label className="block text-xs text-slate-600 mb-1">
                            Verification Note (visible to client on Settings → Verification)
                          </label>
                          <input
                            type="text"
                            maxLength={240}
                            value={editor.verificationNote}
                            onChange={(e) => setEditor({ ...editor, verificationNote: e.target.value })}
                            placeholder="Optional public message shown to client"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#003580] mb-1">
                            Private Admin-Only Note (strictly hidden from client)
                          </label>
                          <textarea
                            rows={2}
                            maxLength={500}
                            value={privateNote}
                            onChange={(e) => setPrivateNote(e.target.value)}
                            placeholder="Internal compliance remarks — clients can never read this note."
                            className="w-full px-3 py-2 rounded-lg border border-blue-200 bg-[#EFF6FF]/40 text-sm text-[#0A192F]"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sub-Tab 2: Balances & Profit */}
                  {editorTab === 'balances' && (
                    <div className="space-y-5">
                      <div className="space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Account Balances (USD)
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Private Checking</label>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={editor.checkingBalanceUsd}
                              onChange={(e) => setEditor({ ...editor, checkingBalanceUsd: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Profit Balance</label>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={editor.profitBalanceUsd}
                              onChange={(e) => setEditor({ ...editor, profitBalanceUsd: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50/40 font-mono text-sm text-emerald-900"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Reserve Savings</label>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={editor.savingsBalanceUsd}
                              onChange={(e) => setEditor({ ...editor, savingsBalanceUsd: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Brokerage Cash</label>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={editor.cashBalanceUsd}
                              onChange={(e) => setEditor({ ...editor, cashBalanceUsd: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F]"
                            />
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200/70 space-y-2">
                          <p className="text-[11px] text-slate-500">
                            Optional ledger credit (leave Bonus USD blank to update balances silently without adding a client-visible transaction entry).
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <select
                              value={editor.auditType}
                              onChange={(e) =>
                                setEditor({ ...editor, auditType: e.target.value as 'profit_credit' | 'admin_adjustment' })
                              }
                              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
                            >
                              <option value="profit_credit">Add Profit Credit (+)</option>
                              <option value="admin_adjustment">Add Checking Adjustment (+)</option>
                            </select>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={editor.auditCreditUsd}
                              onChange={(e) => setEditor({ ...editor, auditCreditUsd: e.target.value })}
                              placeholder="Bonus USD to add on save"
                              className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs text-[#0A192F]"
                            />
                            <input
                              type="text"
                              maxLength={240}
                              value={editor.auditNote}
                              onChange={(e) => setEditor({ ...editor, auditNote: e.target.value })}
                              placeholder="Ledger note"
                              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0A192F]"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 pt-2 border-t border-slate-100">
                        <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                          Profit Option Configuration
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Active Option</label>
                            <select
                              value={editor.profitOption}
                              onChange={(e) => setEditor({ ...editor, profitOption: e.target.value as ProfitOption })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F]"
                            >
                              <option value="none">None</option>
                              <option value="steady">Steady Yield</option>
                              <option value="growth">Balanced Growth</option>
                              <option value="institutional">Institutional Tier</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Profit Rate (%)</label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              value={editor.profitRatePct}
                              onChange={(e) => setEditor({ ...editor, profitRatePct: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Cycle Label</label>
                            <input
                              type="text"
                              maxLength={60}
                              value={editor.profitCycleLabel}
                              onChange={(e) => setEditor({ ...editor, profitCycleLabel: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sub-Tab 3: Timer, Account Status & Client Password Reset */}
                  {editorTab === 'security' && (
                    <div className="space-y-5">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            Countdown Timer Controls
                          </h3>
                          <button
                            type="button"
                            onClick={() => setEditor({ ...editor, countdownActive: !editor.countdownActive })}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                              editor.countdownActive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {editor.countdownActive ? 'Running' : 'Paused'}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Timer label</label>
                            <input
                              type="text"
                              maxLength={80}
                              value={editor.countdownLabel}
                              onChange={(e) => setEditor({ ...editor, countdownLabel: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Target date &amp; time</label>
                            <input
                              type="datetime-local"
                              value={toDatetimeLocal(editor.countdownTargetMs)}
                              onChange={(e) => {
                                const ms = new Date(e.target.value).getTime();
                                if (Number.isFinite(ms)) setEditor({ ...editor, countdownTargetMs: ms });
                              }}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0A192F]"
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { label: '+24 Hours', hrs: 24 },
                            { label: '+7 Days', hrs: 24 * 7 },
                            { label: '+14 Days', hrs: 24 * 14 },
                            { label: '+30 Days', hrs: 24 * 30 },
                          ].map((btn) => (
                            <button
                              key={btn.label}
                              type="button"
                              onClick={() => extendCountdown(btn.hrs)}
                              className="px-3 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-medium text-[#0A192F]"
                            >
                              {btn.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Account Access &amp; Locks
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Account Status</label>
                            <select
                              value={editor.accountStatus}
                              onChange={(e) =>
                                setEditor({ ...editor, accountStatus: e.target.value as AccountStatus })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F]"
                            >
                              <option value="active">Active</option>
                              <option value="pending_review">Pending Review</option>
                              <option value="restricted">Restricted</option>
                              <option value="suspended">Suspended</option>
                              <option value="closed">Closed</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Account Tier</label>
                            <select
                              value={editor.accountTier}
                              onChange={(e) =>
                                setEditor({ ...editor, accountTier: e.target.value as AccountTier })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F]"
                            >
                              <option value="standard">Standard</option>
                              <option value="private">Private</option>
                              <option value="institutional">Institutional</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditor({ ...editor, withdrawalLocked: !editor.withdrawalLocked })}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                              editor.withdrawalLocked
                                ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                                : 'bg-slate-100 text-[#0A192F] hover:bg-slate-200'
                            }`}
                          >
                            {editor.withdrawalLocked ? (
                              <>
                                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                Withdrawals Locked
                              </>
                            ) : (
                              <>
                                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                                Withdrawals Unlocked
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditor({ ...editor, wOtpEnabled: !editor.wOtpEnabled })}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                              editor.wOtpEnabled
                                ? 'bg-[#EFF6FF] text-[#003580]'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            W-OTP: {editor.wOtpEnabled ? 'Required' : 'Off'}
                          </button>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 space-y-3">
                        <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                          Login, Password &amp; Credential Record
                        </h3>
                        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <p className="text-slate-500">Login Email</p>
                            <p className="font-medium text-[#0A192F] break-all mt-0.5">{editor.email || '—'}</p>
                          </div>
                          <div>
                            <p className="text-slate-500">Username</p>
                            <p className="font-mono font-medium text-[#0A192F] mt-0.5">
                              {editor.username ? `@${editor.username}` : '—'}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Password Status</p>
                            <p className="font-medium text-emerald-700 mt-0.5">
                              Encrypted in Firebase Auth (never saved as plain text)
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Account Code / Status</p>
                            <p className="font-mono font-medium text-[#0A192F] capitalize mt-0.5">
                              {editor.accountCode} · {editor.accountStatus.replace('_', ' ')}
                            </p>
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Each client signs in with their email address and the password they created in Firebase Authentication. Plaintext passwords are never saved or viewable anywhere in the database; use the button below to send a secure password reset email.
                        </p>
                        {selectedRecord.kind === 'registered' && (
                          <button
                            type="button"
                            disabled={sendingClientReset}
                            onClick={() => void handleSendClientPasswordReset(editor.email)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-medium text-[#0A192F]"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[#0066FF]" aria-hidden="true" />
                            {sendingClientReset ? 'Sending reset link...' : `Send Password Reset Email to ${editor.email}`}
                          </button>
                        )}
                      </div>

                      {/* Close / Reopen Client Account Control */}
                      <div className="pt-4 border-t border-slate-100 space-y-3">
                        <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-700">
                          <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                          Close or Reopen Client Account
                        </h3>

                        {editor.accountStatus === 'closed' ? (
                          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-rose-900">This account is currently closed</p>
                              <p className="text-xs text-rose-700 mt-0.5">
                                Client dashboard access, deposits, withdrawals, and trading are blocked.
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleReopenClientAccount()}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-xs font-medium shrink-0"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              Reopen Account
                            </button>
                          </div>
                        ) : selectedRecord.kind === 'registered' && selectedRecord.data.id === adminUid ? (
                          <p className="text-xs text-slate-500">
                            Your own administrator account cannot be closed from this panel.
                          </p>
                        ) : !showClosePanel ? (
                          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <p className="text-xs text-slate-600">
                              Closing locks withdrawals, pauses the countdown timer, and blocks the client from accessing the dashboard or placing transactions until reopened.
                            </p>
                            <button
                              type="button"
                              onClick={() => setShowClosePanel(true)}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-medium shrink-0"
                            >
                              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                              Close Account
                            </button>
                          </div>
                        ) : (
                          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
                            <p className="text-xs font-semibold text-rose-900">
                              Confirm closing {editor.displayName} ({editor.email})
                            </p>
                            <input
                              type="text"
                              maxLength={240}
                              value={closePublicNote}
                              onChange={(e) => setClosePublicNote(e.target.value)}
                              placeholder="Optional closing message visible to the client"
                              className="w-full px-3 py-2 rounded-lg border border-rose-200 bg-white text-xs text-[#0A192F]"
                            />
                            <input
                              type="text"
                              maxLength={240}
                              value={closeInternalNote}
                              onChange={(e) => setCloseInternalNote(e.target.value)}
                              placeholder="Optional private internal reason (hidden from client)"
                              className="w-full px-3 py-2 rounded-lg border border-rose-200 bg-white text-xs text-[#0A192F]"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleCloseClientAccount()}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-medium"
                              >
                                <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                                {saving ? 'Closing...' : 'Confirm Close Account'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowClosePanel(false);
                                  setClosePublicNote('');
                                  setCloseInternalNote('');
                                }}
                                className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-600"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Historical Transaction Ledger (John Padula: 2-entry summary or full 2020-2025 + 2026) */}
                  {selectedRecord.kind === 'registered' && (
                    <div
                      className={`rounded-xl border p-4 space-y-3 ${
                        isJohnPadulaClient(
                          editor.displayName,
                          editor.username,
                          editor.email
                        )
                          ? 'border-[#0066FF]/40 bg-[#EFF6FF]/60'
                          : 'border-slate-200 bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <History className="w-4 h-4 text-[#0066FF] mt-0.5 shrink-0" aria-hidden="true" />
                          <div>
                            <p className="text-sm font-semibold text-[#0A192F]">
                              Historical Transaction Ledger (John Padula)
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                              Set a total of 2 historical entries (one closing 2020–2025 in Dec 2025 + one 2026 transfer 4 months back), or load the full 91-entry ledger. Real client entries and balances are never touched.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                        <p className="text-xs font-mono text-slate-600">
                          {loadingTxSummary
                            ? 'Checking saved ledger...'
                            : clientTxSummary
                              ? clientTxSummary.count === 0
                                ? '0 saved transactions'
                                : `${clientTxSummary.count} saved · ${
                                    clientTxSummary.oldestMs
                                      ? new Date(clientTxSummary.oldestMs).toLocaleDateString('en-US', {
                                          month: 'short',
                                          year: 'numeric',
                                        })
                                      : '—'
                                  } to ${
                                    clientTxSummary.newestMs
                                      ? new Date(clientTxSummary.newestMs).toLocaleDateString('en-US', {
                                          month: 'short',
                                          year: 'numeric',
                                        })
                                      : '—'
                                  }${
                                    clientTxSummary.historicalSeededCount > 0
                                      ? ` (${clientTxSummary.historicalSeededCount} seeded)`
                                      : ''
                                  }`
                              : 'Ledger summary unavailable'}
                        </p>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={seedingHistory}
                            onClick={() => void handleSeedClientHistory('two')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] disabled:opacity-60 text-white text-xs font-medium transition-colors whitespace-nowrap"
                          >
                            <History className="w-3.5 h-3.5" aria-hidden="true" />
                            {seedingHistory
                              ? 'Updating...'
                              : clientTxSummary && clientTxSummary.historicalSeededCount === JOHN_PADULA_TWO_TX_COUNT
                                ? 'Set to 2 Entries (Loaded)'
                                : `Set History to ${JOHN_PADULA_TWO_TX_COUNT} Entries`}
                          </button>
                          <button
                            type="button"
                            disabled={seedingHistory}
                            onClick={() => void handleSeedClientHistory('full')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-[#0A192F] text-xs font-medium transition-colors whitespace-nowrap"
                          >
                            Full 2020–2025 + 2026 ({JOHN_REGULAR_TX_COUNT} tx)
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    {selectedRecord.kind === 'managed' ? (
                      confirmDeleteId === selectedRecord.data.id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-rose-700 font-medium">Confirm delete?</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteManaged(selectedRecord.data.id)}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-medium text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedRecord.data.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-900"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Remove managed account
                        </button>
                      )
                    ) : (
                      <span className="text-xs text-slate-500">
                        Registered user ({selectedRecord.data.profile.email})
                      </span>
                    )}

                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-sm font-medium"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      {saving ? 'Saving...' : 'Save Account Changes'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      {/* Tab 3: Admin Own Password & Security */}
      {adminTab === 'password' && (
        <div className="max-w-xl space-y-4">
          <div className="card-elevated rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0A192F]">
                Administrator Password &amp; Security
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Signed in as <span className="font-mono font-medium text-[#0A192F]">{adminEmail}</span>.
                {canChangeOwnPassword
                  ? ' Update your administrator password directly below.'
                  : ' Your admin account currently uses Google Sign-In. Send a password reset email below to set or update an email password.'}
              </p>
            </div>

            {canChangeOwnPassword && (
              <form onSubmit={handleUpdateOwnPassword} className="space-y-3">
                {ownPwError && (
                  <p role="alert" className="text-xs px-3 py-2 rounded-lg bg-rose-50 text-rose-800">
                    {ownPwError}
                  </p>
                )}
                {ownPwSuccess && (
                  <p role="status" className="text-xs px-3 py-2 rounded-lg bg-emerald-50 text-emerald-800">
                    {ownPwSuccess}
                  </p>
                )}

                <div>
                  <label htmlFor="admin-pw-current" className="block text-xs font-medium text-[#0A192F] mb-1">
                    Current password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-pw-current"
                      type={showOwnPw ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={ownCurrentPw}
                      onChange={(e) => setOwnCurrentPw(e.target.value)}
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOwnPw((v) => !v)}
                      aria-label={showOwnPw ? 'Hide passwords' : 'Show passwords'}
                      className="p-1.5 text-slate-400 hover:text-[#0A192F] absolute right-2 top-1/2 -translate-y-1/2"
                    >
                      {showOwnPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="admin-pw-new" className="block text-xs font-medium text-[#0A192F] mb-1">
                      New password
                    </label>
                    <input
                      id="admin-pw-new"
                      type={showOwnPw ? 'text' : 'password'}
                      minLength={6}
                      autoComplete="new-password"
                      value={ownNewPw}
                      onChange={(e) => setOwnNewPw(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-pw-confirm" className="block text-xs font-medium text-[#0A192F] mb-1">
                      Confirm new password
                    </label>
                    <input
                      id="admin-pw-confirm"
                      type={showOwnPw ? 'text' : 'password'}
                      minLength={6}
                      autoComplete="new-password"
                      value={ownConfirmPw}
                      onChange={(e) => setOwnConfirmPw(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={ownPwBusy}
                  className="px-4 py-2.5 rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] disabled:opacity-60 text-white text-sm font-medium transition-colors"
                >
                  {ownPwBusy ? 'Updating...' : 'Update Admin Password'}
                </button>
              </form>
            )}

            <div className="pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => void onSendOwnPasswordReset()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-[#0A192F]"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#0066FF]" aria-hidden="true" />
                Send Password Reset Email to {adminEmail}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
