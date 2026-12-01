import React, { useState, useEffect } from 'react';
import {
  Trophy,
  Users,
  CreditCard,
  PlusCircle,
  LogOut,
  Sparkles,
  CheckCircle,
  XCircle,
  Clock,
  QrCode,
  Banknote,
  UserPlus,
  Award,
  Calendar,
  Lock,
  Mail,
  User as UserIcon,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Globe,
  ArrowLeft,
  Edit3,
  Search,
  ChevronRight,
  ShieldCheck,
  Trash2,
  MessageCircle,
  Receipt,
  Filter,
  Loader2,
  RotateCw,
  ArrowLeftRight,
  HandHeart
} from 'lucide-react';

import SpinningWheelModal from './components/SpinningWheelModal';
import AddMemberModal from './components/AddMemberModal';
import EditMemberModal from './components/EditMemberModal';
import PaymentModal from './components/PaymentModal';
import CreateGroupModal from './components/CreateGroupModal';
import EditGroupModal from './components/EditGroupModal';
import PaymentConfirmModal from './components/PaymentConfirmModal';
import PaymentDetailsModal from './components/PaymentDetailsModal';
import ChangeDrawWinnerModal from './components/ChangeDrawWinnerModal';
import PrizeRequestModal from './components/PrizeRequestModal';
import { translations } from './translations';
import { API_BASE_URL } from './config';

