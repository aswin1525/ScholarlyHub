import React, { useState, useEffect, useCallback } from 'react';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useDebounce } from './hooks/useDebounce';
import { Paper, View } from './types';
import { searchPapersByInstitution, getSearchSuggestions } from './services/geminiService';
import { HomeIcon, StarIcon, HistoryIcon, SearchIcon, CloseIcon, BookOpenIcon, DownloadIcon } from './components/Icons';
import { ThemeToggle } from './components/ThemeToggle';
import { LoadingSpinner } from './components/LoadingSpinner';

const App: React.FC = () => {
  const [isDarkMode, setIsDarkMode] = useLocalStorage<boolean>('theme-dark-mode', true);
  const [currentView, setCurrentView] = useState<View>(View.Home);
  const [wishlist, setWishlist] = useLocalStorage<Paper[]>('wishlist', []);
  const [history, setHistory] = useLocalStorage<Paper[]>('history', []);
  
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const debouncedQuery = useDebounce(query, 500);

  const [searchResults, setSearchResults] = useState<Paper[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPaper, setSelectedPaper] = useState<Paper | null>(null);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    const fetchSuggestions = async () => {
      if (debouncedQuery.trim().length > 2) {
        const results = await getSearchSuggestions(debouncedQuery);
        setSuggestions(results);
      } else {
        setSuggestions([]);
      }
    };
    fetchSuggestions();
  }, [debouncedQuery]);

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  const handleSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) return;
    
    setQuery(searchQuery);
    setSuggestions([]);
    setIsLoading(true);
    setError(null);
    setSearchResults([]);
    setCurrentView(View.Home);

    try {
      const results = await searchPapersByInstitution(searchQuery);
      setSearchResults(results);
    } catch (err: any) {
      setError(err.message || 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const addToHistory = useCallback((paper: Paper) => {
    setHistory(prev => {
      const newHistory = prev.filter(p => p.id !== paper.id);
      return [paper, ...newHistory].slice(0, 50); // Keep history to 50 items
    });
  }, [setHistory]);

  const handleSelectPaper = (paper: Paper) => {
    setSelectedPaper(paper);
    addToHistory(paper);
  };
  
  const toggleWishlist = (paper: Paper) => {
    setWishlist(prev => {
      const isInWishlist = prev.some(p => p.id === paper.id);
      if (isInWishlist) {
        return prev.filter(p => p.id !== paper.id);
      } else {
        return [paper, ...prev];
      }
    });
  };

  const renderContent = () => {
    switch (currentView) {
      case View.Wishlist:
        return <PaperListView title="My Wishlist" papers={wishlist} onSelectPaper={handleSelectPaper} onToggleWishlist={toggleWishlist} wishlist={wishlist} />;
      case View.History:
        return <PaperListView title="Reading History" papers={history} onSelectPaper={handleSelectPaper} onToggleWishlist={toggleWishlist} wishlist={wishlist} />;
      case View.Home:
      default:
        return (
          <>
            <div className="w-full max-w-4xl mx-auto my-8">
              <SearchBar 
                query={query}
                setQuery={setQuery}
                onSearch={handleSearch}
                suggestions={suggestions}
                setSuggestions={setSuggestions}
              />
            </div>
            {isLoading && <LoadingSpinner />}
            {error && <p className="text-center text-red-500 mt-4">{error}</p>}
            {!isLoading && !error && searchResults.length > 0 && (
              <PaperListView title="Search Results" papers={searchResults} onSelectPaper={handleSelectPaper} onToggleWishlist={toggleWishlist} wishlist={wishlist} />
            )}
            {!isLoading && !error && searchResults.length === 0 && currentView === View.Home && (
                <div className="text-center text-gray-500 dark:text-gray-400 mt-12">
                    <SearchIcon className="w-16 h-16 mx-auto mb-4" />
                    <h2 className="text-2xl font-bold">Find Papers by Institution</h2>
                    <p className="mt-2 text-lg">Enter a university name to find recent publications.</p>
                </div>
            )}
          </>
        );
    }
  };

  return (
    <div className={`min-h-screen ${isDarkMode ? 'dark' : ''} bg-light-bg dark:bg-dark-bg text-light-text dark:text-dark-text font-sans transition-colors duration-300`}>
      <Navbar currentView={currentView} setCurrentView={setCurrentView} isDarkMode={isDarkMode} toggleTheme={toggleTheme} />
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {renderContent()}
      </main>
      {selectedPaper && (
        <PaperDetailModal paper={selectedPaper} onClose={() => setSelectedPaper(null)} onToggleWishlist={toggleWishlist} isWishlisted={wishlist.some(p => p.id === selectedPaper.id)} />
      )}
    </div>
  );
};

interface NavbarProps {
  currentView: View;
  setCurrentView: (view: View) => void;
  isDarkMode: boolean;
  toggleTheme: () => void;
}

const Navbar: React.FC<NavbarProps> = ({ currentView, setCurrentView, isDarkMode, toggleTheme }) => {
    const navItems = [
        { view: View.Home, icon: HomeIcon, label: "Home" },
        { view: View.Wishlist, icon: StarIcon, label: "Wishlist" },
        { view: View.History, icon: HistoryIcon, label: "History" },
    ];
  return (
    <header className="sticky top-0 z-50 bg-white/70 dark:bg-dark-bg/70 backdrop-blur-lg shadow-md dark:shadow-black/20">
      <nav className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
             <BookOpenIcon className="h-8 w-8 text-accent" />
            <h1 className="ml-3 text-2xl font-bold text-gray-800 dark:text-white">ScholarlyHub</h1>
          </div>
          <div className="flex items-center space-x-2 sm:space-x-4">
            {navItems.map(item => (
                <button
                    key={item.view}
                    onClick={() => setCurrentView(item.view)}
                    className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-all duration-300
                        ${currentView === item.view 
                            ? 'bg-accent text-white shadow-glow-light dark:shadow-glow-dark' 
                            : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                >
                    <item.icon className="h-5 w-5 mr-2" />
                    <span className="hidden sm:inline">{item.label}</span>
                </button>
            ))}
            <ThemeToggle isDarkMode={isDarkMode} toggleTheme={toggleTheme} />
          </div>
        </div>
      </nav>
    </header>
  );
};


interface SearchBarProps {
  query: string;
  setQuery: (query: string) => void;
  onSearch: (query: string) => void;
  suggestions: string[];
  setSuggestions: (suggestions: string[]) => void;
}

const SearchBar: React.FC<SearchBarProps> = ({ query, setQuery, onSearch, suggestions, setSuggestions }) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(query);
  };

  const handleSuggestionClick = (suggestion: string) => {
    onSearch(suggestion);
  };

  return (
    <form onSubmit={handleSubmit} className="relative">
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by University or Institution..."
        className="w-full pl-12 pr-4 py-4 bg-white/50 dark:bg-dark-card/50 border-2 border-transparent focus:border-accent focus:ring-0 rounded-full text-lg shadow-lg focus:shadow-glow-light dark:focus:shadow-glow-dark transition-all duration-300 backdrop-blur-sm"
        autoComplete="off"
      />
      <div className="absolute left-4 top-1/2 -translate-y-1/2">
        <SearchIcon className="w-6 h-6 text-gray-400" />
      </div>
      {suggestions.length > 0 && (
        <ul className="absolute top-full mt-2 w-full bg-white/80 dark:bg-dark-card/80 backdrop-blur-lg rounded-xl shadow-lg overflow-hidden z-10 border dark:border-white/10">
          {suggestions.map((s, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => handleSuggestionClick(s)}
                className="w-full text-left px-6 py-3 hover:bg-accent/20 dark:hover:bg-accent/30 transition-colors"
              >
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
};


interface PaperListViewProps {
  title: string;
  papers: Paper[];
  onSelectPaper: (paper: Paper) => void;
  onToggleWishlist: (paper: Paper) => void;
  wishlist: Paper[];
}

const PaperListView: React.FC<PaperListViewProps> = ({ title, papers, onSelectPaper, onToggleWishlist, wishlist }) => {
    if (papers.length === 0) {
        return (
            <div className="text-center py-16">
                <h2 className="text-2xl font-bold mb-4">{title}</h2>
                <p className="text-gray-500 dark:text-gray-400">No papers found.</p>
            </div>
        )
    }
  return (
    <section>
      <h2 className="text-3xl font-bold mb-6 text-gray-800 dark:text-white">{title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {papers.map((paper) => (
          <PaperCard key={paper.id} paper={paper} onSelectPaper={onSelectPaper} onToggleWishlist={onToggleWishlist} isWishlisted={wishlist.some(p => p.id === paper.id)} />
        ))}
      </div>
    </section>
  );
};

interface PaperCardProps {
    paper: Paper;
    onSelectPaper: (paper: Paper) => void;
    onToggleWishlist: (paper: Paper) => void;
    isWishlisted: boolean;
}

const PaperCard: React.FC<PaperCardProps> = ({ paper, onSelectPaper, onToggleWishlist, isWishlisted }) => {
    return (
        <div className="bg-light-card/60 dark:bg-dark-card/60 rounded-xl shadow-lg hover:shadow-xl dark:hover:shadow-black/30 backdrop-blur-md border border-white/20 dark:border-black/20 overflow-hidden transition-all duration-300 transform hover:-translate-y-1 group">
            <div className="p-6 flex flex-col h-full">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2 line-clamp-2">{paper.title}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">{paper.authors.map(a => a.name).join(', ')}</p>
                <p className="text-xs text-gray-500 dark:text-gray-500 mb-4">{new Date(paper.publicationDate).toLocaleDateString()} &bull; {paper.category}</p>
                <p className="text-sm text-gray-700 dark:text-gray-300 line-clamp-4 flex-grow">{paper.abstract}</p>
                <div className="mt-6 flex justify-between items-center">
                    <button onClick={() => onSelectPaper(paper)} className="text-sm font-semibold text-accent hover:text-accent-hover transition-colors">Read More</button>
                    <button onClick={(e) => { e.stopPropagation(); onToggleWishlist(paper); }} className={`p-2 rounded-full transition-colors ${isWishlisted ? 'text-yellow-400 bg-yellow-400/20' : 'text-gray-400 hover:text-yellow-400 hover:bg-yellow-400/10'}`}>
                        <StarIcon className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div>
    );
};

interface PaperDetailModalProps {
    paper: Paper;
    onClose: () => void;
    onToggleWishlist: (paper: Paper) => void;
    isWishlisted: boolean;
}

const PaperDetailModal: React.FC<PaperDetailModalProps> = ({ paper, onClose, onToggleWishlist, isWishlisted }) => {
    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in" onClick={onClose}>
            <div className="w-full max-w-4xl max-h-[90vh] bg-light-bg dark:bg-dark-bg rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-slide-up" onClick={(e) => e.stopPropagation()}>
                <header className="p-6 flex justify-between items-center border-b border-gray-200 dark:border-gray-700">
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{paper.title}</h2>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700">
                        <CloseIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                    </button>
                </header>
                <div className="p-8 overflow-y-auto">
                    <div className="mb-6">
                        <p className="font-semibold text-gray-800 dark:text-gray-200">Authors:</p>
                        <p className="text-gray-600 dark:text-gray-400">{paper.authors.map(a => a.name).join(', ')}</p>
                    </div>
                    <div className="mb-6 grid grid-cols-2 gap-4 text-sm">
                        <div>
                            <p className="font-semibold text-gray-800 dark:text-gray-200">Publication Date:</p>
                            <p className="text-gray-600 dark:text-gray-400">{new Date(paper.publicationDate).toLocaleDateString()}</p>
                        </div>
                        <div>
                            <p className="font-semibold text-gray-800 dark:text-gray-200">Category:</p>
                            <p className="text-gray-600 dark:text-gray-400">{paper.category}</p>
                        </div>
                    </div>
                    <div className="mb-6">
                        <p className="font-semibold text-gray-800 dark:text-gray-200">Abstract:</p>
                        <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">{paper.abstract}</p>
                    </div>
                </div>
                <footer className="p-6 flex flex-col sm:flex-row justify-end items-center space-y-4 sm:space-y-0 sm:space-x-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-dark-card">
                    <button onClick={() => onToggleWishlist(paper)} className={`flex items-center px-4 py-2 rounded-md font-medium transition-colors ${isWishlisted ? 'bg-yellow-400/20 text-yellow-500' : 'bg-gray-200 dark:bg-gray-600 hover:bg-gray-300 dark:hover:bg-gray-500'}`}>
                        <StarIcon className="w-5 h-5 mr-2" />
                        {isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
                    </button>
                    <a href={paper.pdfLink} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center w-full sm:w-auto px-6 py-2 bg-accent hover:bg-accent-hover text-white font-bold rounded-md shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-px">
                        <DownloadIcon className="w-5 h-5 mr-2" />
                        Download PDF
                    </a>
                </footer>
            </div>
        </div>
    );
};

export default App;
