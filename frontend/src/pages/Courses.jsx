import { useState } from 'react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import { BOOK_CATEGORIES, TECHNICAL_PDF_BOOKS } from '../data/technicalPdfBooks';
import { Search, Compass, FileText, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const buildGooglePdfSearchUrl = (queryText) => {
  const clean = queryText?.trim() || 'computer science engineering technical book';
  return `https://www.google.com/search?q=${encodeURIComponent(`${clean} filetype:pdf`)}`;
};

const Courses = () => {
  const { isGuest } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeBookCategory, setActiveBookCategory] = useState('All Books');

  const query = searchQuery.trim().toLowerCase();

  const filteredBooks = TECHNICAL_PDF_BOOKS.filter((book) => {
    const matchesCategory =
      activeBookCategory === 'All Books' || book.category === activeBookCategory;
    const matchesSearch =
      !query ||
      book.title.toLowerCase().includes(query) ||
      book.authors.toLowerCase().includes(query) ||
      book.courseCode.toLowerCase().includes(query) ||
      book.category.toLowerCase().includes(query) ||
      book.desc.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="p-4 sm:p-6 w-full space-y-6 max-w-7xl mx-auto">
      
      {/* Guest Mode Notice */}
      {isGuest && (
        <div className="p-4 rounded-xl border border-blue-600/30 bg-blue-50/50 dark:bg-blue-950/20 text-slate-800 dark:text-slate-200 text-xs sm:text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Guest Visitor Technical Library</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">You are exploring free open-access Computer Science &amp; Engineering technical books in PDF format.</p>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Technical Books &amp; Courses</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Open-access Computer Science &amp; Engineering technical reference books in PDF format.</p>
        </div>
        
        <div className="w-full sm:w-72">
          <Input 
            icon={Search} 
            placeholder="Search technical PDF books..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Technical Books (PDF Format) Section */}
      <Card
        title="Technical Books (PDF Format)"
        subtitle={`Free open-access Computer Science & Engineering PDF textbooks (${filteredBooks.length} books)`}
        action={
          <a
            href={buildGooglePdfSearchUrl(searchQuery)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            <span>Search Google PDF</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        }
      >
        <div className="space-y-4">
          {/* Book Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {BOOK_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActiveBookCategory(category)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeBookCategory === category
                    ? 'border border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50/60 dark:bg-blue-950/30'
                    : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          {filteredBooks.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <FileText className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                No matching technical PDF books found locally
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try resetting filters or search Google directly for PDF books on &ldquo;{searchQuery || 'Computer Engineering'}&rdquo;.
              </p>
              <div className="flex items-center justify-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setActiveBookCategory('All Books');
                    setSearchQuery('');
                  }}
                >
                  Reset Filters
                </Button>
                <a
                  href={buildGooglePdfSearchUrl(searchQuery)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-blue-600 text-blue-600 dark:text-blue-400 text-xs font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/40"
                >
                  <span>Search Google PDF</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredBooks.map((book) => (
                <div
                  key={book.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between space-y-3 hover:border-blue-500/60 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="blue">{book.courseCode}</Badge>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {book.format}
                      </span>
                    </div>

                    <div className="flex items-start gap-2 pt-1">
                      <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {book.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {book.authors}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                      {book.desc}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                      {book.category}
                    </span>
                    <a
                      href={book.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 text-xs font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/40 shrink-0"
                    >
                      <span>Open PDF</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

export default Courses;