export default function App() {
  // Theme state: defaults to 'dark' or stored preference
  const [theme, setTheme] = useState(localStorage.getItem('kuri_theme') || 'dark');

  // Language state: defaults to 'en' (English) as requested!
  const [lang, setLang] = useState(localStorage.getItem('kuri_lang') || 'en');
  const t = translations[lang] || translations.en;

  // Sync theme with HTML document class
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('kuri_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const toggleLanguage = () => {
    const nextLang = lang === 'en' ? 'ml' : 'en';
    setLang(nextLang);
    localStorage.setItem('kuri_lang', nextLang);
  };

  // Auth & Token state
  const [token, setToken] = useState(localStorage.getItem('kuri_token') || '');
  const [user, setUser] = useState(
    localStorage.getItem('kuri_user') ? JSON.parse(localStorage.getItem('kuri_user')) : null
  );

  // Auth form state
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Groups list & Selection state
  const [groupsData, setGroupsData] = useState({ adminGroups: [], memberGroups: [] });
  const [loadingGroups, setLoadingGroups] = useState(!!localStorage.getItem('kuri_token'));
  const [selectedGroup, setSelectedGroup] = useState(null); // null = List view, object = Details view
  const [groupFilter, setGroupFilter] = useState('ALL'); // 'ALL' | 'ADMIN' | 'MEMBER'
  const [searchQuery, setSearchQuery] = useState('');

  // Single Group details state
  const [activeTab, setActiveTab] = useState('members'); // 'members' | 'payments' | 'draws'
  const [groupDetails, setGroupDetails] = useState({ members: [], draws: [], isAdmin: false });
  const [payments, setPayments] = useState([]);
  const [prizeRequests, setPrizeRequests] = useState([]);
  const [loadingGroup, setLoadingGroup] = useState(false);

  // Modals
  const [showWheelModal, setShowWheelModal] = useState(false);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [showEditGroupModal, setShowEditGroupModal] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [selectedPaymentForDetails, setSelectedPaymentForDetails] = useState(null);
  const [paymentConfirmAction, setPaymentConfirmAction] = useState(null); // { payment, action: 'approve' | 'reject' }
  const [changingDrawWinner, setChangingDrawWinner] = useState(null);
  const [showPrizeRequestModal, setShowPrizeRequestModal] = useState(false);

  // Payment filters & search
  const [paymentMonthFilter, setPaymentMonthFilter] = useState('ALL');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('ALL');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('ALL');
  const [paymentSearchQuery, setPaymentSearchQuery] = useState('');

  // Handle Login / Register
  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    const endpoint = isLoginMode ? '/api/auth/login' : '/api/auth/register';
    const body = isLoginMode
      ? { email: authEmail, password: authPassword }
      : { name: authName, email: authEmail, password: authPassword };

    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Authentication error');

      setToken(data.token);
      setUser(data);
      localStorage.setItem('kuri_token', data.token);
      localStorage.setItem('kuri_user', JSON.stringify(data));
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setToken('');
    setUser(null);
    localStorage.removeItem('kuri_token');
    localStorage.removeItem('kuri_user');
    setSelectedGroup(null);
  };

  // Fetch User's Groups
  const fetchGroups = async () => {
    if (!token) return;
    setLoadingGroups(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/kuri`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setGroupsData(data);
      }
    } catch (err) {
      console.error('Failed to load groups:', err);
    } finally {
      setLoadingGroups(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, [token]);

  // Fetch Selected Group Details & Payments
  const fetchGroupDetails = async () => {
    if (!selectedGroup || !token) return;
    setLoadingGroup(true);
    try {
      // 1. Group info & members & draws
      const resGroup = await fetch(`${API_BASE_URL}/api/kuri/${selectedGroup._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const dataGroup = await resGroup.json();
      if (resGroup.ok) {
        setGroupDetails(dataGroup);
        setSelectedGroup(dataGroup.group);
      }

      // 2. Payments list
      const resPayments = await fetch(`${API_BASE_URL}/api/payment/group/${selectedGroup._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const dataPayments = await resPayments.json();
      if (resPayments.ok) {
        setPayments(dataPayments);
      }

      // 3. Prize requests (Admin sees all; Member sees only their own)
      const resRequests = await fetch(`${API_BASE_URL}/api/prize-request/group/${selectedGroup._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const dataRequests = await resRequests.json();
      if (resRequests.ok) {
        setPrizeRequests(dataRequests);
      }
    } catch (err) {
      console.error('Error fetching group details:', err);
    } finally {
      setLoadingGroup(false);
    }
  };

  useEffect(() => {
    if (selectedGroup) {
      fetchGroupDetails();
    }
  }, [selectedGroup?._id]);

  // Admin Payment Approval / Rejection with Remarks
  const handlePaymentStatus = async (paymentId, action, remarks = '') => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/payment/${paymentId}/${action}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ remarks }),
      });
      const data = await res.json();
      if (res.ok) {
        fetchGroupDetails();
      } else {
        alert(data.message);
      }
    } catch (err) {
      console.error(err);
      alert(err.message);
    }
  };

  // Admin Prize Request Approval / Rejection
  const handlePrizeRequestAction = async (requestId, action) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/prize-request/${requestId}/${action}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (res.ok) {
        fetchGroupDetails();
      } else {
        alert(data.message);
      }
    } catch (err) {
      console.error(err);
      alert(err.message);
    }
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return d.toLocaleString(lang === 'ml' ? 'en-IN' : 'en-US', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const handleDeleteMember = async (member) => {
    if (!window.confirm(
      lang === 'ml'
        ? `${member.name} (#${member.kuriNumber}) എന്ന മെമ്പറെ ഗ്രൂപ്പിൽ നിന്ന് ഒഴിവാക്കണമെന്ന് ഉറപ്പാണോ?`
        : `Are you sure you want to delete ${member.name} (#${member.kuriNumber}) from this group?`
    )) {
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/kuri/${selectedGroup._id}/members/${member._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to delete member');

      setGroupDetails((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m._id !== member._id),
      }));
    } catch (err) {
      alert(err.message);
    }
  };

  const handleShareMemberWinnerWhatsApp = (member) => {
    if (!member || !selectedGroup) return;
    const origin = window.location.origin;
    const text = `🎉 *വിജയി പ്രഖ്യാപനം - കുറി നറുക്കെടുപ്പ്* 🏆\n\n` +
      `പ്രിയപ്പെട്ട *${member.name}*,\n` +
      `*"${selectedGroup.name}"* കുറി ഗ്രൂപ്പിന്റെ *മാസം #${member.wonMonth || ''}* ലെ നറുക്കെടുപ്പിൽ താങ്കളുടെ കുറി നമ്പർ വിജയിച്ചിരിക്കുന്നു!\n\n` +
      `🔢 *കുറി നമ്പർ:* #${member.kuriNumber}\n` +
      `💰 *സമ്മാനത്തുക:* ₹${selectedGroup.totalAmount ? selectedGroup.totalAmount.toLocaleString('en-IN') : ''}\n\n` +
      `സമ്മാനത്തുക കൈപ്പറ്റുന്നതിനായി ഗ്രൂപ്പ് അഡ്മിനുമായി ഉടൻ ബന്ധപ്പെടുക.\n\n` +
      `📲 *കുറി പോർട്ടൽ:* ${origin}`;

    const cleanPhone = (member.phone || '').replace(/[^0-9]/g, '');
    const url = cleanPhone.length >= 10
      ? `https://wa.me/${cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;

    window.open(url, '_blank');
  };

  // Filtered Groups for Directory List
  const adminGroups = groupsData.adminGroups || [];
  const memberGroups = groupsData.memberGroups || [];
  const allGroups = [...adminGroups, ...memberGroups];

  const displayedGroups = allGroups.filter((g) => {
    const isAdm = adminGroups.some((ag) => ag._id === g._id);
    if (groupFilter === 'ADMIN' && !isAdm) return false;
    if (groupFilter === 'MEMBER' && isAdm) return false;
    if (searchQuery.trim()) {
      return g.name.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const isAdmin = groupDetails.isAdmin;

  // --- Auth View (When Logged Out) ---
  if (!token) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex items-center justify-center p-4 relative overflow-hidden transition-colors">
        {/* Ambient Glows */}
        <div className="absolute top-1/4 left-1/4 w-72 sm:w-96 h-72 sm:h-96 bg-indigo-500/10 dark:bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-72 sm:w-96 h-72 sm:h-96 bg-purple-500/10 dark:bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />

        {/* Floating Top Controls (Theme & Language) */}
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 flex items-center gap-2 z-20">
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 shadow-sm transition"
            title={t.toggleLanguage}
          >
            <Globe className="w-3.5 h-3.5 text-indigo-500" />
            <span>{lang === 'en' ? 'മലയാളം' : 'English'}</span>
          </button>

          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl border border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 shadow-sm transition"
            title={t.toggleTheme}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
        </div>

        <div className="relative w-full max-w-md glass-panel rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 transition-colors">
          <div className="text-center mb-6">
            <div className="inline-flex p-3 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-500 text-white shadow-lg shadow-indigo-500/25 mb-3">
              <Trophy className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              {t.authPortalTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t.authPortalSubtitle}
            </p>
          </div>

          {/* Toggle Tab */}
          <div className="flex bg-slate-200/70 dark:bg-slate-900/80 p-1 rounded-2xl mb-6 border border-slate-200 dark:border-slate-800">
            <button
              onClick={() => { setIsLoginMode(true); setAuthError(''); }}
              className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-xl transition ${
                isLoginMode
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.loginTab}
            </button>
            <button
              onClick={() => { setIsLoginMode(false); setAuthError(''); }}
              className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-xl transition ${
                !isLoginMode
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.registerTab}
            </button>
          </div>

          {authError && (
            <div className="mb-4 p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-xs text-rose-600 dark:text-rose-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            {!isLoginMode && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t.yourName}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    placeholder={t.namePlaceholder}
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 placeholder-slate-400"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t.emailAddress}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  placeholder={t.emailPlaceholder}
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 placeholder-slate-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t.password}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder={t.passwordPlaceholder}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full pl-10 pr-11 py-2.5 bg-white dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 placeholder-slate-400"
                />
                {/* Password Eye Toggle */}
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
                  title={showPassword ? t.hidePassword : t.showPassword}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-bold text-sm shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 transition disabled:opacity-50"
            >
              {authLoading ? t.processing : isLoginMode ? t.loginButton : t.registerButton}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- Main Application View (Header, Groups List OR Specific Group Dashboard) ---
  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col transition-colors pb-24 md:pb-12">
      {/* Top Mobile-Friendly App Header */}
      <header className="glass-panel sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex items-center justify-between transition-colors">
        <div className="flex items-center gap-2.5 sm:gap-3">
          {selectedGroup ? (
            <button
              onClick={() => setSelectedGroup(null)}
              className="flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 text-xs font-bold transition"
              title={t.backToKuris}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{t.backToKuris}</span>
            </button>
          ) : (
            <div className="p-2 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 text-white shadow-md">
              <Trophy className="w-5 h-5" />
            </div>
          )}

          <div>
            <h1 className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white truncate max-w-[150px] sm:max-w-none">
              {selectedGroup ? selectedGroup.name : t.appTitle}
            </h1>
            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
              {selectedGroup ? `${t.monthNum} #${selectedGroup.currentMonth} / ${selectedGroup.totalMonths}` : `${t.hello}, ${user?.name}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Language Switch Button */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 shadow-sm transition"
            title={t.toggleLanguage}
          >
            <Globe className="w-3.5 h-3.5 text-indigo-500" />
            <span className="font-semibold text-[11px]">{lang === 'en' ? 'മല' : 'EN'}</span>
          </button>

          {/* Theme Switch Button */}
          <button
            onClick={toggleTheme}
            className="p-1.5 sm:p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 shadow-sm transition"
            title={t.toggleTheme}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>

          {/* New Group Button */}
          <button
            onClick={() => setShowCreateGroupModal(true)}
            className="flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-md shadow-purple-600/25 transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span className="hidden md:inline">{t.newKuri}</span>
          </button>

          {/* Logout */}
          <button
            onClick={handleLogout}
            title={t.logout}
            className="p-1.5 sm:p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/60 dark:hover:bg-slate-900 transition"
          >
            <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 space-y-5">
        {/* ======================================================== */}
        {/* VIEW 1: ALL KURI GROUPS LIST (DIRECTORY VIEW)           */}
        {/* ======================================================== */}
        {!selectedGroup ? (
          <div className="space-y-5">
            {/* Title & Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {t.myKurisTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {t.myKurisSubtitle}
                </p>
              </div>

              {/* Search Bar & Refresh */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder={t.searchKurisPlaceholder}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 shadow-sm placeholder-slate-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => fetchGroups()}
                  disabled={loadingGroups}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition shadow-sm disabled:opacity-50"
                  title={t.refreshData}
                >
                  <RotateCw className={`w-4 h-4 ${loadingGroups ? 'animate-spin text-indigo-500' : ''}`} />
                </button>
              </div>
            </div>

            {/* Filter Tabs: ALL | ADMIN | MEMBER */}
            <div className="flex items-center gap-1.5 bg-slate-200/60 dark:bg-slate-900/60 p-1 rounded-2xl w-fit border border-slate-200 dark:border-slate-800 text-xs">
              <button
                onClick={() => setGroupFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl font-bold transition ${
                  groupFilter === 'ALL'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.allTab} ({allGroups.length})
              </button>
              <button
                onClick={() => setGroupFilter('ADMIN')}
                className={`px-3 py-1.5 rounded-xl font-bold transition ${
                  groupFilter === 'ADMIN'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.adminGroupsTab} ({adminGroups.length})
              </button>
              <button
                onClick={() => setGroupFilter('MEMBER')}
                className={`px-3 py-1.5 rounded-xl font-bold transition ${
                  groupFilter === 'MEMBER'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.memberGroupsTab} ({memberGroups.length})
              </button>
            </div>

            {/* Groups Grid / List */}
            {loadingGroups ? (
              <div className="py-20 text-center glass-panel rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
                <h3 className="text-base font-bold text-slate-800 dark:text-white">{t.loadingGroups}</h3>
              </div>
            ) : displayedGroups.length === 0 ? (
              <div className="py-20 text-center glass-panel rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800">
                <Trophy className="w-14 h-14 text-indigo-500 mx-auto mb-3 opacity-70" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t.noGroupsTitle}</h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
                  {t.noGroupsDesc}
                </p>
                <button
                  onClick={() => setShowCreateGroupModal(true)}
                  className="mt-5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-indigo-600/30 transition inline-flex items-center gap-2"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{t.createGroupAction}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {displayedGroups.map((grp) => {
                  const isGrpAdmin = adminGroups.some((ag) => ag._id === grp._id);
                  const progressPct = Math.min(100, Math.round(((grp.currentMonth - 1) / grp.totalMonths) * 100));

                  return (
                    <div
                      key={grp._id}
                      onClick={() => {
                        setGroupDetails({ members: [], draws: [], isAdmin: false });
                        setPayments([]);
                        setSelectedGroup(grp);
                      }}
                      className="glass-panel rounded-2xl p-5 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 dark:hover:border-indigo-500/50 transition-all cursor-pointer shadow-sm hover:shadow-md flex flex-col justify-between group active:scale-[0.99]"
                    >
                      <div>
                        {/* Top Card Badges */}
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                              isGrpAdmin
                                ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-500/30'
                                : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {isGrpAdmin ? t.adminBadge : t.memberBadge}
                          </span>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              grp.status === 'ACTIVE'
                                ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {grp.status === 'ACTIVE' ? t.statusActive : t.statusCompleted}
                          </span>
                        </div>

                        {/* Title & Total Pool */}
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                          {grp.name}
                        </h3>
                        <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                          ₹{grp.totalAmount?.toLocaleString('en-IN')}
                        </div>

                        {/* Key Metrics */}
                        <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800 text-xs">
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                              {t.monthlyInstallment}
                            </span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                              ₹{grp.monthlyInstallment?.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                              {t.dueDateLabel}
                            </span>
                            <span className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                              {grp.dueDayOfMonth} {t.ofEveryMonth}
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="mt-3">
                          <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                            <span>{t.currentMonthProgress}</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              #{grp.currentMonth} / {grp.totalMonths}
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Card Action Footer */}
                      <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                          <span>{t.openDashboard}</span>
                          <ChevronRight className="w-4 h-4" />
                        </span>

                        {isGrpAdmin && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedGroup(grp);
                              setShowEditGroupModal(true);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                            title={t.editKuri}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* ======================================================== */
          /* VIEW 2: SELECTED KURI GROUP DASHBOARD                     */
          /* ======================================================== */
          <div className="space-y-5">
            {/* Group Banner / Header Bar */}
            <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                      isAdmin
                        ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-500/30'
                        : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {isAdmin ? t.adminBadge : t.memberBadge}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      selectedGroup.status === 'ACTIVE'
                        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {selectedGroup.status === 'ACTIVE' ? t.statusActive : t.statusCompleted}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {selectedGroup.name}
                </h2>
              </div>

              {/* Header Action Buttons */}
              <div className="self-start sm:self-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fetchGroupDetails()}
                  disabled={loadingGroup}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700/60 hover:text-indigo-600 dark:hover:text-indigo-400 transition shadow-sm disabled:opacity-60"
                  title={t.refreshData}
                >
                  <RotateCw className={`w-3.5 h-3.5 text-indigo-500 ${loadingGroup ? 'animate-spin' : ''}`} />
                  <span>{t.refreshData}</span>
                </button>

                {isAdmin && (
                  <button
                    onClick={() => setShowEditGroupModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-500/30 transition shadow-sm"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t.editKuri}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 transition-colors">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
                  <span>{t.totalAmount}</span>
                  <Award className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white">
                  ₹{selectedGroup.totalAmount?.toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {t.totalMembers}: {groupDetails.members?.length || 0}
                </div>
              </div>

              <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 transition-colors">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
                  <span>{t.monthlyInstallment}</span>
                  <Banknote className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="text-lg sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  ₹{selectedGroup.monthlyInstallment?.toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {t.dueDateLabel} {selectedGroup.dueDayOfMonth}
                </div>
              </div>

              <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 transition-colors">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
                  <span>{t.currentMonthProgress}</span>
                  <Calendar className="w-4 h-4 text-indigo-500" />
                </div>
                <div className="text-lg sm:text-2xl font-black text-indigo-600 dark:text-indigo-400">
                  #{selectedGroup.currentMonth}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1">
                    / {selectedGroup.totalMonths}
                  </span>
                </div>
                <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {selectedGroup.status === 'ACTIVE' ? t.statusActive : t.statusCompleted}
                </div>
              </div>

              <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 flex flex-col justify-between transition-colors">
                <div>
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
                    <span>{t.yourRole}</span>
                    <Users className="w-4 h-4 text-purple-500" />
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                      {isAdmin ? t.adminRole : t.memberRole}
                    </div>
                    {!isAdmin && groupDetails.members?.find((m) => m.isSelf)?.kuriNumber && groupDetails.members?.find((m) => m.isSelf)?.kuriNumber !== '***' && (
                      <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30">
                        <span>{lang === 'ml' ? 'നിങ്ങളുടെ കുറി #:' : 'Your Kuri #:'}</span>
                        <span>#{groupDetails.members.find((m) => m.isSelf).kuriNumber}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                  {isAdmin
                    ? `${groupDetails.draws?.length || 0} ${t.tabDraws}`
                    : `${groupDetails.members?.length || 0} ${t.tabMembers}`}
                </div>
              </div>
            </div>

            {/* Quick Actions & Tabs Bar (Desktop Tabs + Action Buttons) */}
            <div className="glass-panel p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
              {/* Desktop Tabs (Hidden on Mobile; Mobile uses Instagram-style Bottom Nav) */}
              <div className="hidden md:flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                <button
                  onClick={() => setActiveTab('members')}
                  className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    activeTab === 'members'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  {t.tabMembers} ({groupDetails.members?.length || 0})
                </button>
                <button
                  onClick={() => setActiveTab('payments')}
                  className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
                    activeTab === 'payments'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{t.tabPayments}</span>
                  {payments.filter((p) => p.status === 'PENDING').length > 0 && (
                    <span className="w-4 h-4 rounded-full bg-amber-500 text-slate-950 font-black text-[10px] flex items-center justify-center">
                      {payments.filter((p) => p.status === 'PENDING').length}
                    </span>
                  )}
                </button>
                {isAdmin && (
                  <>
                    <button
                      onClick={() => setActiveTab('draws')}
                      className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                        activeTab === 'draws'
                          ? 'bg-indigo-600 text-white shadow'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800'
                      }`}
                    >
                      {t.tabDraws} ({groupDetails.draws?.length || 0})
                    </button>
                    <button
                      onClick={() => setActiveTab('requests')}
                      className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
                        activeTab === 'requests'
                          ? 'bg-indigo-600 text-white shadow'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{t.tabPrizeRequests}</span>
                      {prizeRequests.filter((r) => r.status === 'PENDING').length > 0 && (
                        <span className="w-4 h-4 rounded-full bg-purple-500 text-white font-black text-[10px] flex items-center justify-center">
                          {prizeRequests.filter((r) => r.status === 'PENDING').length}
                        </span>
                      )}
                    </button>
                  </>
                )}
              </div>

              {/* Action Buttons (Touch Friendly) */}
              <div className="flex items-center gap-2 overflow-x-auto pt-1 sm:pt-0">
                <button
                  onClick={() => setShowPaymentModal(true)}
                  className="flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-xl bg-teal-50 dark:bg-teal-600/30 hover:bg-teal-100 dark:hover:bg-teal-600/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-500/30 text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>{t.actionPayDues}</span>
                </button>

                {!isAdmin && (
                  <button
                    onClick={() => setShowPrizeRequestModal(true)}
                    className="flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-600/30 hover:bg-purple-100 dark:hover:bg-purple-600/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30 text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap"
                  >
                    <HandHeart className="w-3.5 h-3.5" />
                    <span>{t.actionRequestPrize}</span>
                  </button>
                )}

                {isAdmin && (
                  <>
                    <button
                      onClick={() => setShowAddMemberModal(true)}
                      className="px-3 sm:px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/25 transition flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{t.actionAddMember}</span>
                    </button>

                    <button
                      onClick={() => setShowWheelModal(true)}
                      className="px-3 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 text-xs font-black shadow-md shadow-amber-500/20 active:scale-95 transition flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t.actionConductDraw}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* TAB CONTENT 1: Members (Mobile Responsive Cards & Desktop Table) */}
            {activeTab === 'members' && (
              <div className="glass-panel rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t.membersListTitle}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.membersListSubtitle}</p>
                  </div>
                  {loadingGroup && (
                    <div className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 font-semibold animate-pulse">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t.loadingGroupDetails}</span>
                    </div>
                  )}
                </div>

                {loadingGroup && (!groupDetails.members || groupDetails.members.length === 0) ? (
                  <div className="py-16 text-center flex flex-col items-center justify-center gap-3">
                    <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      {t.loadingGroupDetails}
                    </p>
                  </div>
                ) : groupDetails.members?.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-sm">
                    {t.noMembersYet}
                  </div>
                ) : (
                  <>
                    {/* MOBILE CARD VIEW (Phone screens) */}
                    <div className="block md:hidden divide-y divide-slate-200 dark:divide-slate-800/60">
                      {groupDetails.members?.map((m) => (
                        <div key={m._id} className="p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-12 h-12 rounded-xl border font-black text-sm flex items-center justify-center flex-shrink-0 ${
                                isAdmin || m.isSelf
                                  ? 'bg-indigo-100 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-500/40 text-indigo-700 dark:text-indigo-300'
                                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 tracking-wider'
                              }`}
                            >
                              {isAdmin || m.isSelf ? `#${m.kuriNumber}` : '#***'}
                            </span>
                            <div>
                              <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span>{m.name}</span>
                                {m.isSelf && !isAdmin && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold">
                                    {lang === 'ml' ? 'നിങ്ങൾ' : 'You'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.email}</div>
                              {m.phone && <div className="text-[10px] text-slate-400">{m.phone}</div>}
                            </div>
                          </div>

                          <div className="text-right flex-shrink-0 flex flex-col items-end gap-1.5">
                            {isAdmin ? (
                              m.hasWon ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[10px] font-bold">
                                  <Trophy className="w-3 h-3 text-amber-500" />
                                  <span>{t.statusWon} #{m.wonMonth})</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-medium">
                                  <Clock className="w-2.5 h-2.5 text-indigo-500" />
                                  <span>{t.statusEligible}</span>
                                </span>
                              )
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-medium">
                                <span>{t.memberBadge}</span>
                              </span>
                            )}

                            {isAdmin && (
                              <div className="flex items-center gap-1 mt-0.5">
                                {m.hasWon && (
                                  <button
                                    type="button"
                                    onClick={() => handleShareMemberWinnerWhatsApp(m)}
                                    className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/30 transition"
                                    title="WhatsApp വഴി അയക്കുക"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setEditingMember(m)}
                                  className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-500/30 transition"
                                  title={t.editMemberAction}
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMember(m)}
                                  className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/30 transition"
                                  title={t.deleteMemberAction}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* DESKTOP TABLE VIEW (Tablets and Desktops) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-100 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 text-xs uppercase tracking-wider">
                          <tr>
                            <th className="px-5 py-3">{t.colKuriNo}</th>
                            <th className="px-5 py-3">{t.colName}</th>
                            <th className="px-5 py-3">{t.colEmail}</th>
                            <th className="px-5 py-3">{t.colPhone}</th>
                            <th className="px-5 py-3">{t.colStatus}</th>
                            {isAdmin && <th className="px-5 py-3 text-right">{t.actionCol}</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                          {groupDetails.members?.map((m) => (
                            <tr key={m._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                              <td className="px-5 py-3.5">
                                <span
                                  className={`px-3 py-1 rounded-lg border font-extrabold text-base tracking-wider ${
                                    isAdmin || m.isSelf
                                      ? 'bg-indigo-100 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-500/40 text-indigo-700 dark:text-indigo-300'
                                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 tracking-widest'
                                  }`}
                                >
                                  {isAdmin || m.isSelf ? `#${m.kuriNumber}` : '#***'}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                                <div className="flex items-center gap-2">
                                  <span>{m.name}</span>
                                  {m.isSelf && !isAdmin && (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold">
                                      {lang === 'ml' ? 'നിങ്ങൾ' : 'You'}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300 text-xs">{m.email}</td>
                              <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400 text-xs">{m.phone || '-'}</td>
                              <td className="px-5 py-3.5">
                                {isAdmin ? (
                                  m.hasWon ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-xs font-semibold">
                                      <Trophy className="w-3.5 h-3.5 text-amber-500" />
                                      <span>{t.statusWon} #{m.wonMonth})</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs">
                                      <Clock className="w-3 h-3 text-indigo-500" />
                                      <span>{t.statusEligible}</span>
                                    </span>
                                  )
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100/70 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                                    <CheckCircle className="w-3 h-3 text-emerald-500" />
                                    <span>{t.statusActive}</span>
                                  </span>
                                )}
                              </td>
                              {isAdmin && (
                                <td className="px-5 py-3.5 text-right">
                                  <div className="flex items-center justify-end gap-2">
                                    {m.hasWon && (
                                      <button
                                        type="button"
                                        onClick={() => handleShareMemberWinnerWhatsApp(m)}
                                        className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/30 transition"
                                        title="WhatsApp വഴി അയക്കുക"
                                      >
                                        <MessageCircle className="w-4 h-4" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setEditingMember(m)}
                                      className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-500/30 transition"
                                      title={t.editMemberAction}
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMember(m)}
                                      className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/30 transition"
                                      title={t.deleteMemberAction}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB CONTENT 2: Payments & Audit Hub (Responsive Filtered Hub & Full History) */}
            {activeTab === 'payments' && (
              <div className="glass-panel rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors">
                {/* Header & Quick Financial Summary */}
                <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Receipt className="w-5 h-5 text-indigo-500" />
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">{t.paymentsTitle}</h3>
                        {loadingGroup && (
                          <div className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 font-semibold ml-2 animate-pulse">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{t.loadingPayments}</span>
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAdmin ? t.paymentsAdminSubtitle : t.paymentsMemberSubtitle}
                      </p>
                    </div>

                    {!isAdmin && (
                      <button
                        onClick={() => setShowPaymentModal(true)}
                        className="self-start sm:self-auto py-2 px-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>{t.btnSubmitPayment}</span>
                      </button>
                    )}
                  </div>

                  {/* Financial Stats Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">{lang === 'ml' ? 'ആകെ കളക്ഷൻ' : 'Total Approved'}</span>
                      <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                        ₹{payments.filter((p) => p.status === 'APPROVED').reduce((sum, p) => sum + (p.amount || 0), 0).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">{lang === 'ml' ? 'കാത്തിരിക്കുന്നവ' : 'Pending Approvals'}</span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-base font-black text-amber-600 dark:text-amber-400">
                          {payments.filter((p) => p.status === 'PENDING').length}
                        </span>
                        {payments.filter((p) => p.status === 'PENDING').length > 0 && (
                          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                        )}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block flex items-center gap-1">
                        <QrCode className="w-2.5 h-2.5 text-blue-500" />
                        UPI
                      </span>
                      <span className="text-base font-black text-blue-600 dark:text-blue-400">
                        ₹{payments.filter((p) => p.status === 'APPROVED' && p.paymentMethod === 'UPI').reduce((sum, p) => sum + (p.amount || 0), 0).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block flex items-center gap-1">
                        <Banknote className="w-2.5 h-2.5 text-amber-500" />
                        Cash
                      </span>
                      <span className="text-base font-black text-amber-600 dark:text-amber-400">
                        ₹{payments.filter((p) => p.status === 'APPROVED' && p.paymentMethod === 'Cash').reduce((sum, p) => sum + (p.amount || 0), 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* Multi-Criteria Filters & Search Bar */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {/* Month Filter */}
                    <select
                      value={paymentMonthFilter}
                      onChange={(e) => setPaymentMonthFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="ALL">{t.allMonthsFilter}</option>
                      {Array.from({ length: selectedGroup?.totalMonths || 12 }, (_, i) => i + 1).map((mNum) => (
                        <option key={mNum} value={mNum}>
                          {t.monthNum} #{mNum}
                        </option>
                      ))}
                    </select>

                    {/* Status Filter */}
                    <select
                      value={paymentStatusFilter}
                      onChange={(e) => setPaymentStatusFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="ALL">{t.allStatusFilter}</option>
                      <option value="PENDING">{t.statusPending}</option>
                      <option value="APPROVED">{t.statusApproved}</option>
                      <option value="REJECTED">{t.statusRejected}</option>
                    </select>

                    {/* Method Filter */}
                    <select
                      value={paymentMethodFilter}
                      onChange={(e) => setPaymentMethodFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="ALL">{t.allMethodsFilter}</option>
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                    </select>

                    {/* Search by member name or Kuri # */}
                    <div className="relative flex-1 min-w-[150px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={paymentSearchQuery}
                        onChange={(e) => setPaymentSearchQuery(e.target.value)}
                        placeholder={t.searchPaymentsPlaceholder}
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Payments Content */}
                {(() => {
                  const filtered = payments.filter((p) => {
                    if (paymentMonthFilter !== 'ALL' && p.month !== Number(paymentMonthFilter)) return false;
                    if (paymentStatusFilter !== 'ALL' && p.status !== paymentStatusFilter) return false;
                    if (paymentMethodFilter !== 'ALL' && p.paymentMethod !== paymentMethodFilter) return false;
                    if (paymentSearchQuery.trim()) {
                      const q = paymentSearchQuery.toLowerCase();
                      const nameMatch = p.memberId?.name?.toLowerCase().includes(q);
                      const numMatch = p.memberId?.kuriNumber?.includes(q);
                      const refMatch = p.transactionRef?.toLowerCase().includes(q);
                      if (!nameMatch && !numMatch && !refMatch) return false;
                    }
                    return true;
                  });

                  if (loadingGroup && (!payments || payments.length === 0)) {
                    return (
                      <div className="py-16 text-center flex flex-col items-center justify-center gap-3">
                        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                        <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                          {t.loadingPayments}
                        </p>
                      </div>
                    );
                  }

                  if (filtered.length === 0) {
                    return (
                      <div className="p-10 text-center space-y-2">
                        <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                          <Receipt className="w-6 h-6" />
                        </div>
                        <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                          {t.noPaymentsYet}
                        </p>
                        {(paymentMonthFilter !== 'ALL' || paymentStatusFilter !== 'ALL' || paymentMethodFilter !== 'ALL' || paymentSearchQuery) && (
                          <button
                            onClick={() => {
                              setPaymentMonthFilter('ALL');
                              setPaymentStatusFilter('ALL');
                              setPaymentMethodFilter('ALL');
                              setPaymentSearchQuery('');
                            }}
                            className="text-xs text-indigo-600 dark:text-indigo-400 underline font-semibold mt-1"
                          >
                            {lang === 'ml' ? 'ഫിൽട്ടർ ഒഴിവാക്കുക' : 'Reset filters'}
                          </button>
                        )}
                      </div>
                    );
                  }

                  return (
                    <>
                      {/* MOBILE PAYMENT CARDS */}
                      <div className="block md:hidden divide-y divide-slate-200 dark:divide-slate-800/60">
                        {filtered.map((p) => (
                          <div key={p._id} className="p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-slate-900 dark:text-white">
                                  {p.memberId?.name}
                                </span>
                                <span className="px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-extrabold text-xs">
                                  #{p.memberId?.kuriNumber}
                                </span>
                              </div>
                              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                {t.monthNum} #{p.month}
                              </span>
                            </div>

                            <div className="flex items-center justify-between">
                              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                                ₹{p.amount?.toLocaleString('en-IN')}
                              </div>
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold ${
                                  p.paymentMethod === 'UPI'
                                    ? 'bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30'
                                    : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30'
                                }`}
                              >
                                {p.paymentMethod === 'UPI' ? <QrCode className="w-3 h-3" /> : <Banknote className="w-3 h-3" />}
                                <span>{p.paymentMethod}</span>
                              </span>
                            </div>

                            {/* Timestamps */}
                            <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 dark:bg-slate-900/40 p-2 rounded-xl">
                              <div>
                                <span className="text-slate-400 block">{t.colRequestedAt}:</span>
                                <span className="text-slate-700 dark:text-slate-300 font-medium">{formatDateTime(p.paidAt)}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block">{t.colApprovedAt}:</span>
                                <span className="text-slate-700 dark:text-slate-300 font-medium">
                                  {p.approvedAt ? formatDateTime(p.approvedAt) : (p.status === 'PENDING' ? '⏳ Pending' : '-')}
                                </span>
                              </div>
                            </div>

                            {p.transactionRef && (
                              <div className="text-[11px] text-slate-500 font-mono bg-slate-100 dark:bg-slate-900/60 p-1.5 rounded-lg truncate">
                                Ref: {p.transactionRef}
                              </div>
                            )}

                            {/* Status & Actions */}
                            <div className="flex items-center justify-between pt-1">
                              <div>
                                {p.status === 'APPROVED' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                                    <CheckCircle className="w-3 h-3" />
                                    <span>{t.statusApproved}</span>
                                  </span>
                                )}
                                {p.status === 'PENDING' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold">
                                    <Clock className="w-3 h-3" />
                                    <span>{t.statusPending}</span>
                                  </span>
                                )}
                                {p.status === 'REJECTED' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                                    <XCircle className="w-3 h-3" />
                                    <span>{t.statusRejected}</span>
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedPaymentForDetails(p)}
                                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs transition flex items-center gap-1"
                                  title={t.viewDetails}
                                >
                                  <Eye className="w-3.5 h-3.5 text-indigo-500" />
                                  <span>{t.viewDetails}</span>
                                </button>

                                {isAdmin && p.status === 'PENDING' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setPaymentConfirmAction({ payment: p, action: 'approve' })}
                                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition"
                                    >
                                      {t.actionApprove}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPaymentConfirmAction({ payment: p, action: 'reject' })}
                                      className="px-2.5 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-600/30 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-500/30 font-bold text-xs transition"
                                    >
                                      {t.actionReject}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* DESKTOP TABLE VIEW */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-100 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 text-xs uppercase tracking-wider">
                            <tr>
                              <th className="px-5 py-3">{t.colMemberAndNo}</th>
                              <th className="px-5 py-3">{t.colMonth}</th>
                              <th className="px-5 py-3">{t.colAmount}</th>
                              <th className="px-5 py-3">{t.colMethod}</th>
                              <th className="px-5 py-3">{t.colRequestedAt}</th>
                              <th className="px-5 py-3">{t.colApprovedAt}</th>
                              <th className="px-5 py-3">{t.colStatus}</th>
                              <th className="px-5 py-3 text-right">{t.colAction}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                            {filtered.map((p) => (
                              <tr key={p._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                                <td className="px-5 py-3.5">
                                  <div className="font-semibold text-slate-900 dark:text-white">{p.memberId?.name}</div>
                                  <div className="text-xs text-indigo-600 dark:text-indigo-400 font-bold">
                                    #{p.memberId?.kuriNumber}
                                  </div>
                                </td>
                                <td className="px-5 py-3.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                                  {t.monthNum} #{p.month}
                                </td>
                                <td className="px-5 py-3.5 text-emerald-600 dark:text-emerald-400 font-bold">
                                  ₹{p.amount?.toLocaleString('en-IN')}
                                </td>
                                <td className="px-5 py-3.5">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                      p.paymentMethod === 'UPI'
                                        ? 'bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30'
                                        : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30'
                                    }`}
                                  >
                                    {p.paymentMethod === 'UPI' ? <QrCode className="w-3.5 h-3.5" /> : <Banknote className="w-3.5 h-3.5" />}
                                    <span>{p.paymentMethod}</span>
                                  </span>
                                </td>
                                <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400 font-medium">
                                  {formatDateTime(p.paidAt)}
                                </td>
                                <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400 font-medium">
                                  {p.approvedAt ? (
                                    <div title={p.approvedBy?.name ? `By ${p.approvedBy.name}` : ''}>
                                      <span>{formatDateTime(p.approvedAt)}</span>
                                      {p.approvedBy?.name && (
                                        <span className="block text-[10px] text-slate-400">
                                          {p.approvedBy.name}
                                        </span>
                                      )}
                                    </div>
                                  ) : p.status === 'PENDING' ? (
                                    <span className="text-amber-600 dark:text-amber-400 font-semibold">Pending</span>
                                  ) : (
                                    <span>-</span>
                                  )}
                                </td>
                                <td className="px-5 py-3.5">
                                  {p.status === 'APPROVED' && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                                      <CheckCircle className="w-3.5 h-3.5" />
                                      <span>{t.statusApproved}</span>
                                    </span>
                                  )}
                                  {p.status === 'PENDING' && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold">
                                      <Clock className="w-3.5 h-3.5" />
                                      <span>{t.statusPending}</span>
                                    </span>
                                  )}
                                  {p.status === 'REJECTED' && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>{t.statusRejected}</span>
                                    </span>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedPaymentForDetails(p)}
                                      className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition"
                                      title={t.viewDetails}
                                    >
                                      <Eye className="w-4 h-4 text-indigo-500" />
                                    </button>

                                    {isAdmin && p.status === 'PENDING' && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => setPaymentConfirmAction({ payment: p, action: 'approve' })}
                                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition"
                                        >
                                          {t.actionApprove}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setPaymentConfirmAction({ payment: p, action: 'reject' })}
                                          className="px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-600/30 hover:bg-rose-200 dark:hover:bg-rose-600/40 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-500/30 text-xs font-bold transition"
                                        >
                                          {t.actionReject}
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {/* TAB CONTENT 3: Draw History (Admin Only) */}
            {activeTab === 'draws' && isAdmin && (
              <div className="glass-panel rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t.drawsTitle}</h3>
                  {loadingGroup && (
                    <div className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 font-semibold animate-pulse">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t.loadingGroupDetails}</span>
                    </div>
                  )}
                </div>

                {loadingGroup && (!groupDetails.draws || groupDetails.draws.length === 0) ? (
                  <div className="py-16 text-center flex flex-col items-center justify-center gap-3">
                    <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      {t.loadingGroupDetails}
                    </p>
                  </div>
                ) : groupDetails.draws?.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-sm">
                    {t.noDrawsYet}
                  </div>
                ) : (
                  <>
                    {/* MOBILE DRAWS CARDS */}
                    <div className="block md:hidden divide-y divide-slate-200 dark:divide-slate-800/60">
                      {groupDetails.draws?.map((d) => (
                        <div key={d._id} className="p-4 space-y-3">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40 font-black text-sm flex items-center justify-center flex-shrink-0">
                                #{d.kuriNumber}
                              </span>
                              <div>
                                <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                                  {t.monthNum} #{d.month}
                                </div>
                                <div className="font-bold text-sm text-slate-900 dark:text-white">
                                  {d.winnerMemberId?.name || 'Winner'}
                                </div>
                                {d.originalKuriNumber && d.originalKuriNumber !== d.kuriNumber && (
                                  <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                                    {t.transferredFromLabel} #{d.originalKuriNumber}
                                    {d.originalWinnerMemberId?.name ? ` (${d.originalWinnerMemberId.name})` : ''}
                                  </div>
                                )}
                                {d.winnerChangeNote && (
                                  <div className="text-[10px] text-slate-500 dark:text-slate-400 italic">
                                    {d.winnerChangeNote}
                                  </div>
                                )}
                                <div className="text-[10px] text-slate-400">
                                  {new Date(d.drawDate).toLocaleDateString(lang === 'ml' ? 'ml-IN' : 'en-US', {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                                </div>
                              </div>
                            </div>

                            <div className="text-right">
                              <span className="text-xs text-slate-500 block">{t.colPrize}</span>
                              <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                                ₹{d.prizeAmount?.toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>

                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => setChangingDrawWinner(d)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 hover:bg-amber-100 dark:hover:bg-amber-500/30 text-xs font-bold transition"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                              <span>{t.changeWinnerBtn}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* DESKTOP TABLE VIEW */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-100 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 text-xs uppercase tracking-wider">
                          <tr>
                            <th className="px-5 py-3">{t.colMonth}</th>
                            <th className="px-5 py-3">{t.colWinnerNumber}</th>
                            <th className="px-5 py-3">{t.colWinnerName}</th>
                            <th className="px-5 py-3">{t.colPrize}</th>
                            <th className="px-5 py-3">{t.colDate}</th>
                            <th className="px-5 py-3 text-right">{t.actionCol}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                          {groupDetails.draws?.map((d) => (
                            <tr key={d._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                              <td className="px-5 py-3.5 font-bold text-indigo-600 dark:text-indigo-400">
                                {t.monthNum} #{d.month}
                              </td>
                              <td className="px-5 py-3.5">
                                <span className="px-3 py-1 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-extrabold text-base border border-amber-300 dark:border-amber-500/40">
                                  #{d.kuriNumber}
                                </span>
                              </td>
                              <td className="px-5 py-3.5">
                                <div className="font-semibold text-slate-900 dark:text-white">
                                  {d.winnerMemberId?.name || 'Unknown'}
                                </div>
                                {d.originalKuriNumber && d.originalKuriNumber !== d.kuriNumber && (
                                  <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                                    {t.transferredFromLabel} #{d.originalKuriNumber}
                                    {d.originalWinnerMemberId?.name ? ` (${d.originalWinnerMemberId.name})` : ''}
                                  </div>
                                )}
                                {d.winnerChangeNote && (
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 italic mt-0.5">
                                    {d.winnerChangeNote}
                                  </div>
                                )}
                              </td>
                              <td className="px-5 py-3.5 text-emerald-600 dark:text-emerald-400 font-bold">
                                ₹{d.prizeAmount?.toLocaleString('en-IN')}
                              </td>
                              <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                                {new Date(d.drawDate).toLocaleDateString(lang === 'ml' ? 'ml-IN' : 'en-US', {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => setChangingDrawWinner(d)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 hover:bg-amber-100 dark:hover:bg-amber-500/30 text-xs font-bold transition"
                                >
                                  <ArrowLeftRight className="w-3.5 h-3.5" />
                                  <span>{t.changeWinnerBtn}</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}
            {/* TAB CONTENT 4: Prize Requests (Admin Only) */}
            {activeTab === 'requests' && isAdmin && (
              <div className="glass-panel rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {t.prizeRequestsAdminTitle}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.prizeRequestsAdminSubtitle}
                  </p>
                </div>

                {prizeRequests.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-sm">
                    {t.noPrizeRequestsYet}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800/60">
                    {prizeRequests.map((reqItem, idx) => {
                      const hasDrawForMonth = groupDetails.draws?.some(
                        (d) => d.month === reqItem.month
                      );
                      return (
                        <div
                          key={reqItem._id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 text-[10px] font-black">
                                {t.priorityLabel} #{idx + 1}
                              </span>
                              <span className="px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
                                #{reqItem.memberId?.kuriNumber}
                              </span>
                              <span className="font-bold text-sm text-slate-900 dark:text-white">
                                {reqItem.memberId?.name}
                              </span>
                              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                • {t.monthNum} #{reqItem.month}
                              </span>
                            </div>
                            {reqItem.reason && (
                              <p className="text-xs text-slate-600 dark:text-slate-300">
                                {reqItem.reason}
                              </p>
                            )}
                            <p className="text-[11px] text-slate-400">
                              {formatDateTime(reqItem.createdAt)}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            {reqItem.status === 'PENDING' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handlePrizeRequestAction(reqItem._id, 'approve')}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
                                >
                                  {hasDrawForMonth ? t.approveAssignWinnerBtn : t.approveRequestBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePrizeRequestAction(reqItem._id, 'reject')}
                                  className="px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-600/30 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-500/30 text-xs font-bold transition"
                                >
                                  {t.rejectRequestBtn}
                                </button>
                              </>
                            ) : (
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                  reqItem.status === 'APPROVED'
                                    ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {reqItem.status === 'APPROVED' ? t.statusApproved : t.statusRejected}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ======================================================== */}
      {/* MODALS                                                   */}
      {/* ======================================================== */}
      {showWheelModal && selectedGroup && (
        <SpinningWheelModal
          groupId={selectedGroup._id}
          currentMonth={selectedGroup.currentMonth}
          groupName={selectedGroup.name}
          totalAmount={selectedGroup.totalAmount}
          lang={lang}
          onClose={() => setShowWheelModal(false)}
          onDrawComplete={() => {
            fetchGroupDetails();
            fetchGroups();
          }}
        />
      )}

      {showAddMemberModal && selectedGroup && (
        <AddMemberModal
          groupId={selectedGroup._id}
          groupName={selectedGroup.name}
          lang={lang}
          onClose={() => setShowAddMemberModal(false)}
          onMemberAdded={() => fetchGroupDetails()}
        />
      )}

      {showPaymentModal && selectedGroup && (
        <PaymentModal
          groupId={selectedGroup._id}
          groupName={selectedGroup.name}
          monthlyInstallment={selectedGroup.monthlyInstallment}
          currentMonth={selectedGroup.currentMonth}
          lang={lang}
          onClose={() => setShowPaymentModal(false)}
          onPaymentSubmitted={() => fetchGroupDetails()}
        />
      )}

      {showCreateGroupModal && (
        <CreateGroupModal
          lang={lang}
          onClose={() => setShowCreateGroupModal(false)}
          onGroupCreated={(newGroup) => {
            fetchGroups();
            setSelectedGroup(newGroup);
          }}
        />
      )}

      {showEditGroupModal && selectedGroup && (
        <EditGroupModal
          group={selectedGroup}
          lang={lang}
          onClose={() => setShowEditGroupModal(false)}
          onGroupUpdated={(updatedGroup) => {
            setSelectedGroup(updatedGroup);
            fetchGroups();
            fetchGroupDetails();
          }}
        />
      )}

      {editingMember && selectedGroup && (
        <EditMemberModal
          member={editingMember}
          groupId={selectedGroup._id}
          lang={lang}
          onClose={() => setEditingMember(null)}
          onMemberUpdated={(updatedMember) => {
            setGroupDetails((prev) => ({
              ...prev,
              members: prev.members.map((m) => (m._id === updatedMember._id ? updatedMember : m)),
            }));
            setEditingMember(null);
          }}
        />
      )}

      {selectedPaymentForDetails && (
        <PaymentDetailsModal
          payment={selectedPaymentForDetails}
          groupName={selectedGroup?.name}
          isAdmin={isAdmin}
          lang={lang}
          onClose={() => setSelectedPaymentForDetails(null)}
          onTriggerAction={(payment, action) => {
            setPaymentConfirmAction({ payment, action });
          }}
        />
      )}

      {paymentConfirmAction && (
        <PaymentConfirmModal
          payment={paymentConfirmAction.payment}
          action={paymentConfirmAction.action}
          groupName={selectedGroup?.name}
          lang={lang}
          onClose={() => setPaymentConfirmAction(null)}
          onConfirm={async (paymentId, action, remarks) => {
            await handlePaymentStatus(paymentId, action, remarks);
            if (selectedPaymentForDetails?._id === paymentId) {
              setSelectedPaymentForDetails(null);
            }
          }}
        />
      )}

      {changingDrawWinner && selectedGroup && (
        <ChangeDrawWinnerModal
          draw={changingDrawWinner}
          members={groupDetails.members}
          groupName={selectedGroup.name}
          lang={lang}
          onClose={() => setChangingDrawWinner(null)}
          onWinnerChanged={() => {
            fetchGroupDetails();
          }}
        />
      )}

      {showPrizeRequestModal && selectedGroup && (
        <PrizeRequestModal
          groupId={selectedGroup._id}
          groupName={selectedGroup.name}
          currentMonth={selectedGroup.currentMonth}
          lang={lang}
          onClose={() => setShowPrizeRequestModal(false)}
          onRequestSubmitted={() => {
            fetchGroupDetails();
          }}
        />
      )}

      {/* Mobile Instagram-Style Fixed Bottom Navigation Bar (Only inside a Group) */}
      {selectedGroup && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/90 dark:bg-slate-950/90 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
          <div className="flex items-center justify-around max-w-md mx-auto">
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl transition ${
                activeTab === 'members'
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Users className="w-5 h-5" />
              <span className="text-[10px] font-bold">{t.tabMembers}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('payments')}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl transition ${
                activeTab === 'payments'
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Receipt className="w-5 h-5" />
              {payments.filter((p) => p.status === 'PENDING').length > 0 && (
                <span className="absolute top-1 right-2 w-4 h-4 rounded-full bg-amber-500 text-slate-950 font-black text-[9px] flex items-center justify-center">
                  {payments.filter((p) => p.status === 'PENDING').length}
                </span>
              )}
              <span className="text-[10px] font-bold">{t.tabPayments}</span>
            </button>

            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('draws')}
                  className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl transition ${
                    activeTab === 'draws'
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Trophy className="w-5 h-5" />
                  <span className="text-[10px] font-bold">{t.tabDraws}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl transition ${
                    activeTab === 'requests'
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <HandHeart className="w-5 h-5" />
                  {prizeRequests.filter((r) => r.status === 'PENDING').length > 0 && (
                    <span className="absolute top-1 right-2 w-4 h-4 rounded-full bg-purple-500 text-white font-black text-[9px] flex items-center justify-center">
                      {prizeRequests.filter((r) => r.status === 'PENDING').length}
                    </span>
                  )}
                  <span className="text-[10px] font-bold">{t.tabPrizeRequests}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(true)}
                  className="flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl text-teal-600 dark:text-teal-400 transition"
                >
                  <CreditCard className="w-5 h-5" />
                  <span className="text-[10px] font-bold">{t.actionPayDues}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPrizeRequestModal(true)}
                  className="flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl text-purple-600 dark:text-purple-400 transition"
                >
                  <HandHeart className="w-5 h-5" />
                  <span className="text-[10px] font-bold">{t.actionRequestPrize}</span>
                </button>
              </>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
