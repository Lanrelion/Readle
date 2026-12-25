import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { checkFileSize } from '../utils/fileLimits';
import { CheckCircle, UploadSimple, Barcode } from '@phosphor-icons/react';
import { db } from '../services/db';
import ePub from 'epubjs';
import Navigation from '../components/Navigation';
import gsap from 'gsap';
import { loadPDF, getPDFMetadata } from '../services/pdfService';
import { ISBNScannerModal } from '../components/ISBNScannerModal';
import { syncLocalToCloud } from '../services/syncService';
import { supabase } from '../services/supabase';
import { TagInput } from '../components/TagInput';
import { recommendPatchForStatus } from '../utils/recommend';
import { dateCompletedForStatus } from '../utils/bookStatus';

export default function AddBook() {
  const navigate = useNavigate();
  const [entryMode, setEntryMode] = useState('manual');
  const [fileError, setFileError] = useState(null);
  const [fileNotice, setFileNotice] = useState(null);
  const [fileBlob, setFileBlob] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    isbn: '',
    type: 'physical',
    status: 'wantToRead',
    totalPages: '',
    cover: null
  });

  const [tags, setTags] = useState([]);

  const pageContainer = useRef(null);
  const fileInputRef = useRef(null);
  const coverInputRef = useRef(null);

  // Entrance GSAP animation
  useEffect(() => {
    if (!pageContainer.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(pageContainer.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }
      );
    });
    return () => ctx.revert();
  }, []);

  const handleScanCover = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsScanning(true);
    try {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      
      img.onload = async () => {
        URL.revokeObjectURL(objectUrl);
        
        // Compress image using canvas
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 1200;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        // Get compressed base64 JPEG
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);
        setFormData(prev => ({ ...prev, cover: compressedBase64 }));

        setIsScanning(false);
      };
      
      img.onerror = () => {
        alert("Failed to read image file.");
        setIsScanning(false);
      };
      
      img.src = objectUrl;
    } catch (error) {
      console.error(error);
      alert("Failed to process cover image.");
      setIsScanning(false);
    }
  };

  const handleBarcodeScan = async (isbn) => {
    setIsScannerOpen(false);
    setIsScanning(true);
    setFormData(prev => ({ ...prev, isbn }));

    try {
      const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
      const data = await res.json();
      const bookData = data[`ISBN:${isbn}`];
      if (bookData) {
        setFormData(prev => ({
          ...prev,
          title: bookData.title || prev.title,
          author: bookData.authors?.[0]?.name || prev.author,
          totalPages: bookData.number_of_pages || prev.totalPages,
          cover: bookData.cover?.large || bookData.cover?.medium || prev.cover
        }));
      } else {
        alert("Barcode scanned successfully, but no matching book was found in the OpenLibrary database.");
      }
    } catch (err) {
      console.error(err);
      alert("Failed to fetch book data from OpenLibrary.");
    }
    setIsScanning(false);
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setFileError(null);
    setFileNotice(null);

    const sizeCheck = checkFileSize(file);
    if (!sizeCheck.ok) {
      setFileError(sizeCheck.message);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (!sizeCheck.cloud) {
      setFileNotice(sizeCheck.message);
    }

    setIsLoading(true);
    try {
      const isPDFFile = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      
      if (isPDFFile) {
        const pdf = await loadPDF(file);
        const metadata = await getPDFMetadata(pdf);

        setFileBlob(file);
        setFormData(prev => ({
          ...prev,
          title: metadata.title && metadata.title !== 'Untitled PDF' ? metadata.title : file.name.replace(/\.[^/.]+$/, ""),
          author: metadata.author && metadata.author !== 'Unknown' ? metadata.author : 'Unknown Author',
          type: 'pdf',
          totalPages: metadata.numPages || ''
        }));
        setEntryMode('manual');
      } else {
        const book = ePub(file);
        const metadata = await book.loaded.metadata;
        
        let coverBase64 = null;
        try {
          const coverUrl = await book.coverUrl();
          if (coverUrl) {
            const response = await fetch(coverUrl);
            const blob = await response.blob();
            coverBase64 = await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result);
              reader.readAsDataURL(blob);
            });
            URL.revokeObjectURL(coverUrl);
          }
        } catch (err) {
          console.warn("Could not extract cover", err);
        }

        setFileBlob(file);
        setFormData(prev => ({
          ...prev,
          title: metadata.title || prev.title,
          author: metadata.creator || prev.author,
          type: 'ebook',
          cover: coverBase64
        }));
        setEntryMode('manual');
      }
    } catch (error) {
      alert("Failed to parse file. Please try again or enter manually.");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const newBook = {
        id: crypto.randomUUID(),
        title: formData.title,
        author: formData.author,
        isbn: formData.isbn,
        type: formData.type,
        status: formData.status,
        ...recommendPatchForStatus(formData.status),
        rating: null,
        recommended: false,
        recommendedAt: null,
        recommendedSyncedAt: null,
        recommendPrompted: false,
        cover: formData.cover,
        dateAdded: new Date().toISOString(),
        dateCompleted: dateCompletedForStatus(formData.status),
        metadata: { totalPages: parseInt(formData.totalPages) || null },
        progress: formData.status === 'completed'
          ? { type: 'pages', value: `${formData.totalPages || '?'}/${formData.totalPages || '?'}` }
          : { type: 'pages', value: `0/${formData.totalPages || '?'}` },
        fileBlob: fileBlob,
        updatedAt: new Date().toISOString(),
        tags: tags,
        synced: 0
      };
      
      await db.books.add(newBook);

      // Navigate immediately — the book is saved locally
      navigate('/');

      // Fire cloud sync in the background (non-blocking)
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          console.log('[AddBook] Syncing to cloud in background...');
          syncLocalToCloud()
            .then(result => {
              if (result.failed > 0) {
                console.warn('[AddBook] Some items failed to sync:', result);
              } else {
                console.log('[AddBook] Book synced to cloud successfully');
              }
            })
            .catch(err => console.warn('[AddBook] Background sync failed:', err));
        }
      });
    } catch (err) {
      alert("Error saving book: " + err.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-indigo/20 lg:pl-64 pb-28 lg:pb-12">
      {/* Shared Responsive Sidebar Nav */}
      <Navigation />

      {/* Main Sandbox */}
      <main ref={pageContainer} className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 lg:px-12 max-w-2xl w-full">
        
        {/* Literary Header */}
        <header className="flex flex-col gap-4 py-6 border-b border-foreground-tertiary/10 mb-8">
          <h1 className="text-5xl font-serif font-normal text-foreground leading-tight">Add Volume</h1>
          <p className="text-foreground-secondary font-sans text-base max-w-md">Catalog a new physical companion or upload a digital EPUB or PDF manuscript.</p>
        </header>

        {/* Sharp Editorial Segmented Mode Toggles */}
        <div className="mb-10 flex border border-foreground-tertiary/20 bg-background-secondary p-1 rounded-none">
          <button 
            type="button"
            onClick={() => setEntryMode('manual')}
            className={`flex-1 py-3 text-xs font-sans font-medium uppercase tracking-wider rounded-none transition-colors duration-300 ${
              entryMode === 'manual' 
                ? 'bg-indigo text-background font-semibold' 
                : 'text-foreground-secondary hover:text-foreground'
            }`}
          >
            Manual Entry
          </button>
          <button 
            type="button"
            onClick={() => setEntryMode('upload')}
            className={`flex-1 py-3 text-xs font-sans font-medium uppercase tracking-wider rounded-none transition-colors duration-300 ${
              entryMode === 'upload' 
                ? 'bg-indigo text-background font-semibold' 
                : 'text-foreground-secondary hover:text-foreground'
            }`}
          >
            Upload Manuscript
          </button>
        </div>

        {/* Notices and Errors */}
        {fileError && (
          <div className="mb-6 p-4 bg-vermillion/10 border border-vermillion/25 text-vermillion text-xs font-sans">
            {fileError}
          </div>
        )}
        {fileNotice && (
          <div className="mb-6 p-4 bg-moss/10 border border-moss/25 text-moss text-xs font-sans">
            {fileNotice}
          </div>
        )}

        {/* EPUB / PDF Drag & Drop Upload Frame */}
        {entryMode === 'upload' && (
          <div>
            <div 
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={(e) => {
                // Only fire if leaving the dropzone entirely, not a child element
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  setIsDragging(false);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                // Synthesise a file-change event and pass to handleFileUpload
                const file = e.dataTransfer.files[0];
                if (file) handleFileUpload({ target: { files: [file] } });
              }}
              className={`
                rounded-none border-2 border-dashed text-center transition-all duration-300 p-14 space-y-6
                ${isDragging
                  ? 'border-indigo bg-indigo/5 scale-[1.01]'
                  : 'border-foreground-tertiary/40 bg-background-secondary scale-100'
                }
              `}
            >
              <div className="mx-auto flex h-16 w-16 items-center justify-center bg-indigo/10 text-indigo rounded-none">
                <UploadSimple size={32} weight="thin" />
              </div>
              <h3 className="text-xl font-serif font-normal text-foreground">Upload Manuscript</h3>
              <p className="text-sm text-foreground-secondary max-w-sm mx-auto pointer-events-none">
                {isDragging
                  ? 'Release to add this book'
                  : 'Drop your EPUB or PDF here or click below to parse details automatically.'
                }
              </p>
              <input 
                type="file" 
                accept=".epub,.pdf"
                ref={fileInputRef}
                className="hidden"
                onChange={handleFileUpload}
              />
              <button 
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                className="inline-flex items-center justify-center rounded-none bg-indigo px-6 py-3.5 text-sm font-sans font-medium text-background hover:bg-clay transition duration-300 disabled:opacity-50"
              >
                {isLoading ? "Parsing Manuscript..." : "Select Manuscript"}
              </button>
            </div>
            <p className="text-xs text-foreground-tertiary mt-3 text-center">
              Only upload files you have the right to use. Your files stay private to your account.{' '}
              <Link to="/terms" className="underline hover:text-foreground">Terms</Link>
            </p>
          </div>
        )}

        {entryMode === 'manual' && (
          <form 
            onSubmit={handleSubmit} 
            className="space-y-6 rounded-none border border-foreground-tertiary/20 bg-background-secondary p-8"
          >
            {/* OCR / Cover Scan Banner */}
            <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-foreground-tertiary/30 bg-background/30 p-8 text-center space-y-4">
              {formData.cover ? (
                <div className="relative group">
                  <img src={formData.cover} alt="Cover Preview" className="h-44 w-32 rounded-none object-cover shadow-md border border-foreground-tertiary/20" />
                  <button 
                    type="button" 
                    onClick={() => coverInputRef.current?.click()} 
                    className="absolute inset-0 flex items-center justify-center bg-background/90 opacity-0 group-hover:opacity-100 transition-opacity rounded-none text-foreground text-xs font-sans font-medium backdrop-blur-sm"
                  >
                    Change Cover
                  </button>
                </div>
              ) : (
                <>
                  <div className="mx-auto flex h-14 w-14 items-center justify-center bg-moss/5 text-moss rounded-none">
                    <Barcode size={26} weight="thin" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-serif font-normal text-foreground">Scan Barcode</p>
                    <p className="text-xs text-foreground-tertiary font-sans max-w-xs">Scan the back barcode to auto-fill book details.</p>
                  </div>
                  <div className="flex justify-center gap-3 w-full">
                    <button 
                      type="button"
                      disabled={isScanning}
                      onClick={() => setIsScannerOpen(true)}
                      className="inline-flex items-center justify-center rounded-none border border-indigo/30 bg-indigo/5 px-6 py-2.5 text-xs font-sans font-medium text-indigo hover:bg-indigo hover:text-background transition duration-300 disabled:opacity-50"
                    >
                      Scan Barcode
                    </button>
                  </div>
                </>
              )}
              <input type="file" accept="image/*" capture="environment" ref={coverInputRef} className="hidden" onChange={handleScanCover} />
            </div>
            
            {/* Elegant Form Inputs */}
            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-xs font-accent uppercase tracking-widest text-foreground-tertiary">Title *</label>
                <input 
                  required 
                  type="text" 
                  name="title" 
                  value={formData.title} 
                  onChange={handleChange} 
                  className="w-full rounded-none border border-foreground-tertiary/20 bg-background px-4 py-3 text-sm font-serif outline-none transition duration-200 focus:border-indigo" 
                />
              </div>
              
              <div>
                <label className="mb-2 block text-xs font-accent uppercase tracking-widest text-foreground-tertiary">Author / Creator *</label>
                <input 
                  required 
                  type="text" 
                  name="author" 
                  value={formData.author} 
                  onChange={handleChange} 
                  className="w-full rounded-none border border-foreground-tertiary/20 bg-background px-4 py-3 text-sm font-sans outline-none transition duration-200 focus:border-indigo" 
                />
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="mb-2 block text-xs font-accent uppercase tracking-widest text-foreground-tertiary">ISBN (Optional)</label>
                  <input 
                    type="text" 
                    name="isbn" 
                    value={formData.isbn} 
                    onChange={handleChange} 
                    className="w-full rounded-none border border-foreground-tertiary/20 bg-background px-4 py-3 text-sm font-sans outline-none transition duration-200 focus:border-indigo" 
                  />
                </div>
                {!fileBlob && (
                  <div>
                    <label className="mb-2 block text-xs font-accent uppercase tracking-widest text-foreground-tertiary">Total Pages</label>
                    <input 
                      type="number" 
                      name="totalPages" 
                      value={formData.totalPages} 
                      onChange={handleChange} 
                      min="1" 
                      className="w-full rounded-none border border-foreground-tertiary/20 bg-background px-4 py-3 text-sm font-sans outline-none transition duration-200 focus:border-indigo" 
                    />
                  </div>
                )}
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-accent uppercase tracking-widest text-foreground-tertiary">Format</label>
                  <select 
                    name="type" 
                    value={formData.type} 
                    onChange={handleChange} 
                    className="w-full rounded-none border border-foreground-tertiary/20 bg-background pl-4 pr-10 py-3 text-sm font-sans outline-none transition duration-200 focus:border-indigo cursor-pointer appearance-none"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%238c857b'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E")`,
                      backgroundPosition: 'right 12px center',
                      backgroundRepeat: 'no-repeat',
                      backgroundSize: '16px',
                    }}
                  >
                    <option value="physical">Physical Companion</option>
                    <option value="ebook">Ebook (EPUB)</option>
                    <option value="pdf">PDF Document</option>
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-xs font-accent uppercase tracking-widest text-foreground-tertiary">Status</label>
                  <select 
                    name="status" 
                    value={formData.status} 
                    onChange={handleChange} 
                    className="w-full rounded-none border border-foreground-tertiary/20 bg-background pl-4 pr-10 py-3 text-sm font-sans outline-none transition duration-200 focus:border-indigo cursor-pointer appearance-none"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%238c857b'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E")`,
                      backgroundPosition: 'right 12px center',
                      backgroundRepeat: 'no-repeat',
                      backgroundSize: '16px',
                    }}
                  >
                    <option value="wantToRead">Want to Read</option>
                    <option value="reading">Currently Reading</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Categories / Tag Input */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-foreground">
                Categories
              </label>
              <TagInput tags={tags} onChange={setTags} />
            </div>

            {/* Save Button with custom Phosphor Icon */}
            <div className="flex justify-end pt-6 mt-6 border-t border-foreground-tertiary/10">
              <button 
                disabled={isLoading} 
                type="submit" 
                className="inline-flex items-center justify-center gap-2 rounded-none bg-indigo px-6 py-3.5 text-sm font-sans font-medium text-background hover:bg-clay transition duration-300 disabled:opacity-50"
              >
                <CheckCircle size={16} weight="thin" />
                {isLoading ? "Saving..." : "Catalog Book"}
              </button>
            </div>
          </form>
        )}
      </main>
      <ISBNScannerModal 
        isOpen={isScannerOpen} 
        onClose={() => setIsScannerOpen(false)} 
        onScan={handleBarcodeScan} 
      />
    </div>
  );
}
