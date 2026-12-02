import { useState, useRef, useEffect, useCallback } from 'react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import Table from '../components/ui/Table';
import Modal from '../components/ui/Modal';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  FREECODECAMP_CE_PLAYLISTS,
  FREECODECAMP_CHANNEL_URL,
  PLAYLIST_CATEGORIES,
} from '../data/freecodecampPlaylists';
import {
  FileText, Video, Download, Search, Star, Eye, Upload, X, FileCheck, Trash2,
  PlayCircle, ExternalLink, Clock,
} from 'lucide-react';

const MAX_LOCAL_PERSIST_BYTES = 2 * 1024 * 1024; // 2 MB for localStorage DataURL persistence

const formatFileSize = (bytes) => {
  if (!bytes || Number.isNaN(bytes)) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
};

const inferCategoryFromFile = (file) => {
  if (!file) return 'PDF Notes';
  if (file.type?.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name)) {
    return 'Video Lectures';
  }
  return 'PDF Notes';
};

const mapCategoryToBackendType = (category) => {
  switch (category) {
    case 'Video Lectures':
      return 'video';
    case 'Lab Guides':
      return 'document';
    case 'PDF Notes':
    case 'Past Papers':
    default:
      return 'pdf';
  }
};

const mapBackendTypeToCategory = (resourceType) => {
  switch (resourceType) {
    case 'video':
      return 'Video Lectures';
    case 'document':
      return 'Lab Guides';
    case 'pdf':
    default:
      return 'PDF Notes';
  }
};

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

const getStorageKey = (uid) => `studenthub_resources_${uid || 'guest'}`;

