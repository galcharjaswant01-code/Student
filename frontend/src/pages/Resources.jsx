import { useState, useRef, useEffect } from 'react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import Table from '../components/ui/Table';
import Modal from '../components/ui/Modal';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { FileText, Video, Download, Search, Star, Eye, Upload, X, FileCheck } from 'lucide-react';

const initialResources = [
  { id: 1, title: 'Calculus III Chapter 4 Notes', type: 'PDF Notes', course: 'Math 301', size: '2.4 MB', date: 'Aug 05, 2026', author: 'Dr. Sarah Jenkins', desc: 'Complete lecture summary including partial derivatives and multivariable integration formulas.', isFavorite: true },
  { id: 2, title: 'Data Structures Trees & Graphs Video', type: 'Video Lectures', course: 'CS 202', size: '145 MB', date: 'Aug 03, 2026', author: 'Prof. Michael Robert', desc: 'Detailed 45-minute recording on AVL tree rotation and graph traversal algorithms.', isFavorite: false },
  { id: 3, title: 'AI Neural Networks Cheat Sheet', type: 'Lab Guides', course: 'AI 401', size: '1.2 MB', date: 'Jul 28, 2026', author: 'Dr. Robert Chen', desc: 'Handy reference sheet covering backpropagation, activation functions, and loss metrics.', isFavorite: true },
  { id: 4, title: 'Database SQL Querying & Indexing Guide', type: 'PDF Notes', course: 'CS 305', size: '3.1 MB', date: 'Jul 25, 2026', author: 'Prof. Amanda Miller', desc: 'Comprehensive tutorial on B-Tree indexing, JOIN optimizations, and SQL transactions.', isFavorite: false },
  { id: 5, title: 'Physics II Mid-Term Past Paper 2025', type: 'Past Papers', course: 'PHY 202L', size: '4.5 MB', date: 'Jul 20, 2026', author: 'Academic Dept', desc: 'Previous year examination paper with verified answer keys and scoring rubric.', isFavorite: false },
];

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

const Resources = () => {
  const { currentUser, isGuest } = useAuth();
  const [resources, setResources] = useState(initialResources);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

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

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token || token === 'demo-access-token' || isGuest) return;

    let cancelled = false;
    api.get('/resources/')
      .then(({ data }) => {
        if (cancelled) return;
        const items = Array.isArray(data) ? data : (data?.results || []);
        if (items.length > 0) {
          const mapped = items.map((item) => ({
            id: item.id,
            title: item.title,
            type: mapBackendTypeToCategory(item.resource_type),
            course: item.course_code || 'General',
            size: item.file_size ? formatFileSize(item.file_size) : 'File',
            date: item.created_at ? new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }) : 'Uploaded',
            author: item.uploaded_by_name || 'Contributor',
            desc: item.description || 'Uploaded study material.',
            isFavorite: !!item.is_bookmarked,
            fileUrl: item.file || item.url || null,
            fileName: item.file ? item.file.split('/').pop() : item.title,
            isBackend: true,
          }));
          setResources([...mapped, ...initialResources]);
        }
      })
      .catch(() => {
        // Keep local resources when backend is unreachable or unauthenticated
      });

    return () => {
      cancelled = true;
    };
  }, [isGuest]);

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
    setResources(prev => prev.map(r => r.id === id ? { ...r, isFavorite: !r.isFavorite } : r));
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

    const resolvedTitle = newTitle.trim() || selectedFile.name.replace(/\.[^/.]+$/, '');
    const localObjectUrl = URL.createObjectURL(selectedFile);
    objectUrlsRef.current.push(localObjectUrl);

    const newRes = {
      id: Date.now(),
      title: resolvedTitle,
      type: newType,
      course: newCourse.trim() || 'CS 101',
      size: formatFileSize(selectedFile.size),
      date: 'Just now',
      author: currentUser?.displayName || currentUser?.email || 'Student Contributor',
      desc: newDesc.trim() || `Uploaded file: ${selectedFile.name}`,
      isFavorite: false,
      fileUrl: localObjectUrl,
      fileName: selectedFile.name,
      mimeType: selectedFile.type,
    };

    const token = localStorage.getItem('access_token');
    if (token && token !== 'demo-access-token' && !isGuest) {
      setIsUploading(true);
      try {
        const formData = new FormData();
        formData.append('title', resolvedTitle);
        formData.append('description', newRes.desc);
        formData.append('resource_type', mapCategoryToBackendType(newType));
        formData.append('file', selectedFile);
        formData.append('is_public', 'true');
        const { data } = await api.post('/resources/', formData);
        if (data?.id) {
          newRes.id = data.id;
          newRes.isBackend = true;
          if (data.file) {
            newRes.fileUrl = data.file;
          }
        }
      } catch {
        // Fall back to local session upload when backend rejects or is unavailable
      } finally {
        setIsUploading(false);
      }
    }

    setResources((prev) => [newRes, ...prev]);
    handleCloseUpload();
  };

  const filteredResources = resources.filter(item => {
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) || item.course.toLowerCase().includes(searchQuery.toLowerCase());
    let matchesCategory = true;
    if (activeCategory === 'Favorites') matchesCategory = item.isFavorite;
    else if (activeCategory !== 'All') matchesCategory = item.type === activeCategory;
    return matchesSearch && matchesCategory;
  });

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
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Access notes, lecture recordings, lab guides, past exam papers, and study materials.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <Button variant="primary" icon={Upload} onClick={() => setIsUploadOpen(true)}>
            Upload Resource
          </Button>
        </div>
      </div>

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
      <Card title="Course Study Files" subtitle={`Showing ${filteredResources.length} resources`}>
        <Table headers={['Resource Title', 'Category', 'Course Code', 'File Size', 'Upload Date', 'Actions']}>
          {filteredResources.map((item) => (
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
              </td>
            </tr>
          ))}
        </Table>
      </Card>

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
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setSelectedDoc(null)}>Close</Button>
              <Button variant="primary" icon={Download} onClick={() => handleDownload(selectedDoc)}>Download File</Button>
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

export default Resources;
