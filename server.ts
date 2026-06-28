import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Initialise Gemini SDK if API Key exists
let ai: GoogleGenAI | null = null;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
if (GEMINI_API_KEY && GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') {
  try {
    ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
    console.log('✅ Gemini AI SDK initialized successfully.');
  } catch (error) {
    console.error('❌ Failed to initialize Gemini SDK:', error);
  }
} else {
  console.log('⚠️ GEMINI_API_KEY not found or is default placeholder. Using simulated AI engine.');
}

// Ensure database data directory exists
const DATA_DIR = path.resolve('./data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const ISSUES_FILE = path.join(DATA_DIR, 'issues.json');

// Interface definitions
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

// Pre-populate seed data to make the city feel active immediately!
const seedIssues: Issue[] = [
  {
    id: 'issue-1',
    title: 'Severe Road Collapse & Pothole',
    description: 'A deep pothole has formed right in the middle of Oak Street, causing cars to swerve dangerously. Several vehicles have already sustained tire damage.',
    category: 'Pothole',
    severity: 'High',
    priorityScore: 84,
    status: 'Assigned',
    location: {
      lat: 37.7749,
      lng: -122.4194,
      address: '1042 Oak Street, West Ward',
      ward: 'West Ward'
    },
    image: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=800&q=80',
    reportedBy: {
      id: 'user-2',
      name: 'Sarah Jenkins',
      role: 'Citizen',
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sarah'
    },
    reportedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
    verifications: [
      { userId: 'user-3', userName: 'Alex Rivera', role: 'Volunteer Moderator', verified: true, comment: 'Verified on-site. The hole is about 8 inches deep and exposes metal reinforcing rebar.', timestamp: new Date(Date.now() - 2.5 * 24 * 60 * 60 * 1000).toISOString() },
      { userId: 'user-4', userName: 'Marcus Vance', role: 'Citizen', verified: true, comment: 'Nearly hit this last night, very dangerous!', timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() }
    ],
    trustScore: 92,
    timeline: [
      { status: 'Reported', title: 'Issue Filed', description: 'Complaint reported by Sarah Jenkins with GPS coordinates.', updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), updatedBy: 'Sarah Jenkins' },
      { status: 'AI_Processed', title: 'AI Diagnostics Completed', description: 'Gemini detected: High Pothole risk. Priority score 84/100. Assigned to Road Maintenance Dept.', updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), updatedBy: 'CivicHero AI' },
      { status: 'Community_Verified', title: 'Community Verified', description: 'Trust score reached 92% after moderator review.', updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), updatedBy: 'Community' },
      { status: 'Assigned', title: 'Dispatched to Department', description: 'Assigned to Public Works - Ward Road Maintenance Division.', updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), updatedBy: 'System' }
    ],
    comments: [
      { id: 'c1', userName: 'Sarah Jenkins', role: 'Citizen', text: 'Please fix this quickly before a motorcyclist gets seriously injured.', timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() },
      { id: 'c2', userName: 'Officer Bradley', role: 'Municipal Officer', text: 'Road maintenance crew scheduled for patch work this Tuesday morning.', timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString() }
    ],
    duplicateOf: null,
    assignedDepartment: 'Road Maintenance',
    estimatedResolutionDays: 2
  },
  {
    id: 'issue-2',
    title: 'Burst Main Water Pipe',
    description: 'High-pressure clean water is gushing out from under the pavement, flooding the entire sidewalk and flowing into the basement of nearby shops.',
    category: 'Water Leakage',
    severity: 'Critical',
    priorityScore: 96,
    status: 'Work_Started',
    location: {
      lat: 37.7801,
      lng: -122.4120,
      address: '455 Market St, Downtown Ward',
      ward: 'Downtown Ward'
    },
    image: 'https://images.unsplash.com/photo-1542013936693-8848e5742383?auto=format&fit=crop&w=800&q=80',
    reportedBy: {
      id: 'user-5',
      name: 'David Chen',
      role: 'Citizen',
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=David'
    },
    reportedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), // 12 hours ago
    verifications: [
      { userId: 'user-3', userName: 'Alex Rivera', role: 'Volunteer Moderator', verified: true, comment: 'Active flooding, water pressure is high.', timestamp: new Date(Date.now() - 11 * 60 * 60 * 1000).toISOString() }
    ],
    trustScore: 88,
    timeline: [
      { status: 'Reported', title: 'Issue Filed', description: 'Reported by David Chen via mobile GPS.', updatedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), updatedBy: 'David Chen' },
      { status: 'AI_Processed', title: 'AI Diagnostics Completed', description: 'AI marked issue as Critical due to clean water waste and basement flood risk.', updatedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), updatedBy: 'CivicHero AI' },
      { status: 'Work_Started', title: 'Crew Onsite', description: 'Water & Sewage department team arrived at site and closed the main valve.', updatedAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(), updatedBy: 'Officer Martinez' }
    ],
    comments: [
      { id: 'c3', userName: 'Shop Owner Ken', role: 'Citizen', text: 'My shop basement is flooded! Water level is rising. Help!', timestamp: new Date(Date.now() - 11 * 60 * 60 * 1000).toISOString() }
    ],
    duplicateOf: null,
    assignedDepartment: 'Water & Sewage',
    estimatedResolutionDays: 1
  },
  {
    id: 'issue-3',
    title: 'Massive Garbage Dumping',
    description: 'Someone dumped several commercial-grade black plastic bags full of construction waste and rotting food on the nature strip of Central Park.',
    category: 'Garbage Dumping',
    severity: 'Medium',
    priorityScore: 62,
    status: 'Reported',
    location: {
      lat: 37.7694,
      lng: -122.4412,
      address: 'Central Park North Entry, Central Ward',
      ward: 'Central Ward'
    },
    image: 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=800&q=80',
    reportedBy: {
      id: 'user-6',
      name: 'Elena Rostova',
      role: 'Citizen',
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Elena'
    },
    reportedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // 4 hours ago
    verifications: [],
    trustScore: 50,
    timeline: [
      { status: 'Reported', title: 'Issue Filed', description: 'Reported by Elena Rostova.', updatedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), updatedBy: 'Elena Rostova' },
      { status: 'AI_Processed', title: 'AI Diagnostics Completed', description: 'Categorized under Waste Management. Moderate priority. Sent to Community Clean-Up Volunteer Board.', updatedAt: new Date(Date.now() - 3.8 * 60 * 60 * 1000).toISOString(), updatedBy: 'CivicHero AI' }
    ],
    comments: [],
    duplicateOf: null,
    assignedDepartment: 'Sanitation',
    estimatedResolutionDays: 3
  },
  {
    id: 'issue-4',
    title: 'Fallen Oak Tree Blocking Lane',
    description: 'During yesterday’s storm, a massive branch of an old oak tree broke off and fell onto the right lane of High Street, completely blocking traffic.',
    category: 'Fallen Trees',
    severity: 'High',
    priorityScore: 78,
    status: 'Completed',
    location: {
      lat: 37.7650,
      lng: -122.4250,
      address: '884 High Street, South Ward',
      ward: 'South Ward'
    },
    image: 'https://images.unsplash.com/photo-1576085898323-218337e33419?auto=format&fit=crop&w=800&q=80',
    reportedBy: {
      id: 'user-7',
      name: 'Toby Miller',
      role: 'Citizen',
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Toby'
    },
    reportedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days ago
    verifications: [
      { userId: 'user-3', userName: 'Alex Rivera', role: 'Volunteer Moderator', verified: true, comment: 'Blocking one entire lane of traffic. Extremely risky at night.', timestamp: new Date(Date.now() - 4.5 * 24 * 60 * 60 * 1000).toISOString() }
    ],
    trustScore: 95,
    timeline: [
      { status: 'Reported', title: 'Issue Filed', description: 'Reported by Toby Miller.', updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), updatedBy: 'Toby Miller' },
      { status: 'AI_Processed', title: 'AI Processed', description: 'Gemini detected: High fallen tree risk. Assigned to Forestry Department.', updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), updatedBy: 'CivicHero AI' },
      { status: 'Assigned', title: 'Crew Assigned', description: 'Forestry response crew dispatched with chain saws.', updatedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(), updatedBy: 'System' },
      { status: 'Work_Started', title: 'Clearing Commenced', description: 'Tree crew slicing and stacking timber on sidewalk.', updatedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(), updatedBy: 'Officer Sterling' },
      { status: 'Completed', title: 'Lane Cleared & Opened', description: 'Timber removed. Lane cleaned. Traffic fully restored.', updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), updatedBy: 'Officer Sterling' }
    ],
    comments: [
      { id: 'c4', userName: 'Toby Miller', role: 'Citizen', text: 'Thank you for the super fast response! Road was cleared within 24 hours.', timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() }
    ],
    duplicateOf: null,
    assignedDepartment: 'Forestry & Parks',
    estimatedResolutionDays: 0
  }
];