const loadStoredResources = (storageKey) => {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveStoredResources = (storageKey, items) => {
  // Persist local (non-backend) resources; omit ephemeral blob: URLs so reload doesn't break
  const serializable = items
    .filter((item) => !item.isBackend)
    .map((item) => ({
      ...item,
      fileUrl: item.fileUrl && item.fileUrl.startsWith('blob:') ? null : item.fileUrl,
    }));

  try {
    localStorage.setItem(storageKey, JSON.stringify(serializable));
  } catch {
    // If quota exceeded due to large data URL, fall back to storing metadata without data URLs
    try {
      const metadataOnly = serializable.map((item) => ({
        ...item,
        fileUrl: item.fileUrl && item.fileUrl.startsWith('data:') ? null : item.fileUrl,
      }));
      localStorage.setItem(storageKey, JSON.stringify(metadataOnly));
    } catch {
      // Ignore storage quota errors
    }
  }
};

const ResourcesContent = ({ currentUser, isGuest, storageKey }) => {
  const [resources, setResources] = useState(() => loadStoredResources(storageKey));
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activePlaylist, setActivePlaylist] = useState('All Playlists');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [actionError, setActionError] = useState('');

  // New upload state
  const [newTitle, setNewTitle] = useState('');
  const [newCourse, setNewCourse] = useState('');
  const [newType, setNewType] = useState('PDF Notes');
  const [newDesc, setNewDesc] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const fileInputRef = useRef(null);
  const objectUrlsRef = useRef([]);

  const updateLocalStorage = useCallback(
    (nextResources) => {
      saveStoredResources(storageKey, nextResources);
    },
    [storageKey]
  );

  // Sync from backend when authenticated with Django JWT
  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token || token === 'demo-access-token' || isGuest) return;

    let cancelled = false;
    api.get('/resources/')
      .then(({ data }) => {
        if (cancelled) return;
        const items = Array.isArray(data) ? data : (data?.results || []);
        const mapped = items.map((item) => {
          const tags = Array.isArray(item.tags) ? item.tags : [];
          return {
            id: item.id,
            title: item.title,
            type: tags[1] || mapBackendTypeToCategory(item.resource_type),
            course: item.course_code || tags[0] || 'General',
            size: item.file_size ? formatFileSize(item.file_size) : 'File',
            date: item.created_at
              ? new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
              : 'Uploaded',
            author: item.uploaded_by_name || currentUser?.displayName || 'Student',
            desc: item.description || 'Uploaded study material.',
            isFavorite: !!item.is_bookmarked,
            fileUrl: item.file || item.url || null,
            fileName: item.file ? decodeURIComponent(item.file.split('/').pop()) : item.title,
            isBackend: true,
          };
        });

        setResources((prev) => {
          const localOnly = prev.filter((r) => !r.isBackend);
          const backendIds = new Set(mapped.map((m) => m.id));
          return [...mapped, ...localOnly.filter((l) => !backendIds.has(l.id))];
        });
      })
      .catch(() => {
        // Keep local resources when backend is unreachable or unauthenticated
      });

    return () => {
      cancelled = true;
    };
  }, [isGuest, currentUser]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const resetUploadForm = () => {
    setNewTitle('');
    setNewCourse('');
    setNewType('PDF Notes');
    setNewDesc('');
    setSelectedFile(null);
    setUploadError('');
    setIsDragging(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCloseUpload = () => {
    resetUploadForm();
    setIsUploadOpen(false);
  };

  const applySelectedFile = (file) => {
    if (!file) return;
    setSelectedFile(file);
    setUploadError('');
    if (!newTitle.trim()) {
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
      setNewTitle(nameWithoutExt);
    }
    setNewType(inferCategoryFromFile(file));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      applySelectedFile(file);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      applySelectedFile(file);
    }
  };

  const handleToggleFavorite = (id) => {
    setResources((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, isFavorite: !r.isFavorite } : r));
      updateLocalStorage(next);
      return next;
    });
  };

  const handleDeleteResource = async (item) => {
    setActionError('');
    if (item.isBackend) {
      try {
        await api.delete(`/resources/${item.id}/`);
      } catch {
        setActionError('You can only delete resources you uploaded.');
        return;
      }
    }

    if (item.fileUrl && item.fileUrl.startsWith('blob:')) {
      URL.revokeObjectURL(item.fileUrl);
    }
    if (selectedDoc?.id === item.id) {
      setSelectedDoc(null);
    }

    setResources((prev) => {
      const next = prev.filter((r) => r.id !== item.id);
      updateLocalStorage(next);
      return next;
    });
  };

  const handleClearAllResources = async () => {
    setActionError('');
    const backendItems = resources.filter((r) => r.isBackend);
    const deletedIds = new Set();

    if (backendItems.length > 0) {
      await Promise.all(
        backendItems.map(async (item) => {
          try {
            await api.delete(`/resources/${item.id}/`);
            deletedIds.add(item.id);
          } catch {
            // Skip items owned by other users
          }
        })
      );
    }

    resources.forEach((item) => {
      if ((!item.isBackend || deletedIds.has(item.id)) && item.fileUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(item.fileUrl);
      }
    });

    setSelectedDoc(null);
    setResources((prev) => {
      const remaining = prev.filter((r) => r.isBackend && !deletedIds.has(r.id));
      updateLocalStorage(remaining);
      return remaining;
    });

    if (backendItems.length > deletedIds.size) {
      setActionError('Removed all your resources. Resources uploaded by other users were kept.');
    }
  };

  const handleDownload = (item) => {
    if (item.fileUrl) {
      const link = document.createElement('a');
      link.href = item.fileUrl;
      link.download = item.fileName || item.title;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      if (item.isBackend) {
        api.post(`/resources/${item.id}/download/`, {}).catch(() => {});
      }
      return;
    }

    const summaryContent = [
      `Title: ${item.title}`,
      `Category: ${item.type}`,
      `Course: ${item.course}`,
      `Author: ${item.author}`,
      `Date: ${item.date}`,
      '',
      item.desc || 'Study resource summary.',
    ].join('\n');
    const blob = new Blob([summaryContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${item.title.replace(/[^a-z0-9_\-\s]/gi, '').trim() || 'resource'}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Please choose a file to upload.');
      return;
    }

    setActionError('');
    setIsUploading(true);

    const resolvedTitle = newTitle.trim() || selectedFile.name.replace(/\.[^/.]+$/, '');
    const resolvedCourse = newCourse.trim() || 'CS 101';

    let localFileUrl = null;
    if (selectedFile.size <= MAX_LOCAL_PERSIST_BYTES) {
      try {
        localFileUrl = await readFileAsDataUrl(selectedFile);
      } catch {
        localFileUrl = null;
      }
    }
    if (!localFileUrl) {
      localFileUrl = URL.createObjectURL(selectedFile);
      objectUrlsRef.current.push(localFileUrl);
    }

    const newRes = {
      id: Date.now(),
      title: resolvedTitle,
      type: newType,
      course: resolvedCourse,
      size: formatFileSize(selectedFile.size),
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      author: currentUser?.displayName || currentUser?.email || 'Student Contributor',
      desc: newDesc.trim() || `Uploaded file: ${selectedFile.name}`,
      isFavorite: false,
      fileUrl: localFileUrl,
      fileName: selectedFile.name,
      mimeType: selectedFile.type,
    };

    const token = localStorage.getItem('access_token');
    if (token && token !== 'demo-access-token' && !isGuest) {
      try {
        const formData = new FormData();
        formData.append('title', resolvedTitle);
        formData.append('description', newRes.desc);
        formData.append('resource_type', mapCategoryToBackendType(newType));
        formData.append('file', selectedFile);
        formData.append('is_public', 'true');
        formData.append('tags', JSON.stringify([resolvedCourse, newType]));
        const { data } = await api.post('/resources/', formData);
        if (data?.id) {
          newRes.id = data.id;
          newRes.isBackend = true;
          if (data.file) {
            newRes.fileUrl = data.file;
          }
        }
      } catch {
        // Fall back to local persistent storage when backend rejects or is unavailable
      }
    }

    setIsUploading(false);
    setResources((prev) => {
      const next = [newRes, ...prev];
      updateLocalStorage(next);
      return next;
    });
    setActiveCategory('All');
    setSearchQuery('');
    handleCloseUpload();
  };

  const filteredResources = resources.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.course.toLowerCase().includes(searchQuery.toLowerCase());
    let matchesCategory = true;
    if (activeCategory === 'Favorites') matchesCategory = item.isFavorite;
    else if (activeCategory !== 'All') matchesCategory = item.type === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const filteredVideoLectures = FREECODECAMP_CE_PLAYLISTS.filter((lec) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      lec.title.toLowerCase().includes(q) ||
      lec.courseCode.toLowerCase().includes(q) ||
      lec.playlist.toLowerCase().includes(q) ||
      lec.desc.toLowerCase().includes(q);
    const matchesPlaylist =
      activePlaylist === 'All Playlists' || lec.playlist === activePlaylist;
    return matchesSearch && matchesPlaylist;
  });

  const showStudyFilesCard =
    activeCategory !== 'Video Lectures' || filteredResources.length > 0;
  const showVideoLecturesSection =
    activeCategory === 'All' || activeCategory === 'Video Lectures';

  const renderFilePreview = (doc) => {
    const isPdf = doc.mimeType === 'application/pdf' || /\.pdf$/i.test(doc.fileName || '');
    const isImage = doc.mimeType?.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(doc.fileName || '');
    const isVideo = doc.mimeType?.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(doc.fileName || '');

    if (doc.fileUrl && isPdf) {
      return (
        <iframe
          src={doc.fileUrl}
          title={doc.title}
          className="w-full h-80 rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
        />
      );
    }

    if (doc.fileUrl && isImage) {
      return (
        <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex justify-center">
          <img src={doc.fileUrl} alt={doc.title} className="max-h-72 rounded-md object-contain" />
        </div>
      );
    }

    if (doc.fileUrl && isVideo) {
      return (
        <video
          src={doc.fileUrl}
          controls
          className="w-full max-h-72 rounded-lg bg-black border border-slate-200 dark:border-slate-800"
        />
      );
    }

    return (
      <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center space-y-2">
        <FileText className="w-8 h-8 text-blue-600 dark:text-blue-400 mx-auto" />
        <p className="text-xs font-bold">{doc.fileName || doc.title}</p>
        <p className="text-[11px] text-slate-400">Ready for instant download</p>
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-6 w-full space-y-6 max-w-7xl mx-auto">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Academic Resource Vault</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Upload and manage your own notes, lecture recordings, lab guides, and study files.</p>
        </div>
        
        <div className="flex items-center gap-2.5">
          {resources.length > 0 && (
            <Button variant="secondary" icon={Trash2} onClick={handleClearAllResources}>
              Remove All
            </Button>
          )}
          <Button variant="primary" icon={Upload} onClick={() => setIsUploadOpen(true)}>
            Upload Resource
          </Button>
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} className="p-0.5 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {['All', 'PDF Notes', 'Video Lectures', 'Lab Guides', 'Past Papers', 'Favorites'].map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${activeCategory === cat ? 'border border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 bg-transparent' : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'}`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-64">
          <Input 
            icon={Search} 
            placeholder="Search notes or course..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Main Table View */}
      {showStudyFilesCard && (
        <Card title="Course Study Files" subtitle={`Showing ${filteredResources.length} resources`}>
          <Table headers={['Resource Title', 'Category', 'Course Code', 'File Size', 'Upload Date', 'Actions']}>
            {filteredResources.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center">
                  <div className="max-w-sm mx-auto space-y-2.5">
                    <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {resources.length === 0 ? 'No resources uploaded yet' : 'No matching resources found'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {resources.length === 0
                        ? 'Add your own study files, PDF notes, lecture videos, or past papers using Upload Resource.'
                        : 'Try clearing your search or selecting the All tab.'}
                    </p>
                    <div className="pt-1">
                      {resources.length === 0 ? (
                        <Button variant="primary" size="sm" icon={Upload} onClick={() => setIsUploadOpen(true)}>
                          Upload Resource
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setActiveCategory('All');
                            setSearchQuery('');
                          }}
                        >
                          Reset Filters
                        </Button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              filteredResources.map((item) => (
                <tr key={item.id} className="hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors">
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white flex items-center gap-2.5">
                    <button onClick={() => handleToggleFavorite(item.id)} className="text-slate-400 hover:text-blue-600">
                      <Star className={`w-4 h-4 ${item.isFavorite ? 'fill-blue-600 text-blue-600' : ''}`} />
                    </button>
                    {item.type === 'Video Lectures' ? (
                      <Video className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    )}
                    <span>{item.title}</span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="blue">{item.type}</Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{item.course}</td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs">{item.size}</td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs">{item.date}</td>
                  <td className="px-4 py-3 flex items-center gap-2">
                    <Button variant="secondary" size="sm" icon={Eye} onClick={() => setSelectedDoc(item)}>
                      Preview
                    </Button>
                    <Button variant="primary" size="sm" icon={Download} onClick={() => handleDownload(item)}>
                      Download
                    </Button>
                    <Button variant="secondary" size="sm" icon={Trash2} onClick={() => handleDeleteResource(item)} title="Delete resource">
                      Delete
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </Table>
        </Card>
      )}

      {/* freeCodeCamp.org Computer Engineering Video Lectures */}
      {showVideoLecturesSection && (
        <Card
          title="Video Lectures — freeCodeCamp.org"
          subtitle={`Computer Engineering playlists & full courses (${filteredVideoLectures.length} lectures)`}
          action={
            <a
              href={FREECODECAMP_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              <span>freeCodeCamp.org Playlists</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          }
        >
          <div className="space-y-4">
            {/* Playlist Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {PLAYLIST_CATEGORIES.map((playlist) => (
                <button
                  key={playlist}
                  type="button"
                  onClick={() => setActivePlaylist(playlist)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    activePlaylist === playlist
                      ? 'border border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50/60 dark:bg-blue-950/30'
                      : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  {playlist}
                </button>
              ))}
            </div>

            {filteredVideoLectures.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Video className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  No matching video lectures found
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Try clearing your search or selecting All Playlists.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setActivePlaylist('All Playlists');
                    setSearchQuery('');
                  }}
                >
                  Reset Video Filters
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredVideoLectures.map((lecture) => (
                  <div
                    key={lecture.id}
                    className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between hover:border-blue-500/60 transition-colors"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelectedVideo(lecture)}
                        className="relative w-full aspect-video bg-slate-900 overflow-hidden block cursor-pointer"
                      >
                        <img
                          src={`https://i.ytimg.com/vi/${lecture.videoId}/hqdefault.jpg`}
                          alt={lecture.title}
                          loading="lazy"
                          className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-slate-950/35 group-hover:bg-slate-950/20 transition-colors flex items-center justify-center">
                          <div className="w-11 h-11 rounded-full bg-blue-600/90 text-white flex items-center justify-center shadow-md">
                            <PlayCircle className="w-6 h-6" />
                          </div>
                        </div>
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-slate-950/80 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {lecture.duration}
                        </span>
                      </button>

                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="blue">{lecture.playlist}</Badge>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {lecture.courseCode}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                          {lecture.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {lecture.desc}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {lecture.channel}
                      </span>
                      <div className="flex items-center gap-2">
                        <a
                          href={`https://www.youtube.com/watch?v=${lecture.videoId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                        >
                          <span>YouTube</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <Button
                          variant="primary"
                          size="sm"
                          icon={PlayCircle}
                          onClick={() => setSelectedVideo(lecture)}
                        >
                          Watch
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}

      {/* YouTube Lecture Player Modal */}
      {selectedVideo && (
        <Modal
          isOpen={!!selectedVideo}
          onClose={() => setSelectedVideo(null)}
          title={selectedVideo.title}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-4 text-slate-900 dark:text-white">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-100 dark:border-slate-800 pb-3">
              <span>Channel: <strong>{selectedVideo.channel}</strong></span>
              <span>Playlist: <strong>{selectedVideo.playlist}</strong></span>
              <span>Course: <strong>{selectedVideo.courseCode}</strong></span>
              <span>Duration: <strong>{selectedVideo.duration}</strong></span>
            </div>
            <div className="w-full aspect-video rounded-lg overflow-hidden bg-black border border-slate-200 dark:border-slate-800">
              <iframe
                src={`https://www.youtube.com/embed/${selectedVideo.videoId}?autoplay=1`}
                title={selectedVideo.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedVideo.desc}
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" onClick={() => setSelectedVideo(null)}>Close</Button>
              <a
                href={`https://www.youtube.com/watch?v=${selectedVideo.videoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-blue-600 text-blue-600 dark:text-blue-400 text-sm font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/40"
              >
                <span>Open on YouTube</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </Modal>
      )}

      {/* Document Preview Modal */}
      {selectedDoc && (
        <Modal isOpen={!!selectedDoc} onClose={() => setSelectedDoc(null)} title={selectedDoc.title}>
          <div className="space-y-4 text-slate-900 dark:text-white">
            <div className="flex items-center justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-3">
              <span>Author: <strong>{selectedDoc.author}</strong></span>
              <span>Course: <strong>{selectedDoc.course}</strong></span>
              <span>Size: <strong>{selectedDoc.size}</strong></span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
              {selectedDoc.desc}
            </p>
            {renderFilePreview(selectedDoc)}
            <div className="flex justify-between gap-2 pt-2">
              <Button variant="secondary" icon={Trash2} onClick={() => handleDeleteResource(selectedDoc)}>
                Delete
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => setSelectedDoc(null)}>Close</Button>
                <Button variant="primary" icon={Download} onClick={() => handleDownload(selectedDoc)}>Download File</Button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Upload Resource Modal */}
      {isUploadOpen && (
        <Modal isOpen={isUploadOpen} onClose={handleCloseUpload} title="Upload Study Resource">
          <form onSubmit={handleUploadSubmit} className="space-y-4">
            {/* File Selection Dropzone */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Select File <span className="text-red-500">*</span>
              </label>
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Choose resource file"
              />
              {!selectedFile ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors ${
                    isDragging
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-slate-300 dark:border-slate-700 hover:border-blue-500 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Upload className="w-7 h-7 text-blue-600 dark:text-blue-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Click to choose a file or drag and drop here
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    PDF, Word, Slides, Videos, Images, Code, or ZIP files
                  </p>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    title="Remove file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              {uploadError && (
                <p className="text-xs text-red-600 dark:text-red-400 font-medium mt-1.5">{uploadError}</p>
              )}
            </div>

            <Input 
              label="Resource Title" 
              required 
              placeholder="e.g. Calculus Chapter 5 Revision Sheet" 
              value={newTitle} 
              onChange={(e) => setNewTitle(e.target.value)} 
            />
            <Input 
              label="Course Code" 
              placeholder="e.g. CS 202" 
              value={newCourse} 
              onChange={(e) => setNewCourse(e.target.value)} 
            />
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Resource Category</label>
              <select 
                value={newType} 
                onChange={(e) => setNewType(e.target.value)}
                className="w-full py-2.5 px-3 rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              >
                <option value="PDF Notes">PDF Notes</option>
                <option value="Video Lectures">Video Lectures</option>
                <option value="Lab Guides">Lab Guides</option>
                <option value="Past Papers">Past Papers</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Description (Optional)</label>
              <textarea
                rows={2}
                placeholder="Brief summary of this study resource..."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={handleCloseUpload}>Cancel</Button>
              <Button type="submit" variant="primary" icon={Upload} disabled={isUploading}>
                {isUploading ? 'Uploading...' : 'Upload File'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

    </div>
  );
};

const Resources = () => {
  const { currentUser, isGuest } = useAuth();
  const storageKey = getStorageKey(currentUser?.uid);
  return <ResourcesContent key={storageKey} currentUser={currentUser} isGuest={isGuest} storageKey={storageKey} />;
};

export default Resources;
