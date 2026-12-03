/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, 
  Trash2, 
  Download, 
  Upload, 
  Edit, 
  ChevronRight, 
  FileText, 
  Sun, 
  Moon, 
  Sparkles, 
  PenTool, 
  CheckCircle2, 
  AlertCircle, 
  Linkedin, 
  Phone, 
  Mail, 
  ArrowRight,
  RefreshCw,
  FolderOpen,
  User,
  Sliders,
  Maximize2,
  Cloud,
  Check,
  LogOut
} from 'lucide-react';
import { 
  saveProject, 
  getAllProjects, 
  deleteProject, 
  CertificateProject, 
  SignatureSlot 
} from './db';
import { 
  initAuth, 
  googleSignIn, 
  logout, 
  getOrCreateDriveFolder, 
  uploadCertificateToFolder 
} from './driveService';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';

// Beautiful default sample names
const SAMPLE_NAMES = [
  "Alex Morgan",
  "Aarav Sharma",
  "Elena Rostova",
  "Zayn Malik",
  "Sophia Loren"
];

// Available fonts matching the Google Fonts added in index.html
const FONTS = [
  { name: 'Playfair Display', type: 'Serif', value: "'Playfair Display', serif" },
  { name: 'Cormorant Garamond', type: 'Serif', value: "'Cormorant Garamond', serif" },
  { name: 'EB Garamond', type: 'Serif', value: "'EB Garamond', serif" },
  { name: 'Cinzel', type: 'Display', value: "'Cinzel', serif" },
  { name: 'Marcellus', type: 'Display', value: "'Marcellus', serif" },
  { name: 'Great Vibes', type: 'Script', value: "'Great Vibes', cursive" },
  { name: 'Dancing Script', type: 'Script', value: "'Dancing Script', cursive" },
  { name: 'Alex Brush', type: 'Script', value: "'Alex Brush', cursive" },
  { name: 'Plus Jakarta Sans', type: 'Sans', value: "'Plus Jakarta Sans', sans-serif" }
];