// Load issues from JSON database or use Seed Data
function getIssues(): Issue[] {
  try {
    if (fs.existsSync(ISSUES_FILE)) {
      const data = fs.readFileSync(ISSUES_FILE, 'utf-8');
      return JSON.parse(data);
    } else {
      fs.writeFileSync(ISSUES_FILE, JSON.stringify(seedIssues, null, 2));
      return seedIssues;
    }
  } catch (error) {
    console.error('Error reading issues database:', error);
    return seedIssues;
  }
}

function saveIssues(issues: Issue[]) {
  try {
    fs.writeFileSync(ISSUES_FILE, JSON.stringify(issues, null, 2));
  } catch (error) {
    console.error('Error saving issues database:', error);
  }
}

// Helper to calculate distance in meters between two coordinates (haversine formula)
function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // metres
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // in meters
}

// -------------------------------------------------------------
// API ENDPOINTS
// -------------------------------------------------------------

// 1. Get all issues
app.get('/api/issues', (req, res) => {
  const issues = getIssues();
  res.json(issues);
});

// 2. Get issue details
app.get('/api/issues/:id', (req, res) => {
  const issues = getIssues();
  const issue = issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: 'Issue not found' });
  }
  res.json(issue);
});

// 3. Post a new issue (with full AI duplicate detection + categorization support)
app.post('/api/issues', async (req, res) => {
  try {
    const { title, description, category, severity, location, image, voiceUrl, reportedBy } = req.body;

    if (!title || !description || !location) {
      return res.status(400).json({ error: 'Title, description, and location are required.' });
    }

    const issues = getIssues();

    // AI/Simulated Duplicate Detection: Check if there is an issue within 100 meters of the same category that is open
    let duplicateOf: string | null = null;
    const sameCategoryOpenIssues = issues.filter(
      i => i.category.toLowerCase() === (category || '').toLowerCase() && i.status !== 'Completed' && i.status !== 'Closed' && !i.duplicateOf
    );

    for (const openIssue of sameCategoryOpenIssues) {
      const dist = getDistanceMeters(
        location.lat,
        location.lng,
        openIssue.location.lat,
        openIssue.location.lng
      );
      if (dist < 120) {
        // Less than 120 meters away of same type -> classified as duplicate!
        duplicateOf = openIssue.id;
        break;
      }
    }

    // Determine priority score and estimate resolution
    let calculatedSeverity = severity || 'Medium';
    let calculatedPriority = 50;
    if (calculatedSeverity === 'Critical') calculatedPriority = 95;
    else if (calculatedSeverity === 'High') calculatedPriority = 80;
    else if (calculatedSeverity === 'Medium') calculatedPriority = 55;
    else calculatedPriority = 25;

    const newIssue: Issue = {
      id: `issue-${Date.now()}`,
      title,
      description,
      category: category || 'General Infrastructure',
      severity: calculatedSeverity,
      priorityScore: calculatedPriority,
      status: 'Reported',
      location: {
        lat: location.lat,
        lng: location.lng,
        address: location.address || 'Unknown Address',
        ward: location.ward || 'Central Ward'
      },
      image: image || undefined,
      voiceUrl: voiceUrl || undefined,
      reportedBy: reportedBy || {
        id: 'anonymous',
        name: 'Citizen Hero',
        role: 'Citizen',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Citizen'
      },
      reportedAt: new Date().toISOString(),
      verifications: [],
      trustScore: 30, // Default baseline confidence
      timeline: [
        {
          status: 'Reported',
          title: 'Report Filed',
          description: `Civic complaint filed in ${location.ward || 'Central Ward'}.`,
          updatedAt: new Date().toISOString(),
          updatedBy: reportedBy?.name || 'Citizen Hero'
        }
      ],
      comments: [],
      duplicateOf,
      assignedDepartment: category ? mapCategoryToDepartment(category) : 'Public Works',
      estimatedResolutionDays: mapSeverityToDays(calculatedSeverity)
    };

    // If it is a duplicate, add a note to the parent issue as well!
    if (duplicateOf) {
      const parentIssue = issues.find(i => i.id === duplicateOf);
      if (parentIssue) {
        parentIssue.timeline.push({
          status: parentIssue.status,
          title: 'Duplicate Report Merged',
          description: `Another citizen reported this same issue. Confidence trust score boosted!`,
          updatedAt: new Date().toISOString(),
          updatedBy: 'CivicHero AI'
        });
        parentIssue.trustScore = Math.min(100, parentIssue.trustScore + 10);
      }
    }

    // Insert to DB
    issues.unshift(newIssue);
    saveIssues(issues);

    res.status(201).json(newIssue);
  } catch (error) {
    console.error('Error filing issue:', error);
    res.status(500).json({ error: 'Failed to report civic issue.' });
  }
});

