import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, Bell, User, Plus, Check, X, MessageSquare, AlertTriangle, 
  Award, TrendingUp, MapPin, Map, Filter, Shield, Trash2, Clock, 
  Sparkles, Mic, Volume2, Image, FileText, Layers, Settings, Activity, 
  Info, HelpCircle, Send, CheckCircle2, ChevronRight, Eye, RefreshCw, BarChart3, HelpCircle as HelpIcon, Flame, HeartHandshake, Compass, CheckCircle
} from 'lucide-react';

// Interfaces mirroring the backend
interface Verification {
  userId: string;
  userName: string;
  role: string;
  verified: boolean;
  comment: string;
  timestamp: string;
}

interface TimelineEvent {
  status: string;
  title: string;
  description: string;
  updatedAt: string;
  updatedBy: string;
}

interface Comment {
  id: string;
  userName: string;
  role: string;
  text: string;
  timestamp: string;
}

interface Issue {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  priorityScore: number;
  status: 'Reported' | 'AI_Processed' | 'Community_Verified' | 'Assigned' | 'Work_Started' | 'Inspection' | 'Completed' | 'Closed';
  location: {
    lat: number;
    lng: number;
    address: string;
    ward: string;
  };
  image?: string;
  voiceUrl?: string;
  reportedBy: {
    id: string;
    name: string;
    role: string;
    avatar: string;
  };
  reportedAt: string;
  verifications: Verification[];
  trustScore: number;
  timeline: TimelineEvent[];
  comments: Comment[];
  duplicateOf: string | null;
  assignedDepartment?: string;
  estimatedResolutionDays?: number;
}

interface Prediction {
  id: string;
  category: string;
  confidence: number;
  location: { lat: number; lng: number; ward: string; address: string };
  reason: string;
  riskLevel: string;
  preventativeAction: string;
}

interface Stats {
  activeCount: number;
  completedCount: number;
  totalCount: number;
  resolutionRate: number;
  averageResolutionDays: number;
  categoryBreakdown: Record<string, number>;
  wardBreakdown: Record<string, number>;
  statusBreakdown: Record<string, number>;
  aiConfidence: number;
}