export default function App() {
  // Navigation
  const [activeTab, setActiveTab] = useState<'overview' | 'generator' | 'workspace' | 'account' | 'contact'>('overview');
  
  // Dark mode
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('theme') as 'light' | 'dark') || 'light';
  });

  // Google Drive Authentication & Integration State
  const [driveUser, setDriveUser] = useState<any | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [isDriveLoading, setIsDriveLoading] = useState(false);

  // Upload to Drive modal states
  const [isDriveUploadModalOpen, setIsDriveUploadModalOpen] = useState(false);
  const [driveUploadFolderName, setDriveUploadFolderName] = useState('');
  const [isUploadingToDrive, setIsUploadingToDrive] = useState(false);
  const [driveUploadProgress, setDriveUploadProgress] = useState(0);
  const [driveUploadStatus, setDriveUploadStatus] = useState('');

  // Subscribe to firebase auth state for OAuth tokens
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setDriveUser(user);
        setDriveToken(token);
      },
      () => {
        setDriveUser(null);
        setDriveToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Generator State
  const [templateImage, setTemplateImage] = useState<string | null>(null);
  const [templateMimeType, setTemplateMimeType] = useState<string>('image/png');
  const [templateDimensions, setTemplateDimensions] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState<string>('');
  
  // Form Settings
  const [projectName, setProjectName] = useState('My Certificate Batch');
  const [singleName, setSingleName] = useState("Participant's Name");
  const [bulkNamesText, setBulkNamesText] = useState(SAMPLE_NAMES.join('\n'));
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  
  // Typography Configuration
  const [fontFamily, setFontFamily] = useState("'Playfair Display', serif");
  const [fontSize, setFontSize] = useState(4.8); // Percentage of template height
  const [color, setColor] = useState('#111827');
  const [fontWeight, setFontWeight] = useState<'normal' | 'bold'>('bold');
  const [isItalic, setIsItalic] = useState(false);
  const [textX, setTextX] = useState(50); // percentage 0-100
  const [textY, setTextY] = useState(52); // percentage 0-100

  // Drag and Drop active status
  const [isDraggingText, setIsDraggingText] = useState(false);
  const [draggingSigId, setDraggingSigId] = useState<string | null>(null);

  // Interactive Home Hero Demo States
  const [demoName, setDemoName] = useState('Alex Morgan');
  const [demoTheme, setDemoTheme] = useState<'gold' | 'minimal' | 'royal'>('gold');
  const [demoSeal, setDemoSeal] = useState(true);
  
  // Drawing Canvas Options
  const [drawInkColor, setDrawInkColor] = useState('#1A1A1A');
  const [drawBgColor, setDrawBgColor] = useState('transparent');
  
  // Signatures
  const [signatures, setSignatures] = useState<SignatureSlot[]>([]);
  const [isDrawingModalOpen, setIsDrawingModalOpen] = useState(false);
  const [activeSignatureSlotId, setActiveSignatureSlotId] = useState<string | null>(null);
  const [removalThreshold, setRemovalThreshold] = useState<number>(210);

  // Workspace
  const [savedProjects, setSavedProjects] = useState<CertificateProject[]>([]);
  const [selectedWorkspaceProject, setSelectedWorkspaceProject] = useState<CertificateProject | null>(null);
  const [previewingNameIndex, setPreviewingNameIndex] = useState(0);

  // Non-blocking Deletion confirmation overlay state
  const [projectToDelete, setProjectToDelete] = useState<CertificateProject | null>(null);
  
  // Custom non-blocking toast alerts state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    // Automatically dismiss toast after 4 seconds
    setTimeout(() => setToast(null), 4000);
  };

  // References
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);

  // Apply theme class
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.style.backgroundColor = '#111215';
    } else {
      root.classList.remove('dark');
      root.style.backgroundColor = '#FBF9F6';
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Load projects from database
  useEffect(() => {
    loadWorkspaceProjects();
  }, []);

  const loadWorkspaceProjects = async () => {
    try {
      const projects = await getAllProjects();
      setSavedProjects(projects);
    } catch (err) {
      console.error('Failed to load projects from DB:', err);
    }
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  // Process signature image upload and remove background
  const handleSignatureUpload = (slotId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      removeImageBackground(src, (transparentBase64) => {
        setSignatures(prev => prev.map(slot => {
          if (slot.id === slotId) {
            return { ...slot, image: transparentBase64 };
          }
          return slot;
        }));
      });
    };
    reader.readAsDataURL(file);
  };

  // Chroma key/brightness based high-performance background removal
  const removeImageBackground = (base64Src: string, callback: (res: string) => void) => {
    const img = new Image();
    img.src = base64Src;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;

      // Scan and remove white background pixels smoothly
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        
        // Compute average luminance/brightness
        const brightness = (r + g + b) / 3;
        
        // If the pixel is very bright (light grey to white)
        if (brightness >= removalThreshold) {
          // Linear transparency mapping for feathering edge transparency
          const alphaFactor = Math.max(0, Math.min(255, (255 - brightness) / (255 - removalThreshold) * 255));
          data[i + 3] = alphaFactor; // Set smooth alpha
        }
      }

      ctx.putImageData(imgData, 0, 0);
      callback(canvas.toDataURL('image/png'));
    };
  };

  // Open Canvas Drawing Modal
  const openDrawModal = (slotId: string) => {
    setActiveSignatureSlotId(slotId);
    setIsDrawingModalOpen(true);
    setDrawInkColor('#1A1A1A');
    setDrawBgColor('transparent');
    setTimeout(() => {
      const canvas = drawCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.strokeStyle = '#1A1A1A';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          // Clear canvas
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }
    }, 100);
  };

  const handleDrawStart = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    isDrawingRef.current = true;
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.strokeStyle = drawInkColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handleDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.strokeStyle = drawInkColor;

    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleDrawEnd = () => {
    isDrawingRef.current = false;
  };

  const saveDrawnSignature = () => {
    const canvas = drawCanvasRef.current;
    if (!canvas || !activeSignatureSlotId) return;

    // Convert drawn content to transparent base64 signature
    const signatureBase64 = canvas.toDataURL('image/png');
    
    setSignatures(prev => prev.map(slot => {
      if (slot.id === activeSignatureSlotId) {
        return { ...slot, image: signatureBase64 };
      }
      return slot;
    }));

    setIsDrawingModalOpen(false);
    setActiveSignatureSlotId(null);
  };

  // Handle Certificate Image File Template Selection
  const handleTemplateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setTemplateMimeType(file.type);
    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result as string;
      setTemplateImage(src);
      
      // Get image original sizes
      const img = new Image();
      img.src = src;
      img.onload = () => {
        setTemplateDimensions({ width: img.width, height: img.height });
        // Call backend API to analyze placeholder
        analyzeTemplate(src, file.type);
      };
    };
    reader.readAsDataURL(file);
  };

  // Call the server Gemini API endpoint to detect the Name position
  const analyzeTemplate = async (base64Image: string, mimeType: string) => {
    setIsAnalyzing(true);
    setAnalysisStatus('Scanning layout with Gemini...');
    
    try {
      // Remove data url prefix (e.g., "data:image/png;base64,")
      const base64Clean = base64Image.split(',')[1];
      
      const response = await fetch('/api/detect-placeholder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Clean, mimeType }),
      });
      
      if (!response.ok) {
        throw new Error('Analysis request failed');
      }
      
      const result = await response.json();
      
      if (result && result.found) {
        setAnalysisStatus('Perfect! Placeholder identified.');
        setTextX(result.x);
        setTextY(result.y);
        setFontSize(result.fontSize || 4.8);
        setColor(result.color || '#111827');
        
        // Map detected font family style to our available font set
        if (result.fontStyle === 'script' || result.fontStyle === 'cursive') {
          setFontFamily("'Great Vibes', cursive");
        } else if (result.fontStyle === 'serif') {
          setFontFamily("'Playfair Display', serif");
        } else if (result.fontStyle === 'sans-serif') {
          setFontFamily("'Plus Jakarta Sans', sans-serif");
        }
        
        setFontWeight(result.fontWeight === 'bold' ? 'bold' : 'normal');
      } else {
        setAnalysisStatus('Using standard centered layouts...');
      }
    } catch (err) {
      console.error('Placeholder detection failed, using standard center fallback:', err);
      setAnalysisStatus('Template loaded. Adjust position using drag & drop.');
    } finally {
      setTimeout(() => setIsAnalyzing(false), 1500);
    }
  };

  // Add signature section/slot dynamically
  const addSignatureSlot = () => {
    const count = signatures.length + 1;
    const newSlot: SignatureSlot = {
      id: `sig-${Date.now()}`,
      label: `Signature ${count}`,
      x: 30 + (count * 15), // cascade position horizontally
      y: 80, // bottom third
      width: 140,
      image: null
    };
    setSignatures([...signatures, newSlot]);
  };

  // Remove signature slot
  const removeSignatureSlot = (id: string) => {
    setSignatures(signatures.filter(slot => slot.id !== id));
  };

  // Handle Drag & Drop Placement adjustments directly on the preview
  const handlePreviewMouseDown = (e: React.MouseEvent<HTMLDivElement>, type: 'text' | string) => {
    e.preventDefault();
    if (type === 'text') {
      setIsDraggingText(true);
    } else {
      setDraggingSigId(type);
    }
  };

  const handlePreviewMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingText && !draggingSigId) return;
    const container = previewContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    if (isDraggingText) {
      setTextX(parseFloat(x.toFixed(2)));
      setTextY(parseFloat(y.toFixed(2)));
    } else if (draggingSigId) {
      setSignatures(prev => prev.map(slot => {
        if (slot.id === draggingSigId) {
          return { ...slot, x: parseFloat(x.toFixed(2)), y: parseFloat(y.toFixed(2)) };
        }
        return slot;
      }));
    }
  };

  const handlePreviewMouseUpOrLeave = () => {
    setIsDraggingText(false);
    setDraggingSigId(null);
  };

  // Touch Support for Draggable Overlays (Drags correctly on mobile / touchpads)
  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>, type: 'text' | string) => {
    const container = previewContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const touch = e.touches[0];
    const x = Math.max(0, Math.min(100, ((touch.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((touch.clientY - rect.top) / rect.height) * 100));

    if (type === 'text') {
      setTextX(parseFloat(x.toFixed(2)));
      setTextY(parseFloat(y.toFixed(2)));
    } else {
      setSignatures(prev => prev.map(slot => {
        if (slot.id === type) {
          return { ...slot, x: parseFloat(x.toFixed(2)), y: parseFloat(y.toFixed(2)) };
        }
        return slot;
      }));
    }
  };

  // Canvas Drawing & Export Helpers
  const drawCertificateToCanvas = (name: string, projectOverride?: CertificateProject): Promise<string> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      const activeTemplate = projectOverride ? projectOverride.templateImage : templateImage;
      const activeFontFamily = projectOverride ? projectOverride.typography.fontFamily : fontFamily;
      const activeFontSize = projectOverride ? projectOverride.typography.fontSize : fontSize;
      const activeColor = projectOverride ? projectOverride.typography.color : color;
      const activeFontWeight = projectOverride ? projectOverride.typography.fontWeight : fontWeight;
      const activeIsItalic = projectOverride ? projectOverride.typography.isItalic : isItalic;
      const activeTextX = projectOverride ? projectOverride.typography.x : textX;
      const activeTextY = projectOverride ? projectOverride.typography.y : textY;
      const activeSignatures = projectOverride ? projectOverride.signatures : signatures;

      if (!ctx || !activeTemplate) return resolve('');

      const img = new Image();
      img.src = activeTemplate;
      
      img.onerror = () => {
        resolve('');
      };

      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        
        // Draw template backdrop
        ctx.drawImage(img, 0, 0);

        // Draw Name text
        const computedFontSize = (activeFontSize / 100) * canvas.height;
        ctx.font = `${activeFontWeight} ${activeIsItalic ? 'italic' : ''} ${computedFontSize}px ${activeFontFamily}`;
        ctx.fillStyle = activeColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        const computedX = (activeTextX / 100) * canvas.width;
        const computedY = (activeTextY / 100) * canvas.height;
        ctx.fillText(name, computedX, computedY);

        // Draw signatures
        if (!activeSignatures || activeSignatures.length === 0) {
          resolve(canvas.toDataURL('image/png'));
          return;
        }

        let loadedSigs = 0;
        activeSignatures.forEach(sig => {
          if (!sig.image) {
            loadedSigs++;
            if (loadedSigs === activeSignatures.length) {
              resolve(canvas.toDataURL('image/png'));
            }
            return;
          }

          const sigImg = new Image();
          sigImg.src = sig.image;
          
          sigImg.onerror = () => {
            loadedSigs++;
            if (loadedSigs === activeSignatures.length) {
              resolve(canvas.toDataURL('image/png'));
            }
          };

          sigImg.onload = () => {
            const sigWidth = (sig.width / 1440) * canvas.width; // Scale proportionally
            const sigHeight = sigWidth * (1 / 2); // 2:1 ratio for aspect
            
            const sigX = (sig.x / 100) * canvas.width;
            const sigY = (sig.y / 100) * canvas.height;

            // Draw transparency corrected signature
            ctx.drawImage(sigImg, sigX - sigWidth / 2, sigY - sigHeight / 2, sigWidth, sigHeight);

            loadedSigs++;
            if (loadedSigs === activeSignatures.length) {
              resolve(canvas.toDataURL('image/png'));
            }
          };
        });
      };
    });
  };

  // Generate batch and save project directly
  const handleGenerateAndSave = async () => {
    if (!templateImage) return;

    const namesList = mode === 'single' 
      ? [singleName] 
      : bulkNamesText.split('\n').map(n => n.trim()).filter(n => n.length > 0);

    if (namesList.length === 0) {
      showToast("Please mention at least one participant's name.", "error");
      return;
    }

    const project: CertificateProject = {
      id: `project-${Date.now()}`,
      name: projectName || `Batch of ${namesList.length} Certificates`,
      createdAt: Date.now(),
      templateImage,
      templateMimeType,
      names: namesList,
      typography: {
        fontFamily,
        fontSize,
        color,
        fontWeight,
        isItalic,
        x: textX,
        y: textY
      },
      signatures
    };

    try {
      await saveProject(project);
      await loadWorkspaceProjects();
      setSelectedWorkspaceProject(project);
      setPreviewingNameIndex(0);
      setActiveTab('workspace');
      showToast(`Success! Generated batch containing ${namesList.length} certificates.`, "success");
    } catch (err) {
      console.error('Failed to generate/save certificate batch:', err);
      showToast('Error creating batch. Please try again.', "error");
    }
  };

  // Load a project back to generator for full editing
  const loadProjectToGenerator = (proj: CertificateProject) => {
    setProjectName(proj.name);
    setTemplateImage(proj.templateImage);
    setTemplateMimeType(proj.templateMimeType || 'image/png');
    
    // Set typography
    setFontFamily(proj.typography.fontFamily);
    setFontSize(proj.typography.fontSize);
    setColor(proj.typography.color);
    setFontWeight(proj.typography.fontWeight);
    setIsItalic(proj.typography.isItalic);
    setTextX(proj.typography.x);
    setTextY(proj.typography.y);

    // Set signatures & names
    setSignatures(proj.signatures || []);
    if (proj.names.length === 1) {
      setMode('single');
      setSingleName(proj.names[0]);
    } else {
      setMode('bulk');
      setBulkNamesText(proj.names.join('\n'));
    }

    // Direct redirection to compose view
    setActiveTab('generator');
  };

  // Downloader utilities
  const downloadSinglePNG = async (name: string) => {
    const dataUrl = await drawCertificateToCanvas(name, selectedWorkspaceProject || undefined);
    if (!dataUrl) return;

    const link = document.createElement('a');
    link.download = `${name.replace(/\s+/g, '_')}_Certificate.png`;
    link.href = dataUrl;
    link.click();
  };

  const downloadSinglePDF = async (name: string) => {
    const dataUrl = await drawCertificateToCanvas(name, selectedWorkspaceProject || undefined);
    if (!dataUrl) return;

    // Create high precision PDF wrapping the certificate dimensions
    const img = new Image();
    img.src = dataUrl;
    img.onload = () => {
      const pdf = new jsPDF({
        orientation: img.width > img.height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [img.width, img.height]
      });

      pdf.addImage(dataUrl, 'PNG', 0, 0, img.width, img.height);
      pdf.save(`${name.replace(/\s+/g, '_')}_Certificate.pdf`);
    };
  };

  // Google Drive Authentication and Batch Upload Handlers
  const handleDriveLogin = async () => {
    try {
      // Trigger googleSignIn IMMEDIATELY inside the click event callback stack 
      // to guarantee browsers (like Chrome, Safari, etc.) never block the popup.
      const res = await googleSignIn();
      if (res) {
        setDriveUser(res.user);
        setDriveToken(res.accessToken);
        showToast("Connected to Google Drive successfully!", "success");
      }
    } catch (err: any) {
      console.error("Sign-in failed:", err);
      if (err.code === 'auth/popup-blocked') {
        showToast("Sign-in popup blocked! Please allow popups for this site in your browser's address bar.", "error");
      } else {
        showToast("Connection to Google Drive failed.", "error");
      }
    }
  };

  const handleDriveLogout = async () => {
    try {
      await logout();
      setDriveUser(null);
      setDriveToken(null);
      showToast("Disconnected from Google Drive.", "info");
    } catch (err) {
      console.error(err);
    }
  };

  const handleDriveUpload = async () => {
    if (!selectedWorkspaceProject || !driveToken) {
      showToast("Google Drive is not authenticated.", "error");
      return;
    }
    if (!driveUploadFolderName.trim()) {
      showToast("Please enter a valid folder name.", "error");
      return;
    }

    setIsUploadingToDrive(true);
    setDriveUploadProgress(0);
    setDriveUploadStatus("Initializing upload...");

    try {
      // 1. Create or retrieve folder in Drive
      const folderId = await getOrCreateDriveFolder(driveUploadFolderName.trim(), driveToken);
      
      const total = selectedWorkspaceProject.names.length;
      for (let i = 0; i < total; i++) {
        const name = selectedWorkspaceProject.names[i];
        setDriveUploadStatus(`Rendering certificate for ${name}...`);
        
        // 2. Draw certificate
        const dataUrl = await drawCertificateToCanvas(name, selectedWorkspaceProject);
        
        if (dataUrl) {
          setDriveUploadStatus(`Uploading ${name} to Google Drive...`);
          const filename = `${name.replace(/\s+/g, '_')}_Certificate.png`;
          
          // 3. Upload to Google Drive
          await uploadCertificateToFolder(filename, dataUrl, folderId, driveToken);
        }
        
        setDriveUploadProgress(Math.round(((i + 1) / total) * 100));
      }

      showToast(`Uploaded ${total} certificates to folder "${driveUploadFolderName}"!`, "success");
      setIsDriveUploadModalOpen(false);
    } catch (err: any) {
      console.error('Google Drive batch upload error:', err);
      
      const errStr = String(err.message || "").toLowerCase();
      if (errStr.includes("401") || errStr.includes("unauthenticated") || errStr.includes("invalid credentials")) {
        // Token has expired. Automatically log out to clean up states
        setDriveUser(null);
        setDriveToken(null);
        setIsDriveUploadModalOpen(false);
        showToast("Your Google Drive session has expired (Google sessions last 1 hour). Please connect again to refresh your session!", "error");
      } else {
        showToast(`Upload failed: ${err.message || 'Please try again.'}`, "error");
      }
    } finally {
      setIsUploadingToDrive(false);
    }
  };

  // ZIP Bulk Download Trigger
  const [isZipping, setIsZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState(0);

  const downloadBatchZIP = async (proj: CertificateProject) => {
    setIsZipping(true);
    setZipProgress(0);
    const zip = new JSZip();

    try {
      const total = proj.names.length;
      for (let i = 0; i < total; i++) {
        const name = proj.names[i];
        const dataUrl = await drawCertificateToCanvas(name, proj);
        if (dataUrl) {
          // Strip header to get base64 bytes
          const base64Clean = dataUrl.split(',')[1];
          zip.file(`${name.replace(/\s+/g, '_')}_Certificate.png`, base64Clean, { base64: true });
        }
        setZipProgress(Math.round(((i + 1) / total) * 100));
      }

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `${proj.name.replace(/\s+/g, '_')}_Batch.zip`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('ZIP compilation failed:', err);
    } finally {
      setIsZipping(false);
    }
  };

  // Preview generated certificate inside workspace detail
  const [activeWorkspacePreviewUrl, setActiveWorkspacePreviewUrl] = useState<string>('');
  
  useEffect(() => {
    if (selectedWorkspaceProject && selectedWorkspaceProject.names[previewingNameIndex]) {
      drawCertificateToCanvas(selectedWorkspaceProject.names[previewingNameIndex], selectedWorkspaceProject)
        .then(url => setActiveWorkspacePreviewUrl(url));
    }
  }, [selectedWorkspaceProject, previewingNameIndex]);

  return (
    <div className={`min-h-screen font-sans ${theme === 'dark' ? 'dark bg-[#111215] text-[#FBF9F6]' : 'bg-[#FBF9F6] text-[#1A1A1A]'} transition-colors duration-300`}>
      
      {/* 3-Zone Elegant Top Navigation Bar */}
      <header className={`sticky top-0 z-40 border-b ${theme === 'dark' ? 'bg-[#111215]/90 border-zinc-800' : 'bg-[#FBF9F6]/90 border-[#1A1A1A]/10'} backdrop-blur-md transition-colors duration-300`}>
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          
          {/* Zone 1: Brand & Logo */}
          <button 
            onClick={() => setActiveTab('overview')} 
            className="flex items-center gap-2.5 focus:outline-none group text-left"
          >
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-amber-500/10 dark:bg-amber-400/10 border border-amber-500/20 group-hover:scale-105 transition-transform duration-300 shadow-sm shadow-amber-500/5">
              <svg className="w-5.5 h-5.5 text-amber-600 dark:text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                <circle cx="12" cy="12" r="3" strokeWidth="1" stroke="currentColor" fill="currentColor" fillOpacity="0.1" />
              </svg>
              <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-sans font-bold tracking-tight text-base leading-none text-zinc-900 dark:text-zinc-50">
                Certi<span className="font-serif italic font-light text-amber-600 dark:text-amber-400">Crafter</span>
              </span>
              <span className="text-[9px] tracking-widest uppercase opacity-40 font-mono mt-0.5">Automated Credentials</span>
            </div>
          </button>

          {/* Zone 2: Navigation Links (5 single-line links) */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium tracking-wide">
            <button 
              onClick={() => setActiveTab('overview')} 
              className={`hover:opacity-100 transition-opacity whitespace-nowrap ${activeTab === 'overview' ? 'opacity-100 font-semibold' : 'opacity-60'}`}
            >
              Overview
            </button>
            <button 
              onClick={() => setActiveTab('generator')} 
              className={`hover:opacity-100 transition-opacity whitespace-nowrap ${activeTab === 'generator' ? 'opacity-100 font-semibold' : 'opacity-60'}`}
            >
              Generator
            </button>
            <button 
              onClick={() => {
                setActiveTab('workspace');
                setSelectedWorkspaceProject(null);
              }} 
              className={`hover:opacity-100 transition-opacity whitespace-nowrap ${activeTab === 'workspace' ? 'opacity-100 font-semibold' : 'opacity-60'}`}
            >
              Workspace
            </button>
            <button 
              onClick={() => setActiveTab('account')} 
              className={`hover:opacity-100 transition-opacity whitespace-nowrap ${activeTab === 'account' ? 'opacity-100 font-semibold' : 'opacity-60'}`}
            >
              Account
            </button>
            <button 
              onClick={() => setActiveTab('contact')} 
              className={`hover:opacity-100 transition-opacity whitespace-nowrap ${activeTab === 'contact' ? 'opacity-100 font-semibold' : 'opacity-60'}`}
            >
              Contact
            </button>
          </nav>

          {/* Zone 3: Primary Actions (Theme & Call to Action) */}
          <div className="flex items-center gap-4">
            <button 
              onClick={toggleTheme} 
              className={`p-2.5 rounded-full border transition-all ${theme === 'dark' ? 'border-zinc-800 hover:bg-zinc-800' : 'border-zinc-200 hover:bg-zinc-100'}`}
              aria-label="Toggle visual theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            
            <button 
              onClick={() => {
                setActiveTab('generator');
                setSelectedWorkspaceProject(null);
              }}
              className={`px-5 py-2.5 rounded-full text-xs font-semibold tracking-wider uppercase transition-all ${theme === 'dark' ? 'bg-[#FBF9F6] text-[#111215] hover:opacity-90' : 'bg-[#1A1A1A] text-white hover:bg-opacity-90'}`}
            >
              Start Generating
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 py-12">
        
        {/* ==================== OVERVIEW SECTION ==================== */}
        {activeTab === 'overview' && (
          <div className="space-y-28">
            
            {/* Elegant Hero Grid with subtle CSS animations */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center pt-6">
              <div className="lg:col-span-7 space-y-8 max-w-2xl animate-fade-up">
                
                {/* Micro-badge */}
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-amber-500/10 bg-amber-500/5 text-amber-600 dark:text-amber-400 text-[10px] font-semibold tracking-wider uppercase">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>CertiCrafter Credentials Engine · V1.2</span>
                </div>

                <h1 className="text-5xl md:text-6xl lg:text-7xl font-serif leading-[1.08] text-wrap-balance tracking-tight">
                  Design, align, and orchestrate <br />
                  <span className="italic font-normal text-amber-600 dark:text-amber-400 animate-pulse-subtle">flawless certificates.</span>
                </h1>

                <p className="text-base md:text-lg text-zinc-700 dark:text-zinc-300 leading-relaxed font-normal">
                  Upload any layout containing <span className="font-serif italic text-zinc-800 dark:text-zinc-200">Participant's Name</span>. Provide one name or a thousand, and watch each copy render at high-fidelity with pixel-perfect serif fonts and transparent signature zones.
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  <button 
                    onClick={() => setActiveTab('generator')}
                    className="group px-7 py-4 bg-amber-600 hover:bg-amber-700 text-white rounded-full text-xs font-semibold tracking-wider uppercase inline-flex items-center gap-2.5 transition-all shadow-lg hover:shadow-amber-500/10 transform-gpu hover:-translate-y-0.5"
                  >
                    Start generating
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </button>
                  
                  <button 
                    onClick={() => setActiveTab('workspace')}
                    className={`px-7 py-4 rounded-full text-xs font-semibold tracking-wider uppercase border transition-all transform-gpu hover:-translate-y-0.5 ${theme === 'dark' ? 'border-zinc-800 hover:bg-zinc-800 text-[#FBF9F6]' : 'border-zinc-200 hover:bg-zinc-100 text-[#1A1A1A]'}`}
                  >
                    Open Workspace
                  </button>
                </div>

                {/* Micro social proof trust badges */}
                <div className="pt-4 flex flex-wrap items-center gap-x-8 gap-y-4 text-xs font-medium opacity-50">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-amber-600" />
                    <span>Gemini Layout Analysis</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-amber-600" />
                    <span>Google Drive Direct Sync</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-amber-600" />
                    <span>IndexedDB Local Caching</span>
                  </div>
                </div>
              </div>

              {/* Styled Interactive Live Demo Certificate Customizer Component */}
              <div className="lg:col-span-5 relative group animate-fade-up-1 space-y-6">
                <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-amber-500/20 to-amber-300/5 blur-2xl opacity-60 group-hover:opacity-80 transition-opacity" />
                
                {/* 1. Live Certificate Rendering Board */}
                <div className={`relative border rounded-2xl p-5 ${
                  theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'
                } shadow-2xl transition-all duration-500 hover:[transform:rotateY(-4deg)_rotateX(3deg)] perspective-1000 transform-gpu`}>
                  
                  <div className={`aspect-[4/3] w-full rounded-xl border-4 p-6 text-center flex flex-col justify-between items-center transition-all duration-300 relative overflow-hidden ${
                    demoTheme === 'gold' 
                      ? 'bg-zinc-950 border-amber-500/30 text-amber-500' 
                      : demoTheme === 'minimal' 
                      ? 'bg-zinc-50 border-zinc-900 text-zinc-900' 
                      : 'bg-[#FCFAF2] border-blue-900/30 text-blue-900'
                  }`}>
                    
                    {/* Watermark grid overlay */}
                    <div className="absolute inset-0 bg-[radial-gradient(currentColor_1px,transparent_1px)] [background-size:12px_16px] opacity-[0.03]" />

                    {/* Classic Certificate Header elements */}
                    <div className="space-y-1 relative z-10 w-full flex flex-col items-center">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-1 bg-amber-500/10 text-amber-500`}>
                        <Sparkles className="w-4 h-4 animate-float" />
                      </div>
                      <span className="text-[7px] uppercase tracking-[0.2em] opacity-60 font-mono block">CERTIFICATE OF ACHIEVEMENT</span>
                    </div>

                    {/* Recipient name dynamic typography box */}
                    <div className="space-y-1 w-full relative z-10 my-auto">
                      <span className={`text-[10px] italic font-serif opacity-60 block ${
                        demoTheme === 'minimal' ? 'font-sans uppercase tracking-wider' : ''
                      }`}>
                        This is proudly presented to
                      </span>
                      <input 
                        type="text" 
                        value={demoName} 
                        onChange={(e) => setDemoName(e.target.value)}
                        placeholder="Your Name Here..."
                        maxLength={26}
                        className={`w-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-center font-bold tracking-tight transition-all duration-300 ${
                          demoTheme === 'gold' 
                            ? 'font-serif text-3xl text-amber-400 placeholder-amber-500/30' 
                            : demoTheme === 'minimal' 
                            ? 'font-sans text-2xl uppercase tracking-wider text-zinc-950 placeholder-zinc-400' 
                            : 'font-serif italic text-3xl text-zinc-900 font-normal placeholder-zinc-350'
                        }`}
                        title="Click to type name directly on certificate"
                      />
                      <div className={`h-[1px] w-1/3 mx-auto mt-2 ${
                        demoTheme === 'gold' ? 'bg-amber-500/30' : demoTheme === 'minimal' ? 'bg-zinc-900' : 'bg-blue-900/20'
                      }`} />
                    </div>

                    {/* Footer stamps / seals */}
                    <div className="w-full flex justify-between items-end relative z-10">
                      
                      {/* Left side signature preview */}
                      <div className="text-left space-y-1 w-24">
                        <div className="h-6 border-b border-zinc-500/30 flex items-center justify-center overflow-hidden">
                          <svg className="w-14 h-6 text-zinc-700 dark:text-zinc-300 opacity-60" viewBox="0 0 100 50" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M10 30 Q 30 5, 50 25 T 90 20" strokeLinecap="round" />
                          </svg>
                        </div>
                        <span className="text-[7px] font-mono opacity-50 block uppercase text-center">Registrar Sign</span>
                      </div>

                      {/* Premium Verification Seal */}
                      {demoSeal && (
                        <div className="flex flex-col items-center animate-bounce">
                          <svg className={`w-8 h-8 ${
                            demoTheme === 'gold' ? 'text-amber-500' : demoTheme === 'minimal' ? 'text-zinc-800' : 'text-blue-900'
                          }`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" fill="currentColor" fillOpacity="0.05" />
                          </svg>
                          <span className="text-[5px] font-mono opacity-60 mt-0.5 tracking-widest">VERIFIED</span>
                        </div>
                      )}

                      {/* Right side date */}
                      <div className="text-right space-y-1 w-24">
                        <div className="h-6 border-b border-zinc-500/30 flex items-center justify-center text-[8px] font-mono opacity-60">
                          {new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short' })}
                        </div>
                        <span className="text-[7px] font-mono opacity-50 block uppercase text-center">Issue Date</span>
                      </div>

                    </div>
                  </div>
                </div>

                {/* 2. Controls Dashboard Frame (Feels completely like a real deployed SaaS tool!) */}
                <div className={`p-4 border rounded-2xl ${
                  theme === 'dark' ? 'bg-zinc-900/50 border-zinc-800' : 'bg-white border-zinc-200'
                } space-y-4 shadow-lg text-xs`}>
                  
                  {/* Name typing tester */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 font-mono">1. Live Name Test</span>
                      <span className="text-[9px] opacity-40">Updates instantly above</span>
                    </div>
                    <input 
                      type="text" 
                      value={demoName}
                      onChange={(e) => setDemoName(e.target.value)}
                      placeholder="Type a recipient name..."
                      maxLength={32}
                      className={`w-full px-3.5 py-2.5 border rounded-xl text-xs bg-transparent focus:ring-1 focus:ring-amber-500 ${
                        theme === 'dark' ? 'border-zinc-800 text-white' : 'border-zinc-250 text-zinc-900'
                      }`}
                    />
                  </div>

                  {/* Themes swatches & seal triggers */}
                  <div className="grid grid-cols-2 gap-4 pt-1">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 font-mono block">2. Morph Template</span>
                      <div className="flex gap-2">
                        {[
                          { id: 'gold', label: 'Classic' },
                          { id: 'minimal', label: 'Minimal' },
                          { id: 'royal', label: 'Royal' }
                        ].map((tm) => (
                          <button
                            key={tm.id}
                            onClick={() => setDemoTheme(tm.id as any)}
                            className={`px-2.5 py-1.5 rounded-lg text-[10px] font-semibold border uppercase tracking-wider transition-colors ${
                              demoTheme === tm.id 
                                ? 'bg-amber-600 text-white border-amber-600' 
                                : 'border-zinc-200/50 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 opacity-70'
                            }`}
                          >
                            {tm.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 font-mono block">3. Security Seal</span>
                      <button
                        onClick={() => setDemoSeal(!demoSeal)}
                        className={`w-full py-1.5 rounded-lg text-[10px] font-semibold border uppercase tracking-widest transition-colors ${
                          demoSeal 
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' 
                            : 'border-zinc-200/50 dark:border-zinc-800 opacity-60'
                        }`}
                      >
                        {demoSeal ? "★ Seal Enabled" : "★ Seal Disabled"}
                      </button>
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* Typography Banner Scrolling Block */}
            <div className={`border-y py-6 overflow-hidden ${theme === 'dark' ? 'border-zinc-800 bg-zinc-950/25' : 'border-[#1A1A1A]/5 bg-amber-500/5'}`}>
              {React.createElement(
                'marquee',
                {
                  behavior: 'scroll',
                  direction: 'left',
                  scrollamount: '6',
                  className: 'text-lg sm:text-2xl font-serif italic text-zinc-400 dark:text-zinc-500'
                },
                <>
                  <span className="mx-6 hover:text-amber-600 dark:hover:text-amber-400 transition-colors">Playfair Display ·</span>
                  <span className="mx-6 hover:text-amber-600 dark:hover:text-amber-400 transition-colors">Great Vibes ·</span>
                  <span className="mx-6 hover:text-amber-600 dark:hover:text-amber-400 transition-colors">Cinzel ·</span>
                  <span className="mx-6 hover:text-amber-600 dark:hover:text-amber-400 transition-colors">Cormorant Garamond ·</span>
                  <span className="mx-6 hover:text-amber-600 dark:hover:text-amber-400 transition-colors">Marcellus ·</span>
                  <span className="mx-6 hover:text-amber-600 dark:hover:text-amber-400 transition-colors">EB Garamond ·</span>
                  <span className="mx-6 hover:text-amber-600 dark:hover:text-amber-400 transition-colors">Dancing Script</span>
                </>
              )}
            </div>

            {/* Highly Interactive Bento Grid of Features */}
            <div className="space-y-12">
              <div className="max-w-xl space-y-4">
                <span className="text-xs uppercase tracking-widest font-semibold text-amber-600 dark:text-amber-400 block">
                  (F) BENTO CAPABILITIES
                </span>
                <h2 className="text-4xl font-serif font-bold">Uncompromising quality inside one dashboard.</h2>
                <p className="text-sm opacity-60 leading-relaxed font-light">Every tool is customized for absolute high precision layout engineering.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                
                {/* 1. Smart OCR Bounds Scanner */}
                <div className={`md:col-span-7 p-8 rounded-3xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} flex flex-col justify-between space-y-8 relative overflow-hidden group hover:shadow-lg transition-shadow`}>
                  <div className="space-y-3 relative z-10">
                    <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 w-fit">
                      <Sparkles className="w-5 h-5 animate-float" />
                    </div>
                    <h3 className="text-2xl font-serif font-bold">Smart Placeholder OCR Sync</h3>
                    <p className="text-sm text-zinc-700 dark:text-zinc-400 leading-relaxed font-normal max-w-md">
                      CertiCrafter detects standard text placements on upload. Instantly extracts baseline vertical heights, horizontal alignments, coordinates, and typography values with zero clicks.
                    </p>
                  </div>
                  
                  {/* Interactive scanning mesh overlay */}
                  <div className="h-44 rounded-xl border border-zinc-200/50 dark:border-zinc-800 bg-[#FBF9F6] dark:bg-zinc-950 p-4 relative overflow-hidden flex flex-col items-center justify-center">
                    <div className="absolute inset-0 bg-[radial-gradient(#d97706_1px,transparent_1px)] [background-size:16px_16px] opacity-15" />
                    
                    {/* Laser scanning beam line animation */}
                    <div className="absolute left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-amber-500 to-transparent top-1/2 -translate-y-1/2 animate-pulse w-full z-10" />
                    
                    <div className="px-4 py-2 border border-dashed border-amber-600 bg-amber-500/10 rounded text-center relative z-20">
                      <span className="font-serif text-sm tracking-wide text-zinc-800 dark:text-zinc-100 font-bold">Participant's Name</span>
                      <div className="absolute -top-5 right-0 bg-amber-600 text-white font-mono text-[8px] px-1.5 py-0.5 rounded">
                        x: 50.00% · y: 52.00%
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Bulk Generation compartments */}
                <div className={`md:col-span-5 p-8 rounded-3xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} flex flex-col justify-between space-y-8 group hover:shadow-lg transition-shadow`}>
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 w-fit">
                      <Sliders className="w-5 h-5" />
                    </div>
                    <h3 className="text-2xl font-serif font-bold">Bulk Queue Automation</h3>
                    <p className="text-sm text-zinc-700 dark:text-zinc-400 leading-relaxed font-normal">
                      Paste a hundred names in bulk. Render multi-page canvases asynchronously. Keep operations completely lag-free.
                    </p>
                  </div>

                  {/* Recipient checkmark list animation simulation */}
                  <div className="space-y-2 bg-[#FBF9F6] dark:bg-zinc-950 p-4 rounded-xl border border-zinc-100 dark:border-zinc-900">
                    {[
                      { name: "Alex Morgan", status: "Rendered" },
                      { name: "Aarav Sharma", status: "Rendered" },
                      { name: "Sophia Loren", status: "Queued" }
                    ].map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs bg-white dark:bg-zinc-900 p-2.5 rounded-lg shadow-sm border border-zinc-100 dark:border-zinc-850">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">{item.name}</span>
                        <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded ${item.status === 'Rendered' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600 animate-pulse'}`}>
                          {item.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Transparent Ink Hand draw signature */}
                <div className={`md:col-span-5 p-8 rounded-3xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} flex flex-col justify-between space-y-8 group hover:shadow-lg transition-shadow`}>
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 w-fit">
                      <PenTool className="w-5 h-5" />
                    </div>
                    <h3 className="text-2xl font-serif font-bold">Transparent Signatures</h3>
                    <p className="text-sm text-zinc-700 dark:text-zinc-400 leading-relaxed font-normal">
                      Draw with pixel precision on our integrated drawpad or upload scanned photos. Our linear edge-contrast keyer automatically strips white backgrounds.
                    </p>
                  </div>

                  {/* Drawpad preview card */}
                  <div className="h-32 rounded-xl bg-zinc-100 dark:bg-zinc-950 border dark:border-zinc-900 flex flex-col items-center justify-center p-4 relative">
                    <svg className="w-16 h-12 text-amber-600/70" viewBox="0 0 100 50" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M10 25 C 20 5, 40 45, 50 25 C 60 5, 80 45, 90 25" strokeLinecap="round" strokeDasharray="150" strokeDashoffset="0" className="animate-pulse" />
                    </svg>
                    <span className="text-[9px] font-mono opacity-50 uppercase mt-2">Transparent Canvas Matrix</span>
                  </div>
                </div>

                {/* 4. Pixel-Perfect Multi-Format Exports */}
                <div className={`md:col-span-7 p-8 rounded-3xl border ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} flex flex-col justify-between space-y-8 group hover:shadow-lg transition-shadow`}>
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 w-fit">
                      <Download className="w-5 h-5" />
                    </div>
                    <h3 className="text-2xl font-serif font-bold">Pixel-Perfect Export Channels</h3>
                    <p className="text-sm text-zinc-700 dark:text-zinc-400 leading-relaxed font-normal">
                      Render at your template's native resolution. Generate social-friendly PNG formats, print-calibrated vector PDFs, and zip entire batches instantly inside the browser sandbox.
                    </p>
                  </div>

                  {/* Interactive format indicators */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { name: "PNG Render", size: "Original Res", color: "from-amber-500/15" },
                      { name: "PDF Print", size: "Vector Scale", color: "from-sky-500/15" },
                      { name: "Drive Sync", size: "Google Workspace", color: "from-emerald-500/15" },
                      { name: "ZIP Batch", size: "Direct Compile", color: "from-purple-500/15" }
                    ].map((fmt, idx) => (
                      <div key={idx} className={`bg-gradient-to-br ${fmt.color} to-transparent border border-zinc-200/50 dark:border-zinc-850 p-3 rounded-xl text-center space-y-1 hover:-translate-y-1 transition-transform`}>
                        <p className="text-xs font-bold text-zinc-800 dark:text-zinc-100">{fmt.name}</p>
                        <p className="text-[9px] opacity-50 font-mono uppercase">{fmt.size}</p>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            </div>

            {/* How It Works Timeline with Connected Lines */}
            <div className="space-y-16">
              <div className="space-y-4 text-center max-w-md mx-auto">
                <span className="text-xs uppercase tracking-widest font-semibold text-amber-600 dark:text-amber-400 block">
                  (H) TIMELINE SEQUENCE
                </span>
                <h2 className="text-4xl font-serif font-bold">Simple steps, flawless outputs.</h2>
              </div>

              <div className="relative">
                {/* Horizontal central timeline connecting vector line */}
                <div className="absolute top-10 left-12 right-12 h-0.5 bg-gradient-to-r from-amber-600/30 via-amber-600/50 to-amber-600/10 hidden md:block" />

                <div className="grid grid-cols-1 md:grid-cols-4 gap-8 relative z-10">
                  {[
                    { step: "01", title: "Upload Template", desc: "Drop your high-resolution layout template. We support JPG, PNG, and WebP layers." },
                    { step: "02", title: "AI Layout Sweep", desc: "Our Gemini analyzer coordinates names placement, detects contrast weights, and styles." },
                    { step: "03", title: "Personalize Ink", desc: "Draw high precision signatures, add text slots, adjust fonts, and review overlays." },
                    { step: "04", title: "Asynchronous Export", desc: "Instantly build individual PDFs, transparent PNG formats, or trigger ZIP compiles." }
                  ].map((item, idx) => (
                    <div key={idx} className="space-y-4 group">
                      <div className="w-16 h-16 rounded-full bg-amber-500/10 border-2 border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-mono font-bold text-lg group-hover:bg-amber-600 group-hover:text-white group-hover:border-amber-600 transition-all duration-300">
                        {item.step}
                      </div>
                      <h3 className="text-xl font-serif font-bold pt-2">{item.title}</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed font-light">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </div>
        )}

        {/* ==================== GENERATOR VIEW ==================== */}
        {activeTab === 'generator' && (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="space-y-1">
                <span className="text-xs uppercase tracking-widest font-semibold text-zinc-400 block">
                  (1) COMPOSE & ANALYZE
                </span>
                <h1 className="text-4xl font-serif">Certificate Workspace</h1>
              </div>
              <div className="flex items-center gap-3">
                <input 
                  type="text" 
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className={`px-4 py-2 border rounded-lg text-sm bg-transparent font-medium ${theme === 'dark' ? 'border-zinc-800 text-[#FBF9F6]' : 'border-zinc-200 text-[#1A1A1A]'}`}
                  placeholder="Batch Project Name..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Left Column Settings Form */}
              <div className="lg:col-span-5 space-y-6">
                
                {/* 1. Template Upload Panel */}
                <div className={`p-6 border rounded-2xl ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} space-y-4`}>
                  <h3 className="text-xs uppercase tracking-widest font-semibold opacity-60">1. Certificate Template</h3>
                  
                  {!templateImage ? (
                    <label className={`flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-xl cursor-pointer transition-all hover:bg-opacity-50 ${theme === 'dark' ? 'border-zinc-700 bg-zinc-950 hover:bg-zinc-900' : 'border-zinc-300 bg-[#F6F4F0] hover:bg-[#EFECE6]'}`}>
                      <Upload className="w-8 h-8 text-zinc-400 mb-2" />
                      <span className="font-serif text-sm font-medium">Upload certificate template</span>
                      <span className="text-xs opacity-50 mt-1">PNG, JPG or WebP (with text "Participant's Name")</span>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={handleTemplateUpload} 
                      />
                    </label>
                  ) : (
                    <div className="flex items-center justify-between p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
                      <div className="flex items-center gap-3">
                        <FileText className="w-5 h-5 text-amber-600 shrink-0" />
                        <div className="text-left min-w-0">
                          <p className="text-xs font-semibold truncate max-w-[180px] text-zinc-900 dark:text-zinc-100">Template Loaded</p>
                          <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono mt-0.5">{templateDimensions.width} × {templateDimensions.height} px</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <label className="text-[10px] uppercase font-bold tracking-wider px-3 py-1.5 bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-lg cursor-pointer transition-colors">
                          Change
                          <input 
                            type="file" 
                            accept="image/*" 
                            className="hidden" 
                            onChange={handleTemplateUpload} 
                          />
                        </label>
                        <button 
                          onClick={() => setTemplateImage(null)}
                          className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {isAnalyzing && (
                    <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-zinc-950 border border-amber-500/20 rounded-xl text-xs">
                      <RefreshCw className="w-4 h-4 text-amber-600 animate-spin" />
                      <span className="font-medium text-amber-800 dark:text-amber-400">{analysisStatus}</span>
                    </div>
                  )}
                </div>

                {/* 2. Recipient Names Input */}
                <div className={`p-6 border rounded-2xl ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} space-y-4`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs uppercase tracking-widest font-semibold opacity-60">2. Participant Names</h3>
                    <div className="flex bg-zinc-100 dark:bg-zinc-950 p-1 rounded-lg">
                      <button 
                        onClick={() => setMode('single')}
                        className={`px-3 py-1 text-[11px] font-semibold rounded-md transition-colors ${mode === 'single' ? 'bg-white dark:bg-zinc-900 text-amber-600 shadow-sm' : 'opacity-60'}`}
                      >
                        Single
                      </button>
                      <button 
                        onClick={() => setMode('bulk')}
                        className={`px-3 py-1 text-[11px] font-semibold rounded-md transition-colors ${mode === 'bulk' ? 'bg-white dark:bg-zinc-900 text-amber-600 shadow-sm' : 'opacity-60'}`}
                      >
                        Bulk List
                      </button>
                    </div>
                  </div>

                  {mode === 'single' ? (
                    <div className="space-y-2">
                      <label className="text-xs font-semibold opacity-70">Name for preview</label>
                      <input 
                        type="text" 
                        value={singleName}
                        onChange={(e) => setSingleName(e.target.value)}
                        className={`w-full px-4 py-3 border rounded-xl bg-transparent font-serif ${theme === 'dark' ? 'border-zinc-800 text-[#FBF9F6]' : 'border-zinc-200 text-[#1A1A1A]'}`}
                        placeholder="e.g. Pal Pathak"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <label className="font-semibold opacity-70">Paste list (one per line)</label>
                        <span className="opacity-50">{(bulkNamesText.split('\n').filter(n => n.trim().length > 0)).length} queued</span>
                      </div>
                      <textarea 
                        value={bulkNamesText}
                        onChange={(e) => setBulkNamesText(e.target.value)}
                        rows={5}
                        className={`w-full px-4 py-3 border rounded-xl bg-transparent font-serif text-sm ${theme === 'dark' ? 'border-zinc-800 text-[#FBF9F6]' : 'border-zinc-200 text-[#1A1A1A]'}`}
                        placeholder="Paste participant names here, one name per line..."
                      />
                    </div>
                  )}
                </div>

                {/* 3. Typography Panel */}
                <div className={`p-6 border rounded-2xl ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} space-y-4`}>
                  <h3 className="text-xs uppercase tracking-widest font-semibold opacity-60">3. Typography Styling</h3>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2 space-y-1">
                      <label className="text-[11px] font-semibold opacity-70">Font Family</label>
                      <select 
                        value={fontFamily}
                        onChange={(e) => setFontFamily(e.target.value)}
                        className={`w-full px-3 py-2 border rounded-lg bg-transparent text-xs ${theme === 'dark' ? 'border-zinc-800 text-[#FBF9F6] bg-zinc-900' : 'border-zinc-200 text-[#1A1A1A] bg-white'}`}
                      >
                        {FONTS.map((font, idx) => (
                          <option key={idx} value={font.value}>{font.name} ({font.type})</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold opacity-70">Font Size ({fontSize}%)</label>
                      <input 
                        type="range" 
                        min="1" 
                        max="15" 
                        step="0.1"
                        value={fontSize}
                        onChange={(e) => setFontSize(parseFloat(e.target.value))}
                        className="w-full accent-amber-600"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold opacity-70">Color Hex</label>
                      <div className="flex gap-2">
                        <input 
                          type="color" 
                          value={color}
                          onChange={(e) => setColor(e.target.value)}
                          className="w-8 h-8 p-0.5 rounded border border-zinc-300 cursor-pointer"
                        />
                        <input 
                          type="text" 
                          value={color}
                          onChange={(e) => setColor(e.target.value)}
                          className={`w-full px-2 py-1 border rounded text-xs bg-transparent ${theme === 'dark' ? 'border-zinc-800' : 'border-zinc-200'}`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1 col-span-2">
                      <label className="text-[11px] font-semibold opacity-70">Format Styling</label>
                      <div className="flex gap-3">
                        <button 
                          onClick={() => setFontWeight(prev => prev === 'bold' ? 'normal' : 'bold')}
                          className={`px-4 py-2 border rounded text-xs font-semibold ${fontWeight === 'bold' ? 'bg-amber-600 border-amber-600 text-white' : 'opacity-60 border-zinc-200'}`}
                        >
                          Bold
                        </button>
                        <button 
                          onClick={() => setIsItalic(prev => !prev)}
                          className={`px-4 py-2 border rounded text-xs italic ${isItalic ? 'bg-amber-600 border-amber-600 text-white' : 'opacity-60 border-zinc-200'}`}
                        >
                          Italic
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Signature Slots Management */}
                <div className={`p-6 border rounded-2xl ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} space-y-4`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs uppercase tracking-widest font-semibold opacity-60">4. Signature Slots</h3>
                    <button 
                      onClick={addSignatureSlot}
                      className="px-3 py-1 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-lg text-[10px] font-semibold uppercase flex items-center gap-1 transition-all"
                    >
                      <Plus className="w-3 h-3" /> Add Slot
                    </button>
                  </div>

                  {signatures.length === 0 ? (
                    <p className="text-xs opacity-50 italic text-center py-4">No signature blocks active. Add one if required.</p>
                  ) : (
                    <div className="space-y-4">
                      {signatures.map((sig, idx) => (
                        <div key={sig.id} className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3 relative">
                          <button 
                            onClick={() => removeSignatureSlot(sig.id)}
                            className="absolute top-2 right-2 p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1 col-span-2">
                              <label className="text-[10px] uppercase font-semibold opacity-60">Title / Label</label>
                              <input 
                                type="text" 
                                value={sig.label}
                                onChange={(e) => setSignatures(prev => prev.map(s => s.id === sig.id ? { ...s, label: e.target.value } : s))}
                                className={`w-full px-3 py-1.5 border rounded-lg text-xs bg-transparent ${theme === 'dark' ? 'border-zinc-800 text-white' : 'border-zinc-200'}`}
                                placeholder="Director / Authorized Sign"
                              />
                            </div>

                            <div className="space-y-1 col-span-2">
                              <div className="flex justify-between text-[10px] font-semibold opacity-60">
                                <span className="uppercase font-semibold text-[9px] tracking-wide">Signature Size</span>
                                <span>{sig.width}px</span>
                              </div>
                              <input 
                                type="range" 
                                min="60" 
                                max="400" 
                                value={sig.width}
                                onChange={(e) => setSignatures(prev => prev.map(s => s.id === sig.id ? { ...s, width: parseInt(e.target.value) } : s))}
                                className="w-full accent-amber-500 h-1 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                              />
                            </div>

                            <div className="col-span-2 space-y-2">
                              <label className="text-[10px] uppercase font-semibold opacity-60 block">Signature Ink Source</label>
                              
                              {sig.image ? (
                                <div className="flex items-center gap-3">
                                  <img 
                                    src={sig.image} 
                                    alt="Transparent digital sign" 
                                    className="h-10 border bg-white rounded p-1 object-contain dark:bg-zinc-800"
                                  />
                                  <button 
                                    onClick={() => setSignatures(prev => prev.map(s => s.id === sig.id ? { ...s, image: null } : s))}
                                    className="text-[10px] font-semibold uppercase tracking-wider text-rose-500"
                                  >
                                    Reset
                                  </button>
                                </div>
                              ) : (
                                <div className="grid grid-cols-2 gap-2">
                                  <label className="border rounded-lg p-2 flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/40 text-center">
                                    <Upload className="w-4 h-4 opacity-60 mb-1" />
                                    <span className="text-[10px] font-semibold uppercase">Upload Pic</span>
                                    <input 
                                      type="file" 
                                      accept="image/*" 
                                      className="hidden" 
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleSignatureUpload(sig.id, file);
                                      }}
                                    />
                                  </label>
                                  <button 
                                    onClick={() => openDrawModal(sig.id)}
                                    className="border rounded-lg p-2 flex flex-col items-center justify-center hover:bg-zinc-50 dark:hover:bg-zinc-800/40 text-center"
                                  >
                                    <PenTool className="w-4 h-4 opacity-60 mb-1" />
                                    <span className="text-[10px] font-semibold uppercase">Draw Sign</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Threshold Fine-tuner for background removal */}
                      <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-1">
                        <div className="flex justify-between text-[10px] font-semibold opacity-60">
                          <span>Sign Background removal sensitivity</span>
                          <span>{removalThreshold}</span>
                        </div>
                        <input 
                          type="range" 
                          min="150" 
                          max="250" 
                          value={removalThreshold}
                          onChange={(e) => setRemovalThreshold(parseInt(e.target.value))}
                          className="w-full accent-amber-600"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Generate batch CTA Trigger */}
                <button 
                  onClick={handleGenerateAndSave}
                  disabled={!templateImage}
                  className={`w-full py-4 rounded-xl font-serif text-sm font-semibold tracking-wider uppercase transition-all shadow-md ${!templateImage ? 'bg-zinc-300 dark:bg-zinc-800 opacity-55 cursor-not-allowed text-zinc-500' : 'bg-amber-600 hover:bg-amber-700 text-white'}`}
                >
                  Generate & Save Batch
                </button>
              </div>

              {/* Right Column Layout Preview with drag adjust overlays */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between text-xs opacity-60">
                  <span>PREVIEW · DRAG TEXT OR SIGNATURES TO POSITION</span>
                  {templateImage && <span>{textX}% , {textY}%</span>}
                </div>

                <div 
                  ref={previewContainerRef}
                  onMouseMove={handlePreviewMouseMove}
                  onMouseUp={handlePreviewMouseUpOrLeave}
                  onMouseLeave={handlePreviewMouseUpOrLeave}
                  className={`relative w-full rounded-2xl overflow-hidden border ${theme === 'dark' ? 'bg-zinc-950 border-zinc-800' : 'bg-neutral-100 border-zinc-200'} select-none`}
                  style={{ minHeight: '300px' }}
                >
                  {templateImage ? (
                    <>
                      {/* Base Image Template */}
                      <img 
                        src={templateImage} 
                        alt="Certificate design layout backdrop" 
                        className="w-full h-auto object-contain pointer-events-none"
                      />

                      {/* Draggable Name Placeholder Box Overlay */}
                      <div 
                        onMouseDown={(e) => handlePreviewMouseDown(e, 'text')}
                        onTouchMove={(e) => handleTouchMove(e, 'text')}
                        className={`absolute px-4 py-2 border-2 border-dashed border-amber-600 cursor-move bg-amber-500/10 flex flex-col items-center justify-center -translate-x-1/2 -translate-y-1/2 transition-shadow hover:shadow-lg`}
                        style={{ 
                          left: `${textX}%`, 
                          top: `${textY}%`,
                        }}
                      >
                        <span 
                          className="whitespace-nowrap transition-all"
                          style={{ 
                            fontFamily, 
                            fontSize: `min(3vw, ${fontSize * 8}px)`, 
                            color, 
                            fontWeight,
                            fontStyle: isItalic ? 'italic' : 'normal'
                          }}
                        >
                          {mode === 'single' ? singleName : bulkNamesText.split('\n')[0] || "Participant's Name"}
                        </span>
                        <div className="absolute -bottom-4 right-0 bg-amber-600 text-white text-[8px] px-1 font-mono uppercase tracking-widest pointer-events-none rounded">
                          Name Position
                        </div>
                      </div>

                      {/* Draggable Signature Overlay Blocks */}
                      {signatures.map(sig => (
                        <div 
                          key={sig.id}
                          onMouseDown={(e) => handlePreviewMouseDown(e, sig.id)}
                          onTouchMove={(e) => handleTouchMove(e, sig.id)}
                          className={`absolute w-32 border-2 border-dashed border-sky-500 cursor-move bg-sky-500/10 flex flex-col items-center justify-center p-1 -translate-x-1/2 -translate-y-1/2`}
                          style={{ 
                            left: `${sig.x}%`, 
                            top: `${sig.y}%`,
                          }}
                        >
                          {sig.image ? (
                            <img src={sig.image} alt="Transparent ink" className="h-10 object-contain opacity-80 pointer-events-none" />
                          ) : (
                            <div className="h-8 flex items-center justify-center text-[8px] font-bold text-sky-600 uppercase">
                              No Sign
                            </div>
                          )}
                        </div>
                      ))}
                    </>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 space-y-4">
                      <div className="p-4 rounded-full bg-zinc-200 dark:bg-zinc-800">
                        <Upload className="w-8 h-8 opacity-40" />
                      </div>
                      <div className="space-y-1 max-w-xs">
                        <p className="font-serif font-bold text-lg">Your preview will appear here</p>
                        <p className="text-xs opacity-50">Upload a certificate design to initialize customization options and drag layouts.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ==================== WORKSPACE / OLD GENERATIONS ==================== */}
        {activeTab === 'workspace' && (
          <div className="space-y-8">
            <div className="flex justify-between items-center">
              <div className="space-y-1">
                <span className="text-xs uppercase tracking-widest font-semibold text-zinc-400 block">
                  (2) ARCHIVE
                </span>
                <h1 className="text-4xl font-serif">Workspace</h1>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed font-light">
                  Every batch you generate lives here on this device. Edit, re-export or delete at will.
                </p>
              </div>

              {!selectedWorkspaceProject && savedProjects.length > 0 && (
                <button 
                  onClick={() => setActiveTab('generator')}
                  className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-full text-xs font-semibold tracking-wider uppercase inline-flex items-center gap-1.5 transition-all shadow-md"
                >
                  <Plus className="w-4 h-4" /> New Certificate
                </button>
              )}
            </div>

            {/* If a project detail is selected */}
            {selectedWorkspaceProject ? (
              <div className="space-y-8">
                
                {/* Header Back CTA bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-6 border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setSelectedWorkspaceProject(null)}
                      className="text-xs font-semibold uppercase tracking-wider opacity-60 hover:opacity-100 flex items-center gap-1"
                    >
                      ← Back to batches
                    </button>
                    <span className="opacity-30">|</span>
                    <h2 className="text-xl font-serif font-bold">{selectedWorkspaceProject.name}</h2>
                    <span className="text-xs opacity-40">·</span>
                    <span className="text-xs opacity-40">({selectedWorkspaceProject.names.length} Recipients)</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => setProjectToDelete(selectedWorkspaceProject)}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all shadow-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete Batch
                    </button>

                    <button 
                      onClick={() => loadProjectToGenerator(selectedWorkspaceProject)}
                      className="px-4 py-2 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all text-[#1A1A1A] dark:text-[#FBF9F6]"
                    >
                      <Edit className="w-3.5 h-3.5" /> Edit Project
                    </button>

                    {driveToken ? (
                      <button 
                        onClick={() => {
                          setDriveUploadFolderName(selectedWorkspaceProject.name.replace(/\s+/g, '_'));
                          setIsDriveUploadModalOpen(true);
                        }}
                        className="px-4 py-2 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all shadow-md"
                      >
                        <Cloud className="w-3.5 h-3.5" /> Upload to Drive
                      </button>
                    ) : (
                      <button 
                        onClick={() => {
                          setActiveTab('account');
                          showToast("Please connect your Google Drive account first under the Account tab.", "info");
                        }}
                        className="px-4 py-2 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all opacity-60 text-zinc-500"
                        title="Connect Google Drive in Account Tab"
                      >
                        <Cloud className="w-3.5 h-3.5" /> Upload to Drive
                      </button>
                    )}
                    
                    <button 
                      onClick={() => downloadBatchZIP(selectedWorkspaceProject)}
                      disabled={isZipping}
                      className="px-4 py-2 border rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all"
                    >
                      {isZipping ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          Zipping ({zipProgress}%)
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" />
                          Bulk Download (ZIP)
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Split detail grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  
                  {/* List of generated certificates */}
                  <div className="lg:col-span-4 space-y-3">
                    <span className="text-xs font-semibold uppercase opacity-50 block">Recipients List</span>
                    
                    <div className="max-h-[500px] overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded-xl divide-y divide-zinc-200 dark:divide-zinc-800 bg-white dark:bg-zinc-950">
                      {selectedWorkspaceProject.names.map((name, idx) => (
                        <div 
                          key={idx}
                          onClick={() => setPreviewingNameIndex(idx)}
                          className={`p-3 text-left text-xs font-medium cursor-pointer flex items-center justify-between transition-colors ${previewingNameIndex === idx ? 'bg-amber-500/10 text-amber-600 font-bold' : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/40 opacity-80'}`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <User className="w-3.5 h-3.5 opacity-60 shrink-0" />
                            <span className="truncate">{name}</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* High Quality Canvas Preview Panel */}
                  <div className="lg:col-span-8 space-y-4">
                    <div className="flex justify-between items-center text-xs opacity-60">
                      <span>Active Preview: {selectedWorkspaceProject.names[previewingNameIndex]}</span>
                      <span>Format Export Actions</span>
                    </div>

                    <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 flex flex-col items-center justify-center min-h-[350px]">
                      {activeWorkspacePreviewUrl ? (
                        <div className="w-full space-y-4">
                          <img 
                            src={activeWorkspacePreviewUrl} 
                            alt="Custom live preview rendering" 
                            className="w-full h-auto max-h-[450px] object-contain shadow-md rounded-lg"
                          />
                          
                          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                            <button 
                              onClick={() => downloadSinglePNG(selectedWorkspaceProject.names[previewingNameIndex])}
                              className="px-4 py-2 border rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-zinc-200 dark:hover:bg-zinc-800"
                            >
                              <Download className="w-3.5 h-3.5" /> PNG
                            </button>
                            <button 
                              onClick={() => downloadSinglePDF(selectedWorkspaceProject.names[previewingNameIndex])}
                              className="px-4 py-2 border rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-zinc-200 dark:hover:bg-zinc-800"
                            >
                              <Download className="w-3.5 h-3.5" /> PDF
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin opacity-60" />
                          <span className="text-xs opacity-60">Rendering preview...</span>
                        </div>
                      )}
                    </div>
                  </div>

                </div>

              </div>
            ) : (
              /* Batches List */
              savedProjects.length === 0 ? (
                <div className={`border rounded-2xl p-12 text-center ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} grid grid-cols-1 md:grid-cols-2 gap-8 items-center`}>
                  <div className="space-y-6 text-left max-w-md">
                    <span className="text-xs font-semibold uppercase opacity-40">EMPTY</span>
                    <h2 className="text-4xl font-serif">No certificates yet.</h2>
                    <p className="text-sm opacity-60 font-light leading-relaxed">
                      Upload a template and generate your first batch — it’ll appear here, ready to re-edit.
                    </p>
                    <button 
                      onClick={() => setActiveTab('generator')}
                      className="px-6 py-3.5 bg-amber-600 hover:bg-amber-700 text-white rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 shadow-md"
                    >
                      <Plus className="w-4 h-4" /> Start generating
                    </button>
                  </div>

                  <div className="rounded-xl overflow-hidden aspect-[4/3] bg-zinc-100 dark:bg-zinc-950 border dark:border-zinc-800 flex items-center justify-center opacity-70">
                    <FileText className="w-16 h-16 opacity-35 text-amber-600 animate-pulse" />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {savedProjects.map((proj) => (
                    <div 
                      key={proj.id} 
                      className={`p-6 border rounded-2xl ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800 hover:border-zinc-700' : 'bg-white border-zinc-200 hover:border-zinc-300'} transition-all flex flex-col justify-between space-y-6 relative`}
                    >
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setProjectToDelete(proj);
                        }}
                        className="absolute top-4 right-4 p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg transition-colors"
                        title="Delete project"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <div className="space-y-2">
                        <span className="text-[10px] font-mono opacity-50 block">
                          {new Date(proj.createdAt).toLocaleDateString()}
                        </span>
                        <h3 className="font-serif text-xl font-bold truncate pr-6">{proj.name}</h3>
                        <div className="flex items-center gap-2 text-xs opacity-60">
                          <span>{proj.names.length} Certificates</span>
                          <span>·</span>
                          <span>{proj.signatures?.length || 0} Signatures</span>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button 
                          onClick={() => {
                            setSelectedWorkspaceProject(proj);
                            setPreviewingNameIndex(0);
                          }}
                          className={`w-full py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider border text-center transition-all ${theme === 'dark' ? 'border-zinc-800 hover:bg-zinc-800' : 'border-zinc-200 hover:bg-zinc-100'}`}
                        >
                          View Batch
                        </button>
                        <button 
                          onClick={() => loadProjectToGenerator(proj)}
                          className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold uppercase tracking-wider transition-all"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        )}

        {/* ==================== ACCOUNT TAB / GOOGLE DRIVE OAUTH ==================== */}
        {activeTab === 'account' && (
          <div className="space-y-12 max-w-4xl mx-auto animate-fade-up">
            <div className="space-y-2 text-center max-w-xl mx-auto">
              <span className="text-xs uppercase tracking-widest font-semibold text-amber-600 dark:text-amber-400 block font-mono">
                (A) CLOUD DRIVE STORAGE
              </span>
              <h1 className="text-4xl md:text-5xl font-serif font-bold">Cloud Account Integrations</h1>
              <p className="text-sm text-zinc-700 dark:text-zinc-350 leading-relaxed font-normal">
                Authorize Google Workspace services below. This enables you to directly sync generated certificate batches into named folders inside your personal Google Drive, avoiding local ZIP downloads.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch pt-6">
              
              {/* Account Status Card */}
              <div className={`p-8 border rounded-3xl ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} flex flex-col justify-between space-y-6 shadow-md`}>
                <div className="space-y-4">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-semibold uppercase tracking-wider opacity-50 block">Integration Status</span>
                    {driveUser ? (
                      <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Connected
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 text-[10px] font-bold uppercase tracking-wider">
                        Disconnected
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="p-3.5 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <Cloud className="w-6 h-6 animate-float" />
                    </div>
                    <div>
                      <h3 className="font-serif text-xl font-bold">Google Drive Connection</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Allows directly uploading rendered PNG batches.</p>
                    </div>
                  </div>
                </div>

                {driveUser ? (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-[#FBF9F6] dark:bg-zinc-950 border border-zinc-200/50 dark:border-zinc-850 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-amber-600 flex items-center justify-center text-white font-bold text-lg shadow">
                        {driveUser.displayName?.charAt(0) || "G"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold truncate text-zinc-800 dark:text-zinc-100">{driveUser.displayName}</p>
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">{driveUser.email}</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <button 
                        onClick={handleDriveLogin}
                        disabled={isDriveLoading}
                        className="w-full py-3 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <RefreshCw className={`w-4 h-4 ${isDriveLoading ? 'animate-spin' : ''}`} /> {isDriveLoading ? 'Switching...' : 'Change Account'}
                      </button>

                      <button 
                        onClick={handleDriveLogout}
                        disabled={isDriveLoading}
                        className="w-full py-3 border border-rose-500/20 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-xl text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <LogOut className="w-4 h-4" /> Disconnect
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 pt-4">
                    {/* Official GSI Google Authentication Button standard styling from SKILL.md */}
                    <button 
                      onClick={handleDriveLogin}
                      disabled={isDriveLoading}
                      className="gsi-material-button w-full cursor-pointer group flex items-center justify-center py-3 px-4 bg-white dark:bg-zinc-950 hover:bg-zinc-50 border border-zinc-200 dark:border-zinc-800 rounded-xl transition-all shadow-sm active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <div className="flex items-center gap-3">
                        {isDriveLoading ? (
                          <RefreshCw className="w-5 h-5 animate-spin text-amber-600" />
                        ) : (
                          <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5 block">
                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                          </svg>
                        )}
                        <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                          {isDriveLoading ? "Authorizing connection..." : "Connect Google Drive Account"}
                        </span>
                      </div>
                    </button>
                    <p className="text-[10px] text-center opacity-50 italic">
                      Connections are local-only and cached securely in memory. Scope: drive.file
                    </p>
                  </div>
                )}
              </div>

              {/* Informational Guidance panel */}
              <div className={`p-8 border rounded-3xl ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'} flex flex-col justify-between space-y-6 shadow-md`}>
                <div className="space-y-4">
                  <span className="text-xs font-semibold uppercase tracking-wider opacity-50 block font-mono">Integration Features</span>
                  
                  <div className="space-y-4">
                    <div className="flex gap-3">
                      <div className="p-1 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-zinc-800 dark:text-zinc-100">Bypasses Local Storage limits</h4>
                        <p className="text-[10px] text-zinc-500 mt-0.5">Allows storing thousands of high-res image copies without filling local browser caches.</p>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <div className="p-1 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-zinc-800 dark:text-zinc-100">Instant Dynamic Folder creation</h4>
                        <p className="text-[10px] text-zinc-500 mt-0.5">Simply enter your desired batch folder name, and our engine automatically structures the directory on your Drive.</p>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <div className="p-1 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-zinc-800 dark:text-zinc-100">Synchronous Batch Rendering</h4>
                        <p className="text-[10px] text-zinc-500 mt-0.5">Runs automated canvas render tasks and uploads to Drive files continuously with status updates.</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 text-[10px] text-zinc-500 leading-relaxed font-light">
                  Google Workspace Drive API permissions are strictly contained to files and folders created *by this app* for credential automation safety.
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ==================== CONTACT SECTION ==================== */}
        {activeTab === 'contact' && (
          <div className="space-y-12 max-w-4xl mx-auto">
            <div className="space-y-2 text-center max-w-xl mx-auto">
              <span className="text-xs uppercase tracking-widest font-semibold text-zinc-400 block">
                (0.1) SAY HELLO
              </span>
              <h1 className="text-4xl md:text-5xl font-serif">Need a hand with a stack of certificates?</h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed font-light">
                C.G. is handcrafted by one developer who still believes in craft, calm interfaces, and sweating the kerning. Reach out — a reply usually lands the same day.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center pt-8">
              <div className={`p-8 border rounded-2xl ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#1A1A1A]/10'} space-y-6 shadow-xl`}>
                <span className="text-xs font-semibold uppercase opacity-40">DEVELOPER CONTACT</span>
                
                <h3 className="font-serif text-3xl font-bold">Pal Pathak</h3>
                
                <div className="space-y-4 text-sm font-medium">
                  <a 
                    href="tel:+919909950612" 
                    className="flex items-center gap-3 opacity-80 hover:opacity-100 transition-opacity"
                  >
                    <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                      <Phone className="w-4 h-4 text-amber-600" />
                    </div>
                    <span>+91 9909950612</span>
                  </a>

                  <a 
                    href="https://linkedin.com/in/paldpathak" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="flex items-center gap-3 opacity-80 hover:opacity-100 transition-opacity"
                  >
                    <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                      <Linkedin className="w-4 h-4 text-amber-600" />
                    </div>
                    <span>linkedin.com/in/paldpathak</span>
                  </a>
                </div>
              </div>

              <div className="space-y-4 text-left max-w-sm">
                <span className="text-xs uppercase tracking-widest font-semibold text-zinc-400 block">
                  CRAFTED WITH INTENT
                </span>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed font-light">
                  Our core generator leverages advanced server-side Gemini models to detect layouts and positions, combining visual coordinate parameters with browser-side transparent canvas layers to process complex graphics elegantly.
                </p>
                <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex gap-4 text-[10px] font-mono opacity-50">
                  <span>V1.0.0</span>
                  <span>·</span>
                  <span>React TS SPA</span>
                  <span>·</span>
                  <span>IndexedDB</span>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Drawing signature Modal */}
      {isDrawingModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-2xl border p-6 space-y-6 ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800 text-[#FBF9F6]' : 'bg-white border-zinc-200 text-[#1A1A1A]'}`}>
            <div className="flex justify-between items-center">
              <h3 className="font-serif text-lg font-bold">Draw Your Signature</h3>
              <button 
                onClick={() => {
                  setIsDrawingModalOpen(false);
                  setActiveSignatureSlotId(null);
                }}
                className="text-xs uppercase font-semibold opacity-60"
              >
                Cancel
              </button>
            </div>

            {/* Custom Ink & Pad background options requested by the user */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 font-mono block">1. Signature Ink Color</span>
                <div className="flex gap-2">
                  {[
                    { hex: '#1A1A1A', name: 'Black' },
                    { hex: '#0F172A', name: 'Navy' },
                    { hex: '#D97706', name: 'Gold' },
                    { hex: '#FBF9F6', name: 'White' }
                  ].map((col) => (
                    <button
                      key={col.hex}
                      onClick={() => {
                        setDrawInkColor(col.hex);
                        const canvas = drawCanvasRef.current;
                        const ctx = canvas?.getContext('2d');
                        if (ctx) ctx.strokeStyle = col.hex;
                      }}
                      className={`px-2 py-1.5 rounded-lg text-[9px] font-semibold uppercase tracking-wider border transition-colors ${
                        drawInkColor === col.hex 
                          ? 'bg-amber-600 text-white border-amber-600' 
                          : 'border-zinc-200/50 dark:border-zinc-800 hover:bg-zinc-150 dark:hover:bg-zinc-850'
                      }`}
                      style={{ color: col.hex === '#FBF9F6' ? '#9CA3AF' : undefined }}
                    >
                      {col.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-60 font-mono block">2. Pad Background</span>
                <div className="flex gap-2">
                  {[
                    { id: 'transparent', name: 'Grid' },
                    { id: 'white', name: 'White' },
                    { id: 'black', name: 'Black' }
                  ].map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() => setDrawBgColor(bg.id)}
                      className={`px-2 py-1.5 rounded-lg text-[9px] font-semibold uppercase tracking-wider border transition-colors ${
                        drawBgColor === bg.id 
                          ? 'bg-amber-600 text-white border-amber-600' 
                          : 'border-zinc-200/50 dark:border-zinc-800 hover:bg-zinc-150 dark:hover:bg-zinc-850'
                      }`}
                    >
                      {bg.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={`border rounded-xl overflow-hidden relative ${
              drawBgColor === 'white' 
                ? 'bg-white' 
                : drawBgColor === 'black' 
                ? 'bg-black' 
                : 'bg-neutral-100 dark:bg-zinc-950'
            }`}>
              {/* Checkered pattern background for transparent mode */}
              {drawBgColor === 'transparent' && (
                <div className="absolute inset-0 bg-[radial-gradient(#9ca3af_1px,transparent_1px)] [background-size:8px_8px] opacity-10 pointer-events-none" />
              )}
              <canvas 
                ref={drawCanvasRef}
                width={400}
                height={200}
                onMouseDown={handleDrawStart}
                onMouseMove={handleDrawing}
                onMouseUp={handleDrawEnd}
                onMouseLeave={handleDrawEnd}
                onTouchStart={handleDrawStart}
                onTouchMove={handleDrawing}
                onTouchEnd={handleDrawEnd}
                className="w-full cursor-crosshair bg-transparent relative z-10 font-bold"
              />
            </div>

            <p className="text-[10px] opacity-50 italic text-center">Use mouse or touch screen. Signature background is removed automatically when saved.</p>

            <div className="flex gap-3">
              <button 
                onClick={() => {
                  const canvas = drawCanvasRef.current;
                  if (canvas) {
                    const ctx = canvas.getContext('2d');
                    ctx?.clearRect(0, 0, canvas.width, canvas.height);
                  }
                }}
                className="w-full py-2.5 rounded-xl border text-xs font-semibold uppercase tracking-wider"
              >
                Clear Pad
              </button>
              <button 
                onClick={saveDrawnSignature}
                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold uppercase tracking-wider"
              >
                Save Ink
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Custom Deletion Confirmation Modal */}
      {projectToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-2xl border p-6 space-y-4 ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800 text-[#FBF9F6]' : 'bg-white border-zinc-200 text-[#1A1A1A]'}`}>
            <div className="flex items-center gap-3 text-rose-500">
              <AlertCircle className="w-6 h-6" />
              <h3 className="font-serif text-lg font-bold">Delete Batch?</h3>
            </div>
            
            <p className="text-xs opacity-75 leading-relaxed">
              Are you sure you want to permanently delete the batch <strong className="font-semibold">"{projectToDelete.name}"</strong> containing {projectToDelete.names.length} certificates? This action is irreversible.
            </p>

            <div className="flex gap-3 pt-2">
              <button 
                onClick={() => setProjectToDelete(null)}
                className="w-full py-2.5 rounded-xl border text-xs font-semibold uppercase tracking-wider hover:bg-zinc-50 dark:hover:bg-zinc-850"
              >
                Cancel
              </button>
              <button 
                onClick={async () => {
                  try {
                    await deleteProject(projectToDelete.id);
                    await loadWorkspaceProjects();
                    // Safely close details view if we just deleted the active project
                    if (selectedWorkspaceProject && selectedWorkspaceProject.id === projectToDelete.id) {
                      setSelectedWorkspaceProject(null);
                    }
                    showToast(`Batch "${projectToDelete.name}" was deleted successfully.`, "info");
                  } catch (err) {
                    console.error('Failed to delete batch:', err);
                    showToast('Failed to delete batch. Please try again.', "error");
                  } finally {
                    setProjectToDelete(null);
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold uppercase tracking-wider"
              >
                Delete Batch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Premium Custom Toast Banner Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce">
          <div className={`px-5 py-4 rounded-xl shadow-2xl flex items-center gap-3 border text-xs font-semibold tracking-wide ${
            toast.type === 'error' 
              ? 'bg-rose-50 dark:bg-rose-950/80 border-rose-500/20 text-rose-700 dark:text-rose-300' 
              : toast.type === 'info'
              ? 'bg-sky-50 dark:bg-sky-950/80 border-sky-500/20 text-sky-700 dark:text-sky-300'
              : 'bg-emerald-50 dark:bg-emerald-950/80 border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
          }`}>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Google Drive Upload Prompts Folder Modal */}
      {isDriveUploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-2xl border p-6 space-y-5 ${theme === 'dark' ? 'bg-zinc-900 border-zinc-800 text-[#FBF9F6]' : 'bg-white border-zinc-200 text-[#1A1A1A]'}`}>
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <Cloud className="w-6 h-6 animate-float" />
              <h3 className="font-serif text-lg font-bold">Upload to Google Drive</h3>
            </div>
            
            {isUploadingToDrive ? (
              <div className="space-y-4 py-2">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="truncate max-w-[180px]">{driveUploadStatus}</span>
                  <span className="font-mono">{driveUploadProgress}%</span>
                </div>
                <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-amber-600 h-full rounded-full transition-all duration-300"
                    style={{ width: `${driveUploadProgress}%` }}
                  />
                </div>
                <p className="text-[10px] opacity-50 italic text-center">Uploading and packing certificates securely inside the Cloud directory. Please keep this browser window open.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs opacity-75 leading-relaxed">
                  Enter a name for the Google Drive folder. If a folder with this name already exists, the certificates will be securely saved directly into it.
                </p>

                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold tracking-wider opacity-60">Drive Folder Name</label>
                  <input 
                    type="text" 
                    value={driveUploadFolderName}
                    onChange={(e) => setDriveUploadFolderName(e.target.value)}
                    placeholder="e.g. My_Batch_Certificates"
                    className={`w-full px-4 py-2.5 border rounded-xl text-xs bg-transparent ${theme === 'dark' ? 'border-zinc-800 text-white' : 'border-zinc-200'}`}
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button 
                    onClick={() => setIsDriveUploadModalOpen(false)}
                    className="w-full py-2.5 rounded-xl border text-xs font-semibold uppercase tracking-wider hover:bg-zinc-50 dark:hover:bg-zinc-850"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleDriveUpload}
                    className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5"
                  >
                    Start Upload
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Styled Footer */}
      <footer className={`border-t py-12 mt-24 text-center ${theme === 'dark' ? 'border-zinc-800 bg-[#0E0F11]/50 text-zinc-500' : 'border-zinc-200 bg-[#F6F4F0] text-zinc-600'}`}>
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4 text-xs font-medium">
          <p>© 2026 C.G. Certificate Generator. All rights reserved.</p>
          <div className="flex gap-6">
            <a href="https://linkedin.com/in/paldpathak" target="_blank" rel="noreferrer" className="hover:opacity-100 transition-opacity">Developer Profile</a>
            <span>·</span>
            <span className="opacity-50">Handcrafted by Pal Pathak</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