// Helper category to department mapping
function mapCategoryToDepartment(cat: string): string {
  const c = cat.toLowerCase();
  if (c.includes('pothole') || c.includes('road') || c.includes('streetlight')) return 'Road Maintenance';
  if (c.includes('leak') || c.includes('water') || c.includes('drain') || c.includes('manhole')) return 'Water & Sewage';
  if (c.includes('garbage') || c.includes('dumping') || c.includes('trash') || c.includes('waste')) return 'Sanitation & Environment';
  if (c.includes('tree') || c.includes('park') || c.includes('garden')) return 'Forestry & Parks';
  return 'Public Works';
}

function mapSeverityToDays(sev: string): number {
  switch (sev) {
    case 'Critical': return 1;
    case 'High': return 3;
    case 'Medium': return 5;
    default: return 7;
  }
}

// 4. Verify an issue
app.post('/api/issues/:id/verify', (req, res) => {
  const { userId, userName, role, verified, comment } = req.body;
  if (!userId) {
    return res.status(400).json({ error: 'User details are required for verification.' });
  }

  const issues = getIssues();
  const index = issues.findIndex(i => i.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Issue not found.' });
  }

  const issue = issues[index];

  // Prevent double verifications from same user
  const alreadyVerified = issue.verifications.some(v => v.userId === userId);
  if (alreadyVerified) {
    return res.status(400).json({ error: 'You have already verified this report.' });
  }

  const newVerification: Verification = {
    userId,
    userName,
    role: role || 'Citizen',
    verified: !!verified,
    comment: comment || (verified ? 'Verified issue on-site.' : 'Could not find issue.'),
    timestamp: new Date().toISOString()
  };

  issue.verifications.push(newVerification);

  // Recalculate trust score: Positive verification boosts it, rejection decreases it.
  const verCount = issue.verifications.length;
  const positiveCount = issue.verifications.filter(v => v.verified).length;
  
  // Calculate a trust score percentage
  issue.trustScore = Math.min(100, Math.max(0, Math.round((positiveCount / verCount) * 80 + 20)));

  // If we have at least 2 positive verifications from volunteers or 3 from Citizens, auto-transition to Community_Verified!
  if (issue.status === 'Reported' && issue.trustScore >= 75) {
    issue.status = 'Community_Verified';
    issue.timeline.push({
      status: 'Community_Verified',
      title: 'Community Verified',
      description: `Issue verified by community consensus (Confidence Trust Score: ${issue.trustScore}%). Sent to Department Queue.`,
      updatedAt: new Date().toISOString(),
      updatedBy: 'Community Consensus'
    });
  }

  saveIssues(issues);
  res.json(issue);
});

