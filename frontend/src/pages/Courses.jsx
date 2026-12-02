import { useState } from 'react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import { BOOK_CATEGORIES, TECHNICAL_PDF_BOOKS } from '../data/technicalPdfBooks';
import { User, Search, ArrowRight, Compass, FileText, ExternalLink, BookOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const mockCourses = [
  {
    id: 1,
    code: 'MATH 301',
    title: 'Calculus III & Multivariable Analysis',
    faculty: 'Dr. Sarah Jenkins',
    progress: 85,
    lectures: 30,
    resources: 14,
    syllabus: [
      'Vectors, Dot & Cross Products, and 3D Geometry',
      'Partial Derivatives, Gradients, and Directional Derivatives',
      'Multiple Integrals in Cylindrical & Spherical Coordinates',
      'Line Integrals, Green’s Theorem, and Stokes’ Theorem',
    ],
  },
  {
    id: 2,
    code: 'CS 202',
    title: 'Data Structures & Algorithms',
    faculty: 'Prof. Michael Robert',
    progress: 92,
    lectures: 32,
    resources: 18,
    syllabus: [
      'Asymptotic Analysis, Recurrences & Amortized Complexity',
      'Linked Lists, Stacks, Queues, Hash Tables & Skiplists',
      'Balanced Search Trees (AVL, Red-Black), Heaps & Union-Find',
      'Graph Traversal, Shortest Paths, Dynamic Programming & Greedy Algorithms',
    ],
  },
  {
    id: 3,
    code: 'AI 401',
    title: 'Artificial Intelligence & Neural Networks',
    faculty: 'Dr. Robert Chen',
    progress: 78,
    lectures: 26,
    resources: 12,
    syllabus: [
      'Linear Algebra, Probability & Optimization for ML',
      'Supervised Learning: Regression, SVMs & Decision Trees',
      'Deep Neural Networks, Backpropagation & CNN Architectures',
      'Sequence Models, Attention Mechanisms & Transformers',
    ],
  },
  {
    id: 4,
    code: 'CS 305',
    title: 'Database Management Systems',
    faculty: 'Prof. Amanda Miller',
    progress: 90,
    lectures: 30,
    resources: 15,
    syllabus: [
      'ER Modeling, Relational Algebra & SQL Querying',
      'Normalization (1NF–BCNF) & Relational Schema Design',
      'B-Tree Indexing, Query Optimization & Storage Engines',
      'ACID Transactions, Concurrency Control, OS & Networking Foundations',
    ],
  },
  {
    id: 5,
    code: 'PHY 202L',
    title: 'Physics II Experimental Lab',
    faculty: 'Dr. David Vance',
    progress: 100,
    lectures: 15,
    resources: 8,
    syllabus: [
      'Electrostatics, Gauss’s Law & Electric Potential',
      'DC/AC Circuits, Capacitance & Kirchhoff’s Rules',
      'Magnetism, Faraday’s Law & Electromagnetic Induction',
      'Wave Optics, Interference & Experimental Error Analysis',
    ],
  },
];

const buildGooglePdfSearchUrl = (queryText) => {
  const clean = queryText?.trim() || 'computer science engineering technical book';
  return `https://www.google.com/search?q=${encodeURIComponent(`${clean} filetype:pdf`)}`;
};

const Courses = () => {
  const { isGuest } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeBookCategory, setActiveBookCategory] = useState('All Books');
  const [selectedCourse, setSelectedCourse] = useState(null);

  const query = searchQuery.trim().toLowerCase();

  const filteredCourses = mockCourses.filter(
    (c) =>
      !query ||
      c.title.toLowerCase().includes(query) ||
      c.code.toLowerCase().includes(query) ||
      c.faculty.toLowerCase().includes(query)
  );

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

  const selectedCourseBooks = selectedCourse
    ? TECHNICAL_PDF_BOOKS.filter((b) => b.courseCode === selectedCourse.code)
    : [];

  return (
    <div className="p-4 sm:p-6 w-full space-y-6 max-w-7xl mx-auto">
      
      {/* Guest Mode Notice */}
      {isGuest && (
        <div className="p-4 rounded-xl border border-blue-600/30 bg-blue-50/50 dark:bg-blue-950/20 text-slate-800 dark:text-slate-200 text-xs sm:text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Guest Visitor Course Directory</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">You are exploring public university course syllabus, faculty directory, and technical PDF books.</p>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Academic Courses</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Syllabus, faculty information, progress, and technical reference books in PDF format.</p>
        </div>
        
        <div className="w-full sm:w-72">
          <Input 
            icon={Search} 
            placeholder="Search courses or PDF books..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Course Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCourses.map((course) => (
          <Card key={course.id} className="flex flex-col justify-between p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <Badge variant="blue">{course.code}</Badge>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{course.progress}% Completed</span>
              </div>

              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-3 leading-snug">
                {course.title}
              </h3>

              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-2">
                <User className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>{course.faculty}</span>
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              {/* Progress Bar */}
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div className="bg-blue-600 dark:bg-blue-500 h-full rounded-full" style={{ width: `${course.progress}%` }} />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{course.lectures} Lectures</span>
                <span>{course.resources} Resources</span>
              </div>

              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                icon={ArrowRight}
                onClick={() => setSelectedCourse(course)}
              >
                View Course Syllabus
              </Button>
            </div>
          </Card>
        ))}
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

      {/* Course Syllabus & Recommended PDF Books Modal */}
      {selectedCourse && (
        <Modal
          isOpen={!!selectedCourse}
          onClose={() => setSelectedCourse(null)}
          title={`${selectedCourse.code} — ${selectedCourse.title}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-slate-900 dark:text-white">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-100 dark:border-slate-800 pb-3">
              <span>Faculty: <strong>{selectedCourse.faculty}</strong></span>
              <span>Lectures: <strong>{selectedCourse.lectures}</strong></span>
              <span>Progress: <strong>{selectedCourse.progress}%</strong></span>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Course Syllabus</span>
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-5">
                {selectedCourse.syllabus.map((topic, idx) => (
                  <li key={idx}>{topic}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Recommended Technical Books (PDF)</span>
              </h4>
              {selectedCourseBooks.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No local PDF books linked yet. Use Google PDF search below to find books for this course.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedCourseBooks.map((book) => (
                    <div
                      key={book.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {book.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {book.authors} • {book.format}
                        </p>
                      </div>
                      <a
                        href={book.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-blue-600 text-blue-600 dark:text-blue-400 text-xs font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/40 shrink-0"
                      >
                        <span>Open PDF</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-between items-center gap-2 pt-2">
              <a
                href={buildGooglePdfSearchUrl(selectedCourse.title)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <span>Search more PDF books on Google</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <Button variant="secondary" onClick={() => setSelectedCourse(null)}>Close</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Courses;