// User role options for simulation
const USERS = [
  { id: 'user-curr-1', name: 'Alex Rivera', role: 'Citizen', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex', points: 4250, level: 12, ward: 'West Ward' },
  { id: 'user-curr-2', name: 'Officer Bradley', role: 'Municipal Officer', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Bradley', points: 9500, level: 25, ward: 'Downtown Ward' },
  { id: 'user-curr-3', name: 'Sarah Jenkins', role: 'Volunteer Moderator', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sarah', points: 7820, level: 18, ward: 'South Ward' }
];

export default function App() {
  // Navigation & Role states
  const [activeTab, setActiveTab] = useState<'dashboard' | 'map' | 'report' | 'leaderboard' | 'rewards' | 'predictions' | 'help'>('dashboard');
  const [currentUser, setCurrentUser] = useState(USERS[0]);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Data states
  const [issues, setIssues] = useState<Issue[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Interactive UI states
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'model'; text: string }[]>([
    { role: 'model', text: 'Hello! I am your CivicHero AI Copilot. I can help you report an issue, track ongoing repair cases, or check community stats. What is on your mind today?' }
  ]);
  const [isSubmittingChat, setIsSubmittingChat] = useState(false);
  
  // Create report form states
  const [reportTitle, setReportTitle] = useState('');
  const [reportDesc, setReportDesc] = useState('');
  const [reportCategory, setReportCategory] = useState('Pothole');
  const [reportSeverity, setReportSeverity] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Medium');
  const [reportAddress, setReportAddress] = useState('');
  const [reportWard, setReportWard] = useState('Central Ward');
  const [reportImage, setReportImage] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [mapClickedCoords, setMapClickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isDuplicateDetected, setIsDuplicateDetected] = useState(false);
  const [detectedDuplicateIssue, setDetectedDuplicateIssue] = useState<Issue | null>(null);
  
  // Verification dialog states
  const [verifyComment, setVerifyComment] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  
  // Comment states
  const [newCommentText, setNewCommentText] = useState('');
  
  // Officer action states
  const [officerStatusComment, setOfficerStatusComment] = useState('');
  
  // Filter states
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [wardFilter, setWardFilter] = useState('All');
  
  // Custom toast notification system
  const [toasts, setToasts] = useState<{ id: string; type: 'success' | 'info' | 'error'; message: string }[]>([]);

  const addToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  };

  // Fetch initial system data
  const fetchData = async () => {
    setLoading(true);
    try {
      const [issuesRes, statsRes, predRes] = await Promise.all([
        fetch('/api/issues'),
        fetch('/api/dashboard/stats'),
        fetch('/api/predictions')
      ]);

      if (!issuesRes.ok || !statsRes.ok || !predRes.ok) {
        throw new Error('Failed to retrieve system data from server endpoints.');
      }

      const issuesData = await issuesRes.json();
      const statsData = await statsRes.json();
      const predData = await predRes.json();

      setIssues(issuesData);
      setStats(statsData);
      setPredictions(predData);
      setError(null);
    } catch (err: any) {
      console.error('Data fetch error:', err);
      setError('Could not establish secure websocket or REST link with CivicHero server. Falling back to local state client.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filter issues based on search & filter categories
  const filteredIssues = issues.filter(issue => {
    const matchesSearch = 
      issue.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      issue.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      issue.location.address.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = categoryFilter === 'All' || issue.category === categoryFilter;
    const matchesStatus = statusFilter === 'All' || issue.status === statusFilter;
    const matchesWard = wardFilter === 'All' || issue.location.ward === wardFilter;

    // Filter out duplicates from the main lists unless requested
    const isNotDuplicate = issue.duplicateOf === null;

    return matchesSearch && matchesCategory && matchesStatus && matchesWard && isNotDuplicate;
  });

  // Switch role handler
  const handleRoleChange = (userId: string) => {
    const user = USERS.find(u => u.id === userId);
    if (user) {
      setCurrentUser(user);
      addToast(`Switched active user to ${user.name} (${user.role})`, 'info');
    }
    setIsUserMenuOpen(false);
  };

  // Trigger simulated voice recording
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const handleVoiceSimulation = () => {
    setIsRecordingVoice(true);
    addToast('Recording neighborhood description via voice sensor...', 'info');
    setTimeout(() => {
      setIsRecordingVoice(false);
      setReportDesc(prev => (prev ? prev + ' ' : '') + 'Heavy pooling water causing structural erosion on sidewalk curb. Water flowing continuously from cracked main line.');
      addToast('Voice text transcribed with 98% accuracy!', 'success');
    }, 3000);
  };

  // Pre-configured image options for quick click selection during testing
  const SAMPLE_IMAGES = [
    { name: 'Pothole', url: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=800&q=80', cat: 'Pothole', sev: 'High' },
    { name: 'Water Pipe Burst', url: 'https://images.unsplash.com/photo-1542013936693-8848e5742383?auto=format&fit=crop&w=800&q=80', cat: 'Water Leakage', sev: 'Critical' },
    { name: 'Garbage Dump', url: 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=800&q=80', cat: 'Garbage Dumping', sev: 'Medium' },
    { name: 'Fallen Tree Branch', url: 'https://images.unsplash.com/photo-1576085898323-218337e33419?auto=format&fit=crop&w=800&q=80', cat: 'Fallen Trees', sev: 'High' }
  ];

  // AI image analyzer trigger
  const handleImageSelect = async (url: string) => {
    setReportImage(url);
    setIsAnalyzingImage(true);
    addToast('Gemini Vision model analyzing image for diagnostic indicators...', 'info');

    try {
      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: url })
      });

      if (!response.ok) throw new Error('AI Server analysis failure');

      const data = await response.json();
      
      setReportTitle(data.title || `Visual ${data.category} Incident`);
      setReportDesc(data.description || 'Auto-generated visual analysis draft.');
      setReportCategory(data.category || 'Pothole');
      setReportSeverity(data.severity || 'Medium');
      
      addToast(
        data.simulated 
          ? 'Visual telemetry classified! (Using simulated AI engine)'
          : 'Gemini Vision successfully extracted category and priority!', 
        'success'
      );
    } catch (err) {
      console.error(err);
      addToast('AI processing timed out. Categorizing under general public infrastructure.', 'error');
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  // Submit issue report handler
  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTitle || !reportDesc || !reportAddress) {
      addToast('Please complete all required fields.', 'error');
      return;
    }

    setIsReporting(true);
    addToast('Running multi-dimensional duplicate scans and validating GPS coords...', 'info');

    const lat = mapClickedCoords?.lat || 37.7749 + (Math.random() - 0.5) * 0.04;
    const lng = mapClickedCoords?.lng || -122.4194 + (Math.random() - 0.5) * 0.04;

    try {
      const payload = {
        title: reportTitle,
        description: reportDesc,
        category: reportCategory,
        severity: reportSeverity,
        location: {
          lat,
          lng,
          address: reportAddress,
          ward: reportWard
        },
        image: reportImage || undefined,
        reportedBy: {
          id: currentUser.id,
          name: currentUser.name,
          role: currentUser.role,
          avatar: currentUser.avatar
        }
      };

      const response = await fetch('/api/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error('API creation error');

      const createdIssue = await response.json();

      if (createdIssue.duplicateOf) {
        setIsDuplicateDetected(true);
        const parent = issues.find(i => i.id === createdIssue.duplicateOf);
        if (parent) {
          setDetectedDuplicateIssue(parent);
          addToast('Duplicate complaint detected nearby! Successfully linked to existing campaign.', 'info');
        }
      } else {
        addToast('Civic complaint registered successfully and routed to department!', 'success');
      }

      // Refresh listings
      await fetchData();

      // Reset form
      setReportTitle('');
      setReportDesc('');
      setReportAddress('');
      setReportImage(null);
      setMapClickedCoords(null);
      
      // Navigate to Map/Dashboard to view
      setActiveTab('dashboard');
    } catch (err) {
      console.error(err);
      addToast('Network pipeline error registering report.', 'error');
    } finally {
      setIsReporting(false);
    }
  };

  // Submit Community Verification
  const handleVerifySubmit = async (verified: boolean) => {
    if (!selectedIssue) return;
    setIsVerifying(true);

    try {
      const response = await fetch(`/api/issues/${selectedIssue.id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          userName: currentUser.name,
          role: currentUser.role,
          verified,
          comment: verifyComment || (verified ? 'Verified on-site by community member.' : 'Could not locate the described issue.')
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Verification failed');
      }

      const updatedIssue = await response.json();
      setSelectedIssue(updatedIssue);
      
      // Award gamification points to the verifier
      currentUser.points += verified ? 150 : 100;
      addToast(`Verification filed! You earned ${verified ? 150 : 100} Community Impact points!`, 'success');

      setVerifyComment('');
      await fetchData();
    } catch (err: any) {
      addToast(err.message || 'Error compiling verification logs.', 'error');
    } finally {
      setIsVerifying(false);
    }
  };

  // Submit Comments
  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIssue || !newCommentText) return;

    try {
      const response = await fetch(`/api/issues/${selectedIssue.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userName: currentUser.name,
          role: currentUser.role,
          text: newCommentText
        })
      });

      if (!response.ok) throw new Error('Failed to record comment');

      const commentData = await response.json();
      
      // Append to active selection
      setSelectedIssue(prev => prev ? {
        ...prev,
        comments: [...prev.comments, commentData]
      } : null);

      setNewCommentText('');
      addToast('Comment submitted to municipal board.', 'success');
      await fetchData();
    } catch (err) {
      addToast('Error saving comment text.', 'error');
    }
  };

  // Municipal officer status modifier
  const handleStatusUpdate = async (newStatus: Issue['status']) => {
    if (!selectedIssue) return;

    try {
      const response = await fetch(`/api/issues/${selectedIssue.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          officerName: currentUser.name,
          comment: officerStatusComment || `Work status progressed by Department Officer.`
        })
      });

      if (!response.ok) throw new Error('Officer state compilation error');

      const updated = await response.json();
      setSelectedIssue(updated);
      setOfficerStatusComment('');
      addToast(`Incident state set to [${newStatus}]! Dispatch logs updated.`, 'success');
      await fetchData();
    } catch (err) {
      addToast('Failed to transition incident state.', 'error');
    }
  };

  // AI Copilot Chat query sender
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessage) return;

    const userText = chatMessage;
    setChatHistory(prev => [...prev, { role: 'user', text: userText }]);
    setChatMessage('');
    setIsSubmittingChat(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          history: chatHistory.slice(-5) // Send sliding history
        })
      });

      if (!response.ok) throw new Error('Chatbot endpoint error');

      const data = await response.json();
      setChatHistory(prev => [...prev, { role: 'model', text: data.reply }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { role: 'model', text: 'Sorry, my server neural model experienced a momentary drop in network signal. Please try asking again!' }]);
    } finally {
      setIsSubmittingChat(false);
    }
  };

  // Map coordinate click simulation
  const handleMapClickSim = (address: string, ward: string, lat: number, lng: number) => {
    setMapClickedCoords({ lat, lng });
    setReportAddress(address);
    setReportWard(ward);
    setActiveTab('report');
    addToast(`Selected coordinates at ${address}! Fill out remaining fields or select a photo.`, 'info');
  };

  // Simulated coordinate matrix for clickable areas on our beautiful custom vector map
  const mapHotspots = [
    { name: '1042 Oak Street', ward: 'West Ward', lat: 37.7749, lng: -122.4194 },
    { name: '455 Market St', ward: 'Downtown Ward', lat: 37.7801, lng: -122.4120 },
    { name: 'Central Park North Entry', ward: 'Central Ward', lat: 37.7694, lng: -122.4412 },
    { name: '884 High Street', ward: 'South Ward', lat: 37.7650, lng: -122.4250 },
    { name: '12 Pioneer Avenue', ward: 'East Ward', lat: 37.7712, lng: -122.4054 }
  ];

  // Simulated Badge reward list
  const badgeRewards = [
    { title: 'Pothole Patrol', desc: 'Verified 5 separate road damage reports', icon: '🛣️', pts: 500, earned: true },
    { title: 'Water Warrior', desc: 'Reported an active pipe burst or leakage', icon: '💧', pts: 800, earned: true },
    { title: 'Eco Sentinel', desc: 'Participated in public cleanup campaigns', icon: '🌳', pts: 1000, earned: false },
    { title: 'Trust Pillar', desc: 'Achieved an individual Trust Confidence score of 95%+', icon: '🛡️', pts: 1200, earned: false }
  ];

  // Dynamic status badges
  const getStatusBadge = (status: Issue['status']) => {
    const styling: Record<Issue['status'], string> = {
      Reported: 'bg-slate-100 text-slate-800 border-slate-200',
      AI_Processed: 'bg-purple-100 text-purple-800 border-purple-200',
      Community_Verified: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      Assigned: 'bg-blue-100 text-blue-800 border-blue-200',
      Work_Started: 'bg-amber-100 text-amber-800 border-amber-200',
      Inspection: 'bg-teal-100 text-teal-800 border-teal-200',
      Completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      Closed: 'bg-slate-200 text-slate-600 border-slate-300'
    };

    return (
      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${styling[status]}`}>
        <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-current animate-pulse"></span>
        {status.replace('_', ' ')}
      </span>
    );
  };

  // Severity display labels
  const getSeverityBadge = (severity: Issue['severity']) => {
    const styling = {
      Low: 'bg-green-50 text-green-700 border-green-200',
      Medium: 'bg-blue-50 text-blue-700 border-blue-200',
      High: 'bg-amber-50 text-amber-700 border-amber-200',
      Critical: 'bg-rose-50 text-rose-700 border-rose-200 animate-bounce'
    };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border uppercase tracking-wide ${styling[severity]}`}>
        {severity}
      </span>
    );
  };

  return (
    <div className="flex h-screen w-full bg-slate-50 font-sans overflow-hidden">
      
      {/* Toast Overlay */}
      <div className="absolute top-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map(toast => (
          <div 
            key={toast.id} 
            id={`toast-${toast.id}`}
            className="flex items-center gap-3 p-4 bg-white/95 backdrop-blur-md rounded-xl border border-slate-200 shadow-xl pointer-events-auto transform transition-all animate-slide-in"
          >
            {toast.type === 'success' && <div className="w-2 h-2 rounded-full bg-emerald-500" />}
            {toast.type === 'info' && <div className="w-2 h-2 rounded-full bg-blue-500" />}
            {toast.type === 'error' && <div className="w-2 h-2 rounded-full bg-rose-500" />}
            <span className="text-xs font-semibold text-slate-700">{toast.message}</span>
          </div>
        ))}
      </div>

      {/* LEFT SIDEBAR */}
      <aside className="w-64 flex flex-col border-r border-slate-200 bg-white z-10 shrink-0 select-none">
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-black text-lg tracking-wider shadow-md">
            C
          </div>
          <span className="font-extrabold text-xl tracking-tight text-slate-800">
            CivicHero <span className="text-blue-600 font-bold">AI</span>
          </span>
        </div>
        
        {/* Navigation items */}
        <nav className="flex-1 px-4 space-y-1">
          <button 
            id="nav-dashboard"
            onClick={() => { setActiveTab('dashboard'); setSelectedIssue(null); }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'dashboard' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <BarChart3 className="w-5 h-5" />
            Dashboard Portal
          </button>

          <button 
            id="nav-map"
            onClick={() => { setActiveTab('map'); setSelectedIssue(null); }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'map' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <Map className="w-5 h-5" />
            Hyperlocal Issue Map
          </button>

          <button 
            id="nav-report"
            onClick={() => { setActiveTab('report'); setSelectedIssue(null); }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'report' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <Plus className="w-5 h-5" />
            Report Issue
          </button>

          <button 
            id="nav-leaderboard"
            onClick={() => { setActiveTab('leaderboard'); setSelectedIssue(null); }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'leaderboard' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <Award className="w-5 h-5" />
            Hero Leaderboard
          </button>

          <button 
            id="nav-rewards"
            onClick={() => { setActiveTab('rewards'); setSelectedIssue(null); }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'rewards' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <HeartHandshake className="w-5 h-5" />
            Redeem Rewards
          </button>

          <button 
            id="nav-predictions"
            onClick={() => { setActiveTab('predictions'); setSelectedIssue(null); }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'predictions' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <Activity className="w-5 h-5" />
            Predictive AI Engine
          </button>

          <button 
            id="nav-help"
            onClick={() => { setActiveTab('help'); setSelectedIssue(null); }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'help' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <HelpIcon className="w-5 h-5" />
            Help & Frameworks
          </button>
        </nav>

        {/* Gamification Widget */}
        <div className="p-4 border-t border-slate-100">
          <div className="bg-slate-900 rounded-2xl p-4 text-white space-y-3 shadow-lg transform transition-all hover:scale-[1.02]">
            <div className="flex justify-between items-start">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Your Impact Score</span>
              <span className="bg-blue-500 text-[9px] px-1.5 py-0.5 rounded font-bold uppercase">LVL {currentUser.level}</span>
            </div>
            <div className="text-2xl font-black">{currentUser.points.toLocaleString()} <span className="text-xs font-normal text-slate-400">pts</span></div>
            <div className="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
              <div className="bg-blue-400 h-full transition-all duration-700" style={{ width: `${(currentUser.points % 1000) / 10}%` }}></div>
            </div>
            <p className="text-[10px] text-slate-400 italic">{(1000 - (currentUser.points % 1000))} pts until Level {currentUser.level + 1}</p>
          </div>
        </div>
      </aside>

      {/* MAIN LAYOUT */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        
        {/* HEADER */}
        <header className="h-16 border-b border-slate-200 bg-white px-8 flex items-center justify-between shrink-0 select-none">
          <div className="relative w-96">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
              <Search className="w-4 h-4" />
            </span>
            <input 
              type="text" 
              placeholder="Search reports by title, category, or keyword..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-100 border border-transparent rounded-lg text-sm focus:bg-white focus:border-slate-300 focus:outline-none transition-all" 
            />
          </div>
          
          <div className="flex items-center gap-4">
            {/* Simulation Controls - Switch Roles */}
            <div className="relative">
              <button 
                id="role-switcher-btn"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border border-slate-200"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Simulate: <strong className="text-blue-600">{currentUser.role}</strong></span>
              </button>
              
              {isUserMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-2xl z-50 p-2 py-1.5">
                  <div className="text-[10px] uppercase font-bold text-slate-400 px-3 py-1 border-b border-slate-100 mb-1">
                    Select Simulation Persona
                  </div>
                  {USERS.map(u => (
                    <button
                      key={u.id}
                      onClick={() => handleRoleChange(u.id)}
                      className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 rounded-lg text-left"
                    >
                      <img src={u.avatar} alt={u.name} className="w-6 h-6 rounded-full" />
                      <div>
                        <div className="text-xs font-bold text-slate-800">{u.name}</div>
                        <div className="text-[10px] text-slate-500">{u.role} (Lvl {u.level})</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button 
              id="notifications-btn"
              onClick={() => addToast('No new urgent dispatch notifications.', 'info')}
              className="relative p-2 text-slate-400 hover:text-blue-600 transition-colors"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
            </button>
            
            <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
              <div className="text-right">
                <div className="text-xs font-extrabold text-slate-800 leading-tight">{currentUser.name}</div>
                <div className="text-[10px] text-slate-500 font-semibold">{currentUser.role}</div>
              </div>
              <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 shadow-sm overflow-hidden shrink-0">
                <img src={currentUser.avatar} alt="Avatar" className="w-full h-full object-cover" />
              </div>
            </div>
          </div>
        </header>

        {/* DYNAMIC VIEW BODY */}
        <div className="flex-1 p-8 grid grid-cols-12 gap-6 overflow-y-auto">
          {error && (
            <div className="col-span-12 p-4 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="col-span-12 flex flex-col items-center justify-center p-24 text-slate-400 space-y-2">
              <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
              <p className="text-sm font-semibold">Initializing digital ward grid & AI parameters...</p>
            </div>
          ) : (
            <>
              {/* DASHBOARD TAB */}
              {activeTab === 'dashboard' && !selectedIssue && (
                <div className="col-span-12 space-y-6">
                  {/* Top Stats Cards */}
                  <div className="grid grid-cols-4 gap-4 select-none">
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm transform transition-all hover:-translate-y-0.5">
                      <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Active Ward Incidents</div>
                      <div className="text-3xl font-black text-slate-800">{stats?.activeCount ?? 0}</div>
                      <div className="mt-2 text-[10px] text-emerald-600 flex items-center gap-1 font-bold">
                        <TrendingUp className="w-3 h-3" />
                        Live incident feed streaming
                      </div>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm transform transition-all hover:-translate-y-0.5">
                      <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Resolution Efficiency</div>
                      <div className="text-3xl font-black text-slate-800">{stats?.resolutionRate ?? 92.4}%</div>
                      <div className="mt-2 text-[10px] text-blue-600 flex items-center gap-1 font-semibold">
                        Average {stats?.averageResolutionDays ?? 3.8} business days
                      </div>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm transform transition-all hover:-translate-y-0.5">
                      <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">AI Classifier Accuracy</div>
                      <div className="text-3xl font-black text-slate-800">{stats?.aiConfidence ?? 98.2}%</div>
                      <div className="mt-2 text-[10px] text-purple-600 flex items-center gap-1 font-semibold">
                        Validated via Gemini-2.5-flash
                      </div>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm bg-gradient-to-br from-blue-600 to-indigo-700 text-white transform transition-all hover:-translate-y-0.5">
                      <div className="text-blue-100 text-[10px] font-bold uppercase tracking-wider mb-1">Eco Impact Points</div>
                      <div className="text-3xl font-black">425k</div>
                      <div className="mt-2 text-[10px] text-blue-200 font-semibold">
                        Accumulated by Citizens
                      </div>
                    </div>
                  </div>

                  {/* Split Dashboard Content */}
                  <div className="grid grid-cols-12 gap-6">
                    {/* LEFT COLUMN - FEED */}
                    <div className="col-span-8 space-y-6">
                      
                      {/* Interactive Visual Map Card inside Dashboard */}
                      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
                        <div className="flex justify-between items-center">
                          <div>
                            <h2 className="text-base font-black text-slate-800">Civic Telemetry Grid</h2>
                            <p className="text-xs text-slate-500">Live coordinates of reported issues. Click any neighborhood street hotspot to instantly report a new complaint.</p>
                          </div>
                          <button 
                            onClick={() => setActiveTab('map')}
                            className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                          >
                            <Map className="w-3.5 h-3.5" />
                            Expand Map View
                          </button>
                        </div>

                        {/* Beautiful custom vector map component */}
                        <div className="h-64 bg-slate-100 rounded-2xl border border-slate-200 relative overflow-hidden select-none">
                          {/* Map Grid Pattern Overlay */}
                          <div className="absolute inset-0 bg-grid-slate-200 bg-[size:20px_20px] opacity-40"></div>
                          
                          {/* Vector Street Lines */}
                          <svg className="absolute inset-0 w-full h-full stroke-slate-300 stroke-[2] fill-none opacity-50">
                            <path d="M 0 100 Q 200 80 400 120 T 800 100" />
                            <path d="M 0 180 L 800 180" />
                            <path d="M 120 0 L 120 300" />
                            <path d="M 450 0 C 420 150 500 200 480 300" />
                            <circle cx="350" cy="140" r="45" stroke="none" className="fill-emerald-100/40" />
                          </svg>

                          <div className="absolute top-2 left-2 bg-white/90 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-slate-200 shadow-sm flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                            <span className="text-[10px] font-bold text-slate-600">Simulating Live GPS Ward Stream</span>
                          </div>

                          {/* Render Active Issue Markers on Map */}
                          {issues.filter(i => !i.duplicateOf).map((issue, idx) => {
                            // Assign beautiful visual map coordinate placements based on issue ID/index to distribute them beautifully
                            const positions = [
                              { top: '35%', left: '25%' },
                              { top: '55%', left: '60%' },
                              { top: '42%', left: '45%' },
                              { top: '70%', left: '78%' },
                              { top: '22%', left: '72%' }
                            ];
                            const pos = positions[idx % positions.length];
                            
                            const markerColors = {
                              Pothole: 'bg-rose-500',
                              'Water Leakage': 'bg-blue-500',
                              'Garbage Dumping': 'bg-amber-500',
                              'Fallen Trees': 'bg-emerald-500'
                            };
                            const colorClass = (markerColors as any)[issue.category] || 'bg-slate-600';

                            return (
                              <button
                                key={issue.id}
                                onClick={() => { setSelectedIssue(issue); }}
                                className={`absolute ${pos.top} ${pos.left} -translate-x-1/2 -translate-y-1/2 group z-10`}
                              >
                                <span className={`absolute -inset-1.5 rounded-full ${colorClass} opacity-30 animate-ping`} />
                                <div className={`w-5 h-5 rounded-full ${colorClass} border-2 border-white shadow-lg flex items-center justify-center text-[8px] text-white font-black`}>
                                  {issue.category[0]}
                                </div>
                                
                                {/* Hover Tooltip */}
                                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-44 bg-slate-900 text-white p-2.5 rounded-xl text-left text-[10px] opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-200 transform translate-y-2 group-hover:translate-y-0 z-50 shadow-2xl">
                                  <div className="font-bold truncate">{issue.title}</div>
                                  <div className="text-[9px] text-slate-400 mt-0.5">{issue.location.address}</div>
                                  <div className="flex justify-between items-center mt-2 border-t border-slate-800 pt-1.5">
                                    <span className="text-amber-400 font-extrabold text-[9px]">Priority: {issue.priorityScore}</span>
                                    <span className="bg-white/20 px-1 rounded">{issue.status}</span>
                                  </div>
                                </div>
                              </button>
                            );
                          })}

                          {/* Printable clickable street labels on map for active hot-routing */}
                          <div className="absolute inset-0">
                            {mapHotspots.map((spot, i) => {
                              const positions = [
                                { top: '30%', left: '15%' },
                                { top: '50%', left: '70%' },
                                { top: '35%', left: '50%' },
                                { top: '75%', left: '65%' },
                                { top: '25%', left: '80%' }
                              ];
                              const p = positions[i];
                              return (
                                <button
                                  key={spot.name}
                                  onClick={() => handleMapClickSim(spot.name, spot.ward, spot.lat, spot.lng)}
                                  className={`absolute ${p.top} ${p.left} text-[9px] font-bold text-slate-500 bg-slate-200/60 hover:bg-blue-600 hover:text-white px-2 py-0.5 rounded-full border border-slate-300 transition-all shadow-sm`}
                                >
                                  📍 {spot.name.split(' ')[1] || spot.name} St
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Active Incidents Filter & Grid */}
                      <div className="space-y-4">
                        <div className="flex justify-between items-center">
                          <h3 className="font-extrabold text-slate-800">Community Complaint Dashboard</h3>
                          
                          {/* Filtering controls */}
                          <div className="flex gap-2">
                            <select 
                              value={categoryFilter}
                              onChange={(e) => setCategoryFilter(e.target.value)}
                              className="text-xs font-semibold bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-600"
                            >
                              <option value="All">All Types</option>
                              <option value="Pothole">Potholes</option>
                              <option value="Water Leakage">Water Leakages</option>
                              <option value="Garbage Dumping">Garbage Dumping</option>
                              <option value="Fallen Trees">Fallen Trees</option>
                            </select>

                            <select 
                              value={statusFilter}
                              onChange={(e) => setStatusFilter(e.target.value)}
                              className="text-xs font-semibold bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-600"
                            >
                              <option value="All">All Statuses</option>
                              <option value="Reported">Reported</option>
                              <option value="AI_Processed">AI Processed</option>
                              <option value="Community_Verified">Verified</option>
                              <option value="Work_Started">Work Started</option>
                              <option value="Completed">Completed</option>
                            </select>
                          </div>
                        </div>

                        {/* Complaint Feed Grid */}
                        <div className="space-y-4">
                          {filteredIssues.length === 0 ? (
                            <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-slate-400">
                              <Info className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                              <p className="text-sm font-semibold">No issues matching the filters found in this precinct.</p>
                            </div>
                          ) : (
                            filteredIssues.map(issue => (
                              <div 
                                key={issue.id} 
                                id={`issue-card-${issue.id}`}
                                onClick={() => setSelectedIssue(issue)}
                                className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:border-blue-400 cursor-pointer transition-all hover:shadow-md transform hover:-translate-y-0.5 flex gap-5"
                              >
                                {issue.image && (
                                  <div className="w-28 h-28 rounded-2xl overflow-hidden shrink-0 border border-slate-100 bg-slate-50">
                                    <img src={issue.image} alt={issue.title} className="w-full h-full object-cover transform transition-all hover:scale-105" />
                                  </div>
                                )}
                                
                                <div className="flex-1 min-w-0 flex flex-col justify-between">
                                  <div>
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                                          {issue.category}
                                        </span>
                                        <span className="text-slate-300">•</span>
                                        <span className="text-[10px] text-slate-400 font-bold">
                                          {issue.location.ward}
                                        </span>
                                      </div>
                                      <span className="text-[10px] text-slate-400 font-semibold">
                                        {new Date(issue.reportedAt).toLocaleDateString()}
                                      </span>
                                    </div>
                                    
                                    <h4 className="font-extrabold text-sm text-slate-800 hover:text-blue-600 truncate">
                                      {issue.title}
                                    </h4>
                                    
                                    <p className="text-xs text-slate-500 line-clamp-2 mt-1 italic leading-relaxed">
                                      "{issue.description}"
                                    </p>
                                  </div>

                                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-50">
                                    <div className="flex gap-2">
                                      {getStatusBadge(issue.status)}
                                      {getSeverityBadge(issue.severity)}
                                    </div>

                                    <div className="flex items-center gap-3">
                                      <div className="flex items-center gap-1.5">
                                        <Shield className="w-3.5 h-3.5 text-blue-600" />
                                        <span className="text-[10px] font-extrabold text-slate-700">
                                          {issue.trustScore}% Trust ({issue.verifications.length} verifications)
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {/* RIGHT COLUMN - SIDE PANELS */}
                    <div className="col-span-4 space-y-6 select-none">
                      
                      {/* AI Predictive Analytics Alert */}
                      <div className="bg-gradient-to-br from-blue-700 to-indigo-950 text-white rounded-3xl p-6 shadow-xl space-y-4">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-5 h-5 text-blue-200" />
                          <h4 className="font-black text-xs uppercase tracking-wider">AI Predictive Analysis</h4>
                        </div>
                        
                        <div className="space-y-3">
                          <p className="text-xs text-blue-100 font-medium leading-relaxed">
                            Heavy rainfall forecasted next Wednesday combined with current ward-level road telemetry indicates an <strong className="text-amber-400">82% probability</strong> of sub-surface pavement failure on Oak Street slopes.
                          </p>
                          <div className="p-3 bg-white/10 rounded-xl border border-white/10 text-[10px] text-blue-200">
                            <strong>Preventative Recommendation:</strong> Dispatched 4 maintenance crews for proactive fissure sealing. Estimated savings: $42,500.
                          </div>
                        </div>

                        <button 
                          onClick={() => { setActiveTab('predictions'); }}
                          className="w-full py-2.5 bg-white text-blue-900 rounded-xl text-xs font-black shadow-lg hover:bg-blue-50 transition-all text-center flex items-center justify-center gap-1.5"
                        >
                          Access Predictor Matrix
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Leaderboard Fast-peek */}
                      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
                        <div className="flex justify-between items-center">
                          <h4 className="font-extrabold text-slate-800">Precinct Heroes</h4>
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">TOP CITIZENS</span>
                        </div>

                        <div className="space-y-3">
                          {[
                            { name: 'Officer Bradley', pts: 9500, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Bradley', rank: 1 },
                            { name: 'Sarah Jenkins', pts: 7820, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sarah', rank: 2 },
                            { name: 'Alex Rivera', pts: 4250, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex', rank: 3 }
                          ].map((hero, idx) => (
                            <div key={idx} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50">
                              <div className="flex items-center gap-3">
                                <span className="text-xs font-black text-slate-400 w-4">#{hero.rank}</span>
                                <img src={hero.avatar} alt={hero.name} className="w-7 h-7 rounded-full border border-slate-100" />
                                <span className="text-xs font-bold text-slate-700">{hero.name}</span>
                              </div>
                              <span className="text-xs font-extrabold text-blue-600">{hero.pts.toLocaleString()} pts</span>
                            </div>
                          ))}
                        </div>

                        <button 
                          onClick={() => setActiveTab('leaderboard')}
                          className="w-full text-center py-2 text-xs font-bold text-slate-500 hover:text-blue-600 border-t border-slate-100 pt-3"
                        >
                          View Full Leaderboard
                        </button>
                      </div>

                      {/* Quick FAQ / Info */}
                      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
                        <div className="flex items-center gap-2">
                          <Info className="w-4 h-4 text-blue-600" />
                          <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">How Verification Works</h4>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          Once a citizen files a complaint, it is highlighted on nearby volunteer maps. When 3 local citizens verify the damage on-site, the complaint is elevated to <strong>Community Verified</strong>, triggering automatic priority dispatch to municipal contractors.
                        </p>
                      </div>

                    </div>
                  </div>
                </div>
              )}

              {/* REPORT ISSUE TAB */}
              {activeTab === 'report' && !selectedIssue && (
                <div className="col-span-12 max-w-4xl mx-auto w-full bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-5 mb-6">
                    <div>
                      <h2 className="text-xl font-black text-slate-800">Submit Neighborhood Complaint</h2>
                      <p className="text-xs text-slate-500 mt-1">Provide visual proof, voice notes, or select a sample image below to trigger automatic Gemini model classification.</p>
                    </div>
                    <span className="text-xs font-bold text-slate-400">Step 1 of 2: Diagnostics</span>
                  </div>

                  <form onSubmit={handleReportSubmit} className="space-y-6">
                    <div className="grid grid-cols-2 gap-6">
                      
                      {/* Left: Input details */}
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                            Select Photo (Triggers Gemini AI diagnostics)
                          </label>
                          
                          {/* Sample Image Quick Selector */}
                          <div className="grid grid-cols-4 gap-2 mb-3">
                            {SAMPLE_IMAGES.map((img, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => handleImageSelect(img.url)}
                                className={`h-16 rounded-xl overflow-hidden border-2 relative transition-all ${reportImage === img.url ? 'border-blue-600 shadow-md ring-2 ring-blue-100' : 'border-slate-200'}`}
                              >
                                <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/30 hover:bg-black/10 flex items-center justify-center text-[8px] text-white font-black uppercase text-center p-1">
                                  {img.name}
                                </div>
                              </button>
                            ))}
                          </div>
                          
                          <div className="p-4 border-2 border-dashed border-slate-200 rounded-xl text-center bg-slate-50">
                            <span className="text-[10px] font-semibold text-slate-500">
                              Custom images parsed instantly using server-side Gemini API pipeline.
                            </span>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                            Incident Title (Auto-filled by AI)
                          </label>
                          <input 
                            id="report-title-input"
                            type="text" 
                            required
                            placeholder="e.g. Water leak or road hole description"
                            value={reportTitle}
                            onChange={(e) => setReportTitle(e.target.value)}
                            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                            Category Classification
                          </label>
                          <select 
                            value={reportCategory}
                            onChange={(e) => setReportCategory(e.target.value)}
                            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 bg-white font-semibold"
                          >
                            <option value="Pothole">Pothole & Pavement</option>
                            <option value="Water Leakage">Water Pipe Leakage</option>
                            <option value="Broken Streetlight">Broken Streetlight</option>
                            <option value="Garbage Dumping">Garbage & Illegal Dumping</option>
                            <option value="Fallen Trees">Fallen Tree / Branches</option>
                            <option value="Public Infrastructure">Public Infrastructure Damage</option>
                          </select>
                        </div>
                      </div>

                      {/* Right: GPS, Severity, Speech Description */}
                      <div className="space-y-4">
                        <div>
                          <div className="flex justify-between items-center mb-1">
                            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                              Incident Details & Description
                            </label>
                            
                            {/* Voice transcript button */}
                            <button
                              type="button"
                              onClick={handleVoiceSimulation}
                              className={`text-[10px] font-bold px-2 py-1 rounded-md border transition-all flex items-center gap-1 ${isRecordingVoice ? 'bg-red-50 border-red-200 text-red-600 animate-pulse' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
                            >
                              <Mic className="w-3 h-3" />
                              {isRecordingVoice ? 'Recording...' : 'Simulate Voice Input'}
                            </button>
                          </div>
                          <textarea 
                            id="report-desc-input"
                            required
                            rows={4}
                            placeholder="Provide visual indicators, safety hazards, or details to assist maintenance dispatch..."
                            value={reportDesc}
                            onChange={(e) => setReportDesc(e.target.value)}
                            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                              Telemetry Ward Precinct
                            </label>
                            <select 
                              value={reportWard}
                              onChange={(e) => setReportWard(e.target.value)}
                              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 bg-white font-semibold"
                            >
                              <option value="Central Ward">Central Ward</option>
                              <option value="West Ward">West Ward</option>
                              <option value="East Ward">East Ward</option>
                              <option value="Downtown Ward">Downtown Ward</option>
                              <option value="South Ward">South Ward</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                              Visual Severity Code
                            </label>
                            <div className="flex gap-1 border border-slate-200 rounded-xl p-1 bg-slate-50">
                              {['Low', 'Medium', 'High', 'Critical'].map(level => (
                                <button
                                  key={level}
                                  type="button"
                                  onClick={() => setReportSeverity(level as any)}
                                  className={`flex-1 py-1 rounded-md text-[10px] font-bold transition-all ${reportSeverity === level ? 'bg-white text-slate-800 shadow-sm border border-slate-100' : 'text-slate-500 hover:bg-slate-100'}`}
                                >
                                  {level[0]}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                            Geocoded Street Address
                          </label>
                          <input 
                            id="report-address-input"
                            type="text" 
                            required
                            placeholder="e.g. 455 Market St or drag map pin"
                            value={reportAddress}
                            onChange={(e) => setReportAddress(e.target.value)}
                            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>

                    </div>

                    {isAnalyzingImage && (
                      <div className="p-4 bg-purple-50 border border-purple-200 text-purple-800 text-xs rounded-xl flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-purple-600" />
                        <span>Gemini Core analyzing structural damage... Extracting GPS duplicates. Please hold.</span>
                      </div>
                    )}

                    <div className="flex justify-end gap-3 border-t border-slate-100 pt-6">
                      <button 
                        type="button"
                        onClick={() => setActiveTab('dashboard')}
                        className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button 
                        id="submit-report-btn"
                        type="submit"
                        disabled={isReporting || isAnalyzingImage}
                        className="px-6 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-black shadow-lg hover:bg-blue-700 transition-all flex items-center gap-1.5"
                      >
                        {isReporting ? 'Routing report...' : 'Submit Incident & Auto-Verify'}
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* MAP TAB */}
              {activeTab === 'map' && !selectedIssue && (
                <div className="col-span-12 flex flex-col gap-4 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm h-[calc(100vh-140px)]">
                  <div className="flex justify-between items-center shrink-0">
                    <div>
                      <h2 className="text-base font-black text-slate-800">Hyperlocal Civic Radar Map</h2>
                      <p className="text-xs text-slate-500">Live coordinates of reported issues. Apply map filters to navigate specific neighborhood grids.</p>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => { setCategoryFilter('All'); setStatusFilter('All'); }}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-600"
                      >
                        Reset Layers
                      </button>
                      <button 
                        onClick={() => { setActiveTab('report'); }}
                        className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 rounded-lg text-xs font-black text-white shadow"
                      >
                        Add Report GPS Pin
                      </button>
                    </div>
                  </div>

                  {/* Expanded Custom Vector map */}
                  <div className="flex-1 bg-slate-100 rounded-2xl relative border border-slate-200 overflow-hidden">
                    <div className="absolute inset-0 bg-grid-slate-200 bg-[size:30px_30px] opacity-45"></div>
                    
                    {/* Vector streets outline */}
                    <svg className="absolute inset-0 w-full h-full stroke-slate-300 stroke-[3] fill-none opacity-40">
                      <path d="M 100 0 L 100 800" />
                      <path d="M 300 0 L 300 800" />
                      <path d="M 550 0 L 550 800" />
                      <path d="M 0 150 L 1000 150" />
                      <path d="M 0 350 L 1000 350" />
                      <circle cx="200" cy="250" r="100" className="fill-emerald-50/30 stroke-emerald-100" />
                      <rect x="650" y="50" width="180" height="200" rx="20" className="fill-blue-50/20 stroke-blue-100" />
                    </svg>

                    <div className="absolute top-4 left-4 flex flex-col gap-2">
                      <div className="bg-white/90 backdrop-blur-md p-3 rounded-xl border border-slate-200 shadow-lg select-none">
                        <div className="text-[10px] font-black text-slate-400 uppercase mb-1">Visual Layer Filter</div>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => setCategoryFilter('Pothole')}
                            className={`px-2.5 py-1 text-[9px] rounded font-bold ${categoryFilter === 'Pothole' ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                          >
                            Potholes
                          </button>
                          <button 
                            onClick={() => setCategoryFilter('Water Leakage')}
                            className={`px-2.5 py-1 text-[9px] rounded font-bold ${categoryFilter === 'Water Leakage' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                          >
                            Water Leaks
                          </button>
                          <button 
                            onClick={() => setCategoryFilter('Garbage Dumping')}
                            className={`px-2.5 py-1 text-[9px] rounded font-bold ${categoryFilter === 'Garbage Dumping' ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                          >
                            Dumping
                          </button>
                          <button 
                            onClick={() => setCategoryFilter('All')}
                            className="px-2 py-1 text-[9px] bg-slate-200 text-slate-800 rounded font-bold"
                          >
                            All Layers
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Interactive map coordinates marker */}
                    <div className="absolute inset-0">
                      {issues.map((issue, idx) => {
                        const positions = [
                          { top: '25%', left: '15%' },
                          { top: '45%', left: '55%' },
                          { top: '38%', left: '35%' },
                          { top: '65%', left: '72%' },
                          { top: '18%', left: '68%' }
                        ];
                        const pos = positions[idx % positions.length];
                        
                        const markerColors = {
                          Pothole: 'bg-rose-500',
                          'Water Leakage': 'bg-blue-500',
                          'Garbage Dumping': 'bg-amber-500',
                          'Fallen Trees': 'bg-emerald-500'
                        };
                        const colorClass = (markerColors as any)[issue.category] || 'bg-slate-600';

                        return (
                          <button
                            key={issue.id}
                            onClick={() => setSelectedIssue(issue)}
                            className={`absolute ${pos.top} ${pos.left} -translate-x-1/2 -translate-y-1/2 group z-10`}
                          >
                            <span className={`absolute -inset-2 rounded-full ${colorClass} opacity-35 animate-ping`} />
                            <div className={`w-7 h-7 rounded-full ${colorClass} border-2 border-white shadow-xl flex items-center justify-center text-[10px] text-white font-extrabold`}>
                              {issue.category[0]}
                            </div>
                            
                            <div className="absolute bottom-9 left-1/2 -translate-x-1/2 w-48 bg-white text-slate-800 p-3 rounded-xl text-left border border-slate-200 opacity-0 group-hover:opacity-100 transition-all pointer-events-none z-50 shadow-2xl">
                              <div className="font-extrabold text-xs text-slate-800 truncate">{issue.title}</div>
                              <div className="text-[9px] text-slate-400 truncate mt-0.5">{issue.location.address}</div>
                              <div className="flex justify-between items-center mt-2.5 pt-2 border-t border-slate-100">
                                <span className="text-[10px] font-bold text-slate-600">{issue.status}</span>
                                <span className="text-blue-600 font-extrabold text-[10px]">Verify &rarr;</span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Click simulator guide */}
                    <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md p-3.5 rounded-2xl border border-slate-200 shadow-xl flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">
                        💡 Click on any street marker in the dashboard or sidebar map to select coordinates and pre-fill your report!
                      </span>
                      <button 
                        onClick={() => handleMapClickSim('776 pine road', 'West Ward', 37.7711, -122.4188)}
                        className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold"
                      >
                        Simulate GPS Select
                      </button>
                    </div>

                  </div>
                </div>
              )}

              {/* LEADERBOARD TAB */}
              {activeTab === 'leaderboard' && (
                <div className="col-span-12 max-w-3xl mx-auto w-full space-y-6">
                  <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                    <div className="text-center space-y-2 mb-8 select-none">
                      <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-2xl shadow-inner">
                        🏆
                      </div>
                      <h2 className="text-xl font-black text-slate-800">Precinct Hero Standings</h2>
                      <p className="text-xs text-slate-500">Earn impact points by reporting issues, verifying nearby complaints, and participating in public maintenance activities.</p>
                    </div>

                    {/* Rankings grid list */}
                    <div className="space-y-3">
                      {[
                        { name: 'Officer Bradley', pts: 9500, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Bradley', rank: 1, role: 'Municipal Officer', badge: 'Chief Sentinel' },
                        { name: 'Sarah Jenkins', pts: 7820, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sarah', rank: 2, role: 'Volunteer Moderator', badge: 'Pothole Pilot' },
                        { name: 'Alex Rivera', pts: 4250, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex', rank: 3, role: 'Volunteer Citizen', badge: 'Active Observer' },
                        { name: 'Marcus Vance', pts: 3840, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Marcus', rank: 4, role: 'Citizen', badge: 'Curb Watcher' },
                        { name: 'David Chen', pts: 2120, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=David', rank: 5, role: 'Citizen', badge: 'Green Scout' }
                      ].map((hero, idx) => (
                        <div 
                          key={idx} 
                          className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${hero.name === currentUser.name ? 'bg-blue-50/50 border-blue-200 shadow-sm' : 'bg-white border-slate-100 hover:bg-slate-50'}`}
                        >
                          <div className="flex items-center gap-4">
                            <span className="text-base font-black text-slate-400 w-6 text-center">
                              {hero.rank === 1 ? '🥇' : hero.rank === 2 ? '🥈' : hero.rank === 3 ? '🥉' : `#${hero.rank}`}
                            </span>
                            <img src={hero.avatar} alt={hero.name} className="w-10 h-10 rounded-full border border-slate-200" />
                            <div>
                              <div className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                                {hero.name}
                                <span className="bg-slate-100 text-slate-500 text-[9px] px-1.5 py-0.5 rounded font-bold uppercase">
                                  {hero.badge}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 font-semibold">{hero.role}</div>
                            </div>
                          </div>
                          
                          <div className="text-right">
                            <span className="text-sm font-black text-slate-800">
                              {hero.pts.toLocaleString()}
                            </span>
                            <span className="text-[10px] text-slate-400 block font-semibold">pts</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Badge Achievements */}
                  <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                    <h3 className="font-extrabold text-slate-800 text-sm uppercase tracking-wider mb-6">Your Earned Achievements</h3>
                    <div className="grid grid-cols-2 gap-4">
                      {badgeRewards.map((badge, idx) => (
                        <div key={idx} className={`p-4 rounded-2xl border flex gap-4 items-start ${badge.earned ? 'bg-slate-50/40 border-slate-200' : 'bg-slate-100/50 border-transparent opacity-60'}`}>
                          <div className="text-2xl p-2 bg-white rounded-xl shadow-sm border border-slate-100 shrink-0">
                            {badge.icon}
                          </div>
                          <div>
                            <div className="text-xs font-black text-slate-800 flex items-center gap-2">
                              {badge.title}
                              {badge.earned && <span className="text-[9px] text-emerald-600 font-bold uppercase">Earned</span>}
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">{badge.desc}</p>
                            <span className="text-[9px] text-blue-600 font-extrabold mt-2 block">+{badge.pts} pts Reward</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* REWARDS TAB */}
              {activeTab === 'rewards' && (
                <div className="col-span-12 max-w-4xl mx-auto w-full space-y-6">
                  <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-5 mb-6">
                      <div>
                        <h2 className="text-xl font-black text-slate-800">Eco Rewards Store</h2>
                        <p className="text-xs text-slate-500 mt-1">Redeem your community impact points for civic perks, transit passes, and eco donations.</p>
                      </div>
                      
                      <div className="bg-slate-900 text-white rounded-xl px-4 py-2 text-right">
                        <span className="text-[9px] uppercase font-bold text-slate-400">Available points</span>
                        <div className="text-base font-black">{currentUser.points.toLocaleString()} pts</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      {[
                        { title: 'Public Transit Pass', desc: 'Complimentary weekly metro or bus card voucher.', pts: 2500, icon: '🚇', code: 'TRAN-924' },
                        { title: 'Community Coffee Cup', desc: 'Valid at any civic partner local coffee house.', pts: 1000, icon: '☕', code: 'COFF-421' },
                        { title: 'Plant 10 Trees Donation', desc: 'We plant 10 broadleaf oaks in South Ward Park on your behalf.', pts: 1500, icon: '🌳', code: 'TREE-883' },
                        { title: 'Public Pool Pass', desc: 'Single entry ticket to any precinct aquatic leisure center.', pts: 1200, icon: '🏊', code: 'POOL-123' },
                        { title: 'Local Library Credit', desc: 'Forgives any late return book fees or yields premium digital rentals.', pts: 800, icon: '📚', code: 'BOOK-552' }
                      ].map((item, idx) => (
                        <div key={idx} className="border border-slate-100 rounded-2xl p-4 flex flex-col justify-between hover:shadow-md transition-all bg-slate-50">
                          <div>
                            <div className="text-3xl mb-2">{item.icon}</div>
                            <h4 className="font-extrabold text-slate-800 text-xs">{item.title}</h4>
                            <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">{item.desc}</p>
                          </div>
                          
                          <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between">
                            <span className="text-xs font-black text-blue-600">{item.pts.toLocaleString()} pts</span>
                            <button
                              onClick={() => {
                                if (currentUser.points >= item.pts) {
                                  currentUser.points -= item.pts;
                                  addToast(`Redeemed ${item.title}! Your voucher code is ${item.code}`, 'success');
                                  fetchData();
                                } else {
                                  addToast('Insufficient impact points to redeem this reward.', 'error');
                                }
                              }}
                              className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-[10px] font-bold rounded-md"
                            >
                              Redeem
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* PREDICTIVE AI TAB */}
              {activeTab === 'predictions' && (
                <div className="col-span-12 max-w-4xl mx-auto w-full space-y-6">
                  <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                    <div className="border-b border-slate-100 pb-5 mb-6">
                      <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                        <Sparkles className="w-5.5 h-5.5 text-purple-600 animate-pulse" />
                        AI Predictive Risk Matrix
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">Using predictive models analyzing thermal camera data, street age, and upcoming weather telemetry to anticipate public failures.</p>
                    </div>

                    <div className="space-y-4">
                      {predictions.map(pred => (
                        <div key={pred.id} className="p-5 border border-slate-200 rounded-2xl hover:border-blue-400 bg-slate-50/50 flex flex-col justify-between">
                          <div className="flex justify-between items-start mb-3">
                            <div>
                              <span className={`px-2 py-0.5 text-[9px] font-extrabold rounded uppercase tracking-wide ${pred.riskLevel === 'Critical' ? 'bg-red-100 text-red-800 border-red-200' : 'bg-amber-100 text-amber-800'}`}>
                                {pred.riskLevel} Risk Code
                              </span>
                              <h4 className="font-extrabold text-sm text-slate-800 mt-1">{pred.category} Predictor (Confidence {pred.confidence}%)</h4>
                            </div>
                            <span className="text-xs text-slate-400 font-semibold">{pred.location.ward}</span>
                          </div>

                          <div className="grid grid-cols-2 gap-4 my-2 text-[11px] text-slate-600 bg-white p-3 rounded-xl border border-slate-100">
                            <div>
                              <strong className="text-slate-700">Analytical Rationale:</strong>
                              <p className="text-slate-500 mt-0.5 leading-relaxed">{pred.reason}</p>
                            </div>
                            <div>
                              <strong className="text-slate-700">Pre-emptive Action Scheduled:</strong>
                              <p className="text-slate-500 mt-0.5 leading-relaxed">{pred.preventativeAction}</p>
                            </div>
                          </div>

                          <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between items-center">
                            <span className="text-[10px] text-slate-400 font-semibold">📍 Geolocation: {pred.location.address}</span>
                            <button
                              onClick={() => {
                                addToast('Pre-emptive work order dispatched to maintenance contractor queue.', 'success');
                              }}
                              className="px-3 py-1 bg-slate-900 text-white hover:bg-slate-800 text-[10px] font-bold rounded-lg"
                            >
                              Dispatch Dispatcher Now
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* HELP TAB */}
              {activeTab === 'help' && (
                <div className="col-span-12 max-w-3xl mx-auto w-full bg-white border border-slate-200 rounded-3xl p-8 shadow-sm space-y-6 select-none">
                  <div>
                    <h2 className="text-xl font-black text-slate-800">Framework Integrations Guide</h2>
                    <p className="text-xs text-slate-500 mt-1">Understand the robust scalable architecture, geocoded services, and Gemini models powering CivicHero AI.</p>
                  </div>

                  <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                      <h4 className="font-bold text-slate-800 mb-1">🧠 Server-Side Gemini API Engine</h4>
                      <p>
                        Image Upload triggers standard `gemini-2.5-flash` model inference via Node.js server to automatically diagnose categorizations and severity metrics, keeping sensitive API keys 100% secure from browser clients.
                      </p>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                      <h4 className="font-bold text-slate-800 mb-1">🗺️ Hyperlocal Duplicate Mitigation System</h4>
                      <p>
                        Our backend runs haversine distance coordinates comparison. New complaints within 120 meters of the same category are flagged, merging timelines and preventing municipal contract bloat.
                      </p>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                      <h4 className="font-bold text-slate-800 mb-1">🎮 Real-Time Gamification Loops</h4>
                      <p>
                        Positive verifications increment local trust meters. High trust metrics trigger automated status changes, instantly awarding impact points toward eco transit passes in our Rewards Store.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* INDIVIDUAL COMPLAINT DETAIL VIEW */}
              {selectedIssue && (
                <div className="col-span-12 max-w-5xl mx-auto w-full grid grid-cols-12 gap-6 bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                  
                  {/* Title Bar & Back Button */}
                  <div className="col-span-12 flex justify-between items-center border-b border-slate-100 pb-4 mb-2 select-none">
                    <button 
                      onClick={() => setSelectedIssue(null)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1"
                    >
                      &larr; Back to Listings
                    </button>
                    <div className="flex gap-2">
                      <span className="text-xs font-bold text-slate-400">Incident Code: {selectedIssue.id}</span>
                    </div>
                  </div>

                  {/* Left Column: Image, Details, Comments */}
                  <div className="col-span-7 space-y-6">
                    {selectedIssue.image && (
                      <div className="w-full h-72 rounded-2xl overflow-hidden border border-slate-100 bg-slate-50 relative">
                        <img src={selectedIssue.image} alt={selectedIssue.title} className="w-full h-full object-cover" />
                        <div className="absolute bottom-3 left-3 bg-black/65 backdrop-blur-sm px-2.5 py-1 rounded text-[10px] text-white font-semibold">
                          📷 Visual Evidence Submitted via Geolocation
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        {getStatusBadge(selectedIssue.status)}
                        {getSeverityBadge(selectedIssue.severity)}
                        <span className="text-[10px] text-slate-400 font-bold uppercase">{selectedIssue.category}</span>
                      </div>
                      
                      <h3 className="text-lg font-black text-slate-800 leading-tight">
                        {selectedIssue.title}
                      </h3>

                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-2 select-none">
                        <img src={selectedIssue.reportedBy.avatar} className="w-5 h-5 rounded-full" />
                        <span>Reported by <strong>{selectedIssue.reportedBy.name}</strong> ({selectedIssue.reportedBy.role})</span>
                        <span>•</span>
                        <span>{new Date(selectedIssue.reportedAt).toLocaleString()}</span>
                      </div>

                      <p className="text-sm text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-100 italic mt-3 leading-relaxed">
                        "{selectedIssue.description}"
                      </p>
                    </div>

                    {/* Community Comments Section */}
                    <div className="space-y-4 border-t border-slate-100 pt-6">
                      <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Board Comments ({selectedIssue.comments.length})</h4>
                      
                      <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
                        {selectedIssue.comments.length === 0 ? (
                          <p className="text-xs text-slate-400 italic">No community remarks yet. Share local findings below.</p>
                        ) : (
                          selectedIssue.comments.map(c => (
                            <div key={c.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <div className="flex justify-between items-center text-[10px] text-slate-400 mb-1 select-none">
                                <span className="font-bold text-slate-700">{c.userName} ({c.role})</span>
                                <span>{new Date(c.timestamp).toLocaleTimeString()}</span>
                              </div>
                              <p className="text-xs text-slate-600">{c.text}</p>
                            </div>
                          ))
                        )}
                      </div>

                      <form onSubmit={handleCommentSubmit} className="flex gap-2">
                        <input 
                          id="comment-text-input"
                          type="text" 
                          required
                          placeholder="Add details, coordinates update, or municipal remarks..."
                          value={newCommentText}
                          onChange={(e) => setNewCommentText(e.target.value)}
                          className="flex-1 border border-slate-200 rounded-xl px-4 py-2 text-xs focus:outline-none focus:border-blue-500"
                        />
                        <button 
                          id="send-comment-btn"
                          type="submit"
                          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl"
                        >
                          Comment
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Right Column: Life cycle Timeline & Verifications */}
                  <div className="col-span-5 space-y-6">
                    
                    {/* Trust confidence box */}
                    <div className="bg-blue-50/50 border border-blue-200 rounded-2xl p-4 space-y-3 select-none">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider">Community Confidence Score</span>
                        <span className="text-xs font-black text-blue-700">{selectedIssue.trustScore}%</span>
                      </div>
                      
                      <div className="w-full bg-blue-100 h-2 rounded-full overflow-hidden">
                        <div className="bg-blue-600 h-full transition-all" style={{ width: `${selectedIssue.trustScore}%` }}></div>
                      </div>

                      <div className="flex items-center gap-1 text-[10px] text-blue-600 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Requires 75%+ consensus to auto-route to Contractor Dispatch.</span>
                      </div>
                    </div>

                    {/* Submit Verification Action Panel */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                      <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider select-none">On-Site Verification Review</h4>
                      <p className="text-[10px] text-slate-500 select-none">Have you seen this issue physically in person? Review this complaint to earn Level points.</p>
                      
                      <input 
                        id="verify-comment-input"
                        type="text" 
                        placeholder="On-site findings (optional)..."
                        value={verifyComment}
                        onChange={(e) => setVerifyComment(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-blue-500"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          id="btn-verify-approve"
                          onClick={() => handleVerifySubmit(true)}
                          disabled={isVerifying}
                          className="py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg flex items-center justify-center gap-1 shadow-sm"
                        >
                          <Check className="w-3 h-3" />
                          Verify Exists
                        </button>
                        <button
                          id="btn-verify-reject"
                          onClick={() => handleVerifySubmit(false)}
                          disabled={isVerifying}
                          className="py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded-lg flex items-center justify-center gap-1 border border-slate-200"
                        >
                          <X className="w-3 h-3" />
                          Not Found
                        </button>
                      </div>
                    </div>

                    {/* Timeline Tracker */}
                    <div className="space-y-4">
                      <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider select-none">Complaint Lifecycle Timeline</h4>
                      
                      <div className="space-y-4 relative pl-4 before:absolute before:inset-y-1 before:left-1 before:w-[2px] before:bg-slate-200">
                        {selectedIssue.timeline.map((event, idx) => (
                          <div key={idx} className="relative space-y-1">
                            {/* Pulse dot */}
                            <span className="absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full bg-white border-[3px] border-blue-600" />
                            
                            <div className="flex justify-between items-center text-[10px] text-slate-400 select-none">
                              <span className="font-bold text-slate-700">{event.title}</span>
                              <span>{new Date(event.updatedAt).toLocaleDateString()}</span>
                            </div>
                            <p className="text-[11px] text-slate-500 leading-relaxed">{event.description}</p>
                            <span className="text-[9px] text-slate-400 block select-none">By: {event.updatedBy}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* MUNICIPAL OFFICER ADMINISTRATIVE ACTION CONTROLS */}
                    {currentUser.role === 'Municipal Officer' && (
                      <div className="border-t border-slate-100 pt-5 space-y-3">
                        <h4 className="font-extrabold text-blue-600 text-xs uppercase tracking-wider select-none">Municipal Officer Dispatch Dashboard</h4>
                        
                        <input 
                          id="officer-comment-input"
                          type="text" 
                          placeholder="Update work details or contractor dispatch comments..."
                          value={officerStatusComment}
                          onChange={(e) => setOfficerStatusComment(e.target.value)}
                          className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-blue-500"
                        />

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            id="btn-officer-start-work"
                            onClick={() => handleStatusUpdate('Work_Started')}
                            className="py-1.5 bg-blue-600 text-white text-[10px] font-extrabold rounded-lg hover:bg-blue-700"
                          >
                            Mark Work Started
                          </button>
                          <button
                            id="btn-officer-complete"
                            onClick={() => handleStatusUpdate('Completed')}
                            className="py-1.5 bg-emerald-600 text-white text-[10px] font-extrabold rounded-lg hover:bg-emerald-700"
                          >
                            Mark Completed & Safe
                          </button>
                        </div>
                      </div>
                    )}

                  </div>

                </div>
              )}
            </>
          )}

        </div>

        {/* FLOATING GEMINI COPILOT CHAT TRIGGER */}
        <div className="absolute bottom-6 right-6 z-40 select-none">
          {isCopilotOpen ? (
            <div className="w-80 h-96 bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-slide-in">
              {/* Chat Title */}
              <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-4 text-white flex justify-between items-center">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-blue-200 animate-pulse" />
                  <span className="font-extrabold text-xs">CivicHero AI Copilot</span>
                </div>
                <button 
                  onClick={() => setIsCopilotOpen(false)}
                  className="text-white hover:text-blue-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Chat Content Panel */}
              <div className="flex-1 p-4 overflow-y-auto space-y-3">
                {chatHistory.map((h, i) => (
                  <div key={i} className={`flex ${h.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`p-3 rounded-xl text-xs max-w-[85%] leading-relaxed ${h.role === 'user' ? 'bg-blue-600 text-white font-medium' : 'bg-slate-100 text-slate-700 border border-slate-100'}`}>
                      {h.text}
                    </div>
                  </div>
                ))}
                {isSubmittingChat && (
                  <div className="flex justify-start">
                    <div className="p-3 bg-slate-100 text-slate-500 rounded-xl text-xs flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Thinking...</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Chat Input Bar */}
              <form onSubmit={handleSendChat} className="p-3 border-t border-slate-100 flex gap-1.5 bg-slate-50">
                <input 
                  id="chat-input"
                  type="text" 
                  placeholder="Ask copilot about potholes, water leaks..."
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-blue-500"
                />
                <button 
                  id="send-chat-btn"
                  type="submit"
                  className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          ) : (
            <button
              id="open-copilot-btn"
              onClick={() => setIsCopilotOpen(true)}
              className="bg-slate-900 hover:bg-slate-800 text-white font-black px-4 py-3 rounded-full shadow-2xl flex items-center gap-2 transform transition-all hover:scale-105"
            >
              <Sparkles className="w-4 h-4 text-blue-300 animate-pulse" />
              <span>Ask AI Copilot</span>
            </button>
          )}
        </div>

      </main>
    </div>
  );
}