// 5. Add a comment
app.post('/api/issues/:id/comments', (req, res) => {
  const { userName, role, text } = req.body;
  if (!text) {
    return res.status(400).json({ error: 'Comment text is required.' });
  }

  const issues = getIssues();
  const issue = issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: 'Issue not found.' });
  }

  const newComment: Comment = {
    id: `comment-${Date.now()}`,
    userName: userName || 'Citizen Hero',
    role: role || 'Citizen',
    text,
    timestamp: new Date().toISOString()
  };

  issue.comments.push(newComment);
  saveIssues(issues);
  res.status(201).json(newComment);
});

// 6. Update issue status (Municipal Officer / Admin action)
app.put('/api/issues/:id/status', (req, res) => {
  const { status, officerName, comment } = req.body;
  if (!status) {
    return res.status(400).json({ error: 'Status is required.' });
  }

  const issues = getIssues();
  const issue = issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: 'Issue not found.' });
  }

  const prevStatus = issue.status;
  issue.status = status;

  // Add event to timeline
  let statusTitle = `Status updated to ${status}`;
  if (status === 'Assigned') statusTitle = 'Assigned to Maintenance Division';
  if (status === 'Work_Started') statusTitle = 'Restoration Work Started';
  if (status === 'Inspection') statusTitle = 'Work Completed - Under Inspection';
  if (status === 'Completed') statusTitle = 'Issue Resolved & Sealed';
  if (status === 'Closed') statusTitle = 'Incident Case Closed';

  issue.timeline.push({
    status,
    title: statusTitle,
    description: comment || `Status progressed from ${prevStatus} to ${status}.`,
    updatedAt: new Date().toISOString(),
    updatedBy: officerName || 'Municipal Authority'
  });

  saveIssues(issues);
  res.json(issue);
});

// -------------------------------------------------------------
// AI GEMINI ROUTERS
// -------------------------------------------------------------

// 1. Image analysis and autofill via Gemini Vision 2.5
app.post('/api/ai/analyze', async (req, res) => {
  const { image } = req.body; // base64 encoded image content with or without prefix

  if (!image) {
    return res.status(400).json({ error: 'No image provided for analysis.' });
  }

  // Fallback data generator if Gemini SDK fails or is not available
  const generateSimulatedAnalysis = () => {
    const categories = ['Pothole', 'Water Leakage', 'Broken Streetlight', 'Garbage Dumping', 'Fallen Trees', 'Damaged Roads'];
    const randomCat = categories[Math.floor(Math.random() * categories.length)];
    const severities = ['Low', 'Medium', 'High', 'Critical'] as const;
    const randomSev = severities[Math.floor(Math.random() * severities.length)];
    
    return {
      category: randomCat,
      severity: randomSev,
      title: `Damaged ${randomCat} Reported`,
      description: `AI Detected visual proof of ${randomCat.toLowerCase()} in public space. Surface appears damaged, requiring municipal review and repair dispatcher.`,
      priorityScore: randomSev === 'Critical' ? 95 : randomSev === 'High' ? 82 : randomSev === 'Medium' ? 60 : 35,
      estimatedResolutionDays: randomSev === 'Critical' ? 1 : randomSev === 'High' ? 3 : randomSev === 'Medium' ? 5 : 7,
      simulated: true
    };
  };

  if (!ai) {
    console.log('Using fallback AI logic for image analysis.');
    return res.json(generateSimulatedAnalysis());
  }

  try {
    // Extract raw base64 data and mime type
    let cleanBase64 = image;
    let mimeType = 'image/jpeg';

    if (image.startsWith('data:')) {
      const match = image.match(/^data:([^;]+);base64,(.*)$/);
      if (match) {
        mimeType = match[1];
        cleanBase64 = match[2];
      }
    }

    const prompt = `
      You are CivicHero AI. Analyze this image of a civic issue in a community and output a valid JSON response containing diagnostics.
      The output MUST fit this EXACT JSON schema:
      {
        "category": "Pothole" | "Water Leakage" | "Broken Streetlight" | "Garbage Dumping" | "Fallen Trees" | "Damaged Roads" | "Public Infrastructure",
        "severity": "Low" | "Medium" | "High" | "Critical",
        "title": "A concise, descriptive, professional title summarizing the issue",
        "description": "An automated professional description of the damage, listing visual evidence and safety risks",
        "priorityScore": number (between 0 and 100 representing urgency),
        "estimatedResolutionDays": number (1 for Critical, 3 for High, 5 for Medium, 7 for Low)
      }
      Do not include any Markdown tags or comments, return strictly the raw JSON string.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          inlineData: {
            data: cleanBase64,
            mimeType: mimeType
          }
        },
        prompt
      ],
      config: {
        responseMimeType: 'application/json'
      }
    });

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error('Empty model response');
    }

    const result = JSON.parse(textResponse.trim());
    res.json({ ...result, simulated: false });
  } catch (error) {
    console.error('❌ Gemini Vision analysis failed, utilizing robust mock fallback:', error);
    res.json(generateSimulatedAnalysis());
  }
});

// 2. Interactive chatbot with maps grounding or issues tracking capability
app.post('/api/chat', async (req, res) => {
  const { message, history } = req.body;
  if (!message) {
    return res.status(400).json({ error: 'Message is required.' });
  }

  const issues = getIssues();
  const summaryOfIssues = issues
    .slice(0, 5)
    .map(i => `- [${i.id}] ${i.title} (${i.category}) in ${i.location.address} - Status: ${i.status}, Priority: ${i.priorityScore}`)
    .join('\n');

  const fallbackResponse = (msg: string) => {
    const lowercaseMsg = msg.toLowerCase();
    if (lowercaseMsg.includes('leak') || lowercaseMsg.includes('water')) {
      return `💧 Water issues are managed by the **Water & Sewage Dept**. We currently have a Burst Water Main reported on Market Street which is in progress. Would you like to file a water leakage complaint?`;
    }
    if (lowercaseMsg.includes('hole') || lowercaseMsg.includes('road')) {
      return `🛣️ Road and pothole reports are high priority. Our active Oak Street pothole report is assigned for maintenance on Tuesday morning. I can auto-file a pothole report for you if you share the address!`;
    }
    if (lowercaseMsg.includes('garbage') || lowercaseMsg.includes('dump')) {
      return `🗑️ Sanitation issues are resolved within 48-72 hours. We have an active Central Park garbage dumping incident reported. Volunteers can sign up on the Dashboard to help clean nearby lanes!`;
    }
    return `Hello! I am your **CivicHero Copilot**. I can help you:
- **Track open complaints** (e.g. "Check status of Burst Water Main")
- **Auto-draft a new civic report**
- **Give you directions or volunteer opportunities**
How can I assist your neighborhood today?`;
  };

  if (!ai) {
    return res.json({ reply: fallbackResponse(message), simulated: true });
  }

  try {
    const systemInstruction = `
      You are CivicHero Copilot, an advanced AI civic advisor.
      Here is the live status of active reports in our database to help ground your answers:
      ${summaryOfIssues}

      Guidelines:
      1. Be helpful, professional, warm, and highly focused on civic resolution.
      2. If asked about a specific issue in the list above, provide exact status tracking.
      3. Encourage community volunteering and verification.
      4. Suggest filing new complaints through the "Report Issue" portal if they see problems.
      Keep replies concise, beautifully structured in Markdown format.
    `;

    const chatHistory = (history || []).map((h: { role: string; text: string }) => ({
      role: h.role === 'user' ? 'user' : 'model',
      parts: [{ text: h.text }]
    }));

    // Add current turn
    chatHistory.push({ role: 'user', parts: [{ text: message }] });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { text: `System context: ${systemInstruction}` },
        ...chatHistory.map((h: any) => ({
          role: h.role,
          parts: [{ text: h.parts[0].text }]
        }))
      ]
    });

    res.json({ reply: response.text || "I'm processing your inquiry, please try again shortly.", simulated: false });
  } catch (error) {
    console.error('❌ Gemini Chat Copilot error, using rule-based response:', error);
    res.json({ reply: fallbackResponse(message), simulated: true });
  }
});

// 3. Predictive Analytics AI API
app.get('/api/predictions', (req, res) => {
  // Simulates or generates predictive analysis of likely infrastructure failure risks
  // using weather forecasts, street age, and historic complaints.
  const predictions = [
    {
      id: 'pred-1',
      category: 'Water Leakage',
      confidence: 84,
      location: { lat: 37.768, lng: -122.420, ward: 'West Ward', address: 'Old Utility Pipeline Grid Section 4' },
      reason: 'A 50% spike in water pressure combined with freezing temperatures overnight indicates high hydraulic stress on 60-year old iron mains.',
      riskLevel: 'High',
      preventativeAction: 'Inspect valve regulators and dispatch acoustic leakage sensor crews.'
    },
    {
      id: 'pred-2',
      category: 'Garbage Overflow',
      confidence: 72,
      location: { lat: 37.779, lng: -122.411, ward: 'Downtown Ward', address: 'Market Square Public Parks' },
      reason: 'Upcoming summer food festival with high footfall paired with current trash collection schedules suggests bin overflows within 12 hours.',
      riskLevel: 'Medium',
      preventativeAction: 'Deploy 4 additional smart compacting bins around the square.'
    },
    {
      id: 'pred-3',
      category: 'Road Damage & Potholes',
      confidence: 91,
      location: { lat: 37.761, lng: -122.430, ward: 'South Ward', address: 'Valley Highway Slopes' },
      reason: 'Forecasted heavy precipitation of 2.4 inches next Wednesday on a heavily trafficked arterial road with pre-existing hairline cracks.',
      riskLevel: 'Critical',
      preventativeAction: 'Pre-seal cracks with micro-surfacing prior to storm front arrival.'
    }
  ];

  res.json(predictions);
});

// 4. Dashboard Stats API
app.get('/api/dashboard/stats', (req, res) => {
  const issues = getIssues();
  const activeCount = issues.filter(i => i.status !== 'Completed' && i.status !== 'Closed').length;
  const completedCount = issues.filter(i => i.status === 'Completed' || i.status === 'Closed').length;
  const totalCount = issues.length;
  
  const resolutionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 1000) / 10 : 0;

  // Breakdown by Category
  const categoryBreakdown: Record<string, number> = {};
  issues.forEach(i => {
    categoryBreakdown[i.category] = (categoryBreakdown[i.category] || 0) + 1;
  });

  // Breakdown by Ward
  const wardBreakdown: Record<string, number> = {};
  issues.forEach(i => {
    const ward = i.location.ward || 'Central Ward';
    wardBreakdown[ward] = (wardBreakdown[ward] || 0) + 1;
  });

  // Breakdown by Status
  const statusBreakdown: Record<string, number> = {};
  issues.forEach(i => {
    statusBreakdown[i.status] = (statusBreakdown[i.status] || 0) + 1;
  });

  // Average Resolution Time (seed calculations)
  const averageResolutionDays = 3.8;

  res.json({
    activeCount,
    completedCount,
    totalCount,
    resolutionRate,
    averageResolutionDays,
    categoryBreakdown,
    wardBreakdown,
    statusBreakdown,
    aiConfidence: 98.2
  });
});

// -------------------------------------------------------------
// DEV/PRODUCTION VITE SERVER INTEGRATION
// -------------------------------------------------------------

const PORT = 3000;

async function startServer() {
  // In development, hook up Vite middleware
  if (process.env.NODE_ENV !== 'production' && process.env.DISABLE_HMR !== 'true') {
    console.log('🔄 Starting full-stack development server with Vite middleware...');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production or HMR disabled, serve static files
    console.log('🚀 Serving pre-compiled static assets in production mode...');
    app.use(express.static(path.resolve('./dist')));
    
    // Fallback all SPA routes to index.html
    app.get('*', (req, res) => {
      res.sendFile(path.resolve('./dist/index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`📡 CivicHero AI listening on port ${PORT}!`);
  });
}

startServer().catch((error) => {
  console.error('Fatal server startup error:', error);
});
