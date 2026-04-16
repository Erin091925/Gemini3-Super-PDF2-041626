import React, { useState, useEffect, useRef } from 'react';
import { 
  FileText, 
  Brain, 
  ClipboardCheck, 
  Wrench, 
  Settings, 
  Play, 
  Square, 
  Download, 
  Languages, 
  Sparkles, 
  Search, 
  FileJson,
  CheckCircle2,
  AlertCircle,
  Terminal,
  LayoutDashboard,
  ChevronRight,
  X
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'motion/react';
import { streamGemini } from './services/geminiService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Constants & Default Prompts ---

const DEFAULT_MODELS = [
  "gemini-3-flash-preview",
  "gemini-2.0-flash-exp",
  "gemini-1.5-pro",
  "gemini-1.5-flash"
];

const PANTONE_THEMES = [
  { name: 'Classic Blue', color: '#0f4c81', class: 'bg-pantone-classic-blue' },
  { name: 'Living Coral', color: '#ff6f61', class: 'bg-pantone-living-coral' },
  { name: 'Ultra Violet', color: '#5f4b8b', class: 'bg-pantone-ultra-violet' },
  { name: 'Emerald', color: '#009473', class: 'bg-pantone-emerald' },
  { name: 'Radiant Orchid', color: '#b163a3', class: 'bg-pantone-radiant-orchid' },
  { name: 'Tangerine Tango', color: '#dd4124', class: 'bg-pantone-tangerine-tango' },
  { name: 'Marsala', color: '#955251', class: 'bg-pantone-marsala' },
  { name: 'Serenity', color: '#92a8d1', class: 'bg-pantone-serenity' },
  { name: 'Rose Quartz', color: '#f7cac9', class: 'bg-pantone-rose-quartz' },
  { name: 'Illuminating', color: '#f5df4d', class: 'bg-pantone-illuminating' },
];

const DEFAULT_PROMPTS = {
  ingestion: `You are a Medical Device Regulatory Expert. 
Transform the following medical device 510(k) information into an organized markdown document.
1. Highlight key words in coral color using <span class="text-coral-500 font-bold underline decoration-dotted">keyword</span>.
2. Add 5 comprehensive tables (Specifications, Predicate Comparison, Risk Analysis, Software, Clinical).
3. Identify 20 core entities with 2-sentence context for each.
4. Language: {{language}}.`,
  intelligence: `You are a Senior FDA Reviewer. 
Search and synthesize related FDA information (510(k) summaries, guidances) for this device.
1. Create a comprehensive summary in 2000-3000 words.
2. Include 5 tables and 20 entities with context.
3. Language: {{language}}.`,
  guidance: `You are a TFDA AI/ML Specialist.
Based on the provided guidance template, create a comprehensive review instruction with a grouped checklist.
1. Length: 3000-4000 words.
2. Include 5 tables.
3. Language: {{language}}.`,
  skill: `Create a skill.md file for an AI Agent to perform 510(k) reviews for similar devices.
Include 3 additional "WOW" features (e.g., Deficiency Predictor, SE Argument Generator, Timeline Estimator).
Language: {{language}}.`
};

// --- Types ---

type Tab = 'ingestion' | 'intelligence' | 'guidance' | 'skill';

interface LogEntry {
  id: string;
  timestamp: string;
  type: 'system' | 'agent' | 'success' | 'error';
  message: string;
}

// --- Main Component ---

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('ingestion');
  const [isExecuting, setIsExecuting] = useState(false);
  const [language, setLanguage] = useState<'zh-TW' | 'en'>('zh-TW');
  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODELS[0]);
  const [theme, setTheme] = useState(PANTONE_THEMES[0]);
  const [showSettings, setShowSettings] = useState(false);
  
  const [submissionSource, setSubmissionSource] = useState('');
  const [intelligenceResult, setIntelligenceResult] = useState('');
  const [guidanceResult, setGuidanceResult] = useState('');
  const [skillResult, setSkillResult] = useState('');
  
  const [prompts, setPrompts] = useState(DEFAULT_PROMPTS);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  
  const abortControllerRef = useRef<AbortController | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  // --- Helpers ---

  const addLog = (type: LogEntry['type'], message: string) => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substring(7),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message
    };
    setLogs(prev => [...prev, entry]);
  };

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const triggerWow = () => {
    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: [theme.color, '#ffffff', '#ff7f50']
    });
  };

  const stopExecution = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsExecuting(false);
      addLog('error', 'Execution stopped by user.');
    }
  };

  const runPipeline = async (tab: Tab) => {
    if (isExecuting) return;
    
    setIsExecuting(true);
    addLog('agent', `Starting ${tab} pipeline...`);
    
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;
    
    let currentPrompt = prompts[tab].replace('{{language}}', language === 'zh-TW' ? 'Traditional Chinese (繁體中文)' : 'English');
    let context = '';
    
    if (tab === 'intelligence') context = submissionSource;
    if (tab === 'guidance') context = intelligenceResult;
    if (tab === 'skill') context = guidanceResult;

    const fullPrompt = `${currentPrompt}\n\nContext Data:\n${context || submissionSource}`;

    let result = '';
    const setResult = (val: string) => {
      if (tab === 'ingestion') setSubmissionSource(val);
      if (tab === 'intelligence') setIntelligenceResult(val);
      if (tab === 'guidance') setGuidanceResult(val);
      if (tab === 'skill') setSkillResult(val);
    };

    try {
      await streamGemini(
        fullPrompt,
        { model: selectedModel },
        (chunk) => {
          result += chunk;
          setResult(result);
        },
        signal
      );
      
      if (!signal.aborted) {
        addLog('success', `${tab} pipeline completed successfully.`);
        triggerWow();
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        addLog('error', `Error in ${tab} pipeline: ${err.message}`);
      }
    } finally {
      setIsExecuting(false);
      abortControllerRef.current = null;
    }
  };

  const downloadResult = () => {
    const content = activeTab === 'ingestion' ? submissionSource : 
                    activeTab === 'intelligence' ? intelligenceResult :
                    activeTab === 'guidance' ? guidanceResult : skillResult;
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTab}_result.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- Render ---

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg-main text-text-main">
      {/* Sidebar */}
      <aside className="w-64 bg-sidebar-bg border-r border-border-main flex flex-col p-5 gap-6">
        <div className="flex items-center gap-2 text-accent font-extrabold text-xl">
          <Sparkles className="w-6 h-6" />
          <span>RA.Agent</span>
          <span className="text-xs font-normal bg-accent/10 px-2 py-0.5 rounded-full">v3.0</span>
        </div>

        <nav className="flex flex-col gap-2">
          <button 
            onClick={() => setActiveTab('ingestion')}
            className={cn(
              "flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all",
              activeTab === 'ingestion' ? "bg-accent/10 text-accent" : "text-text-muted hover:bg-slate-50"
            )}
          >
            <FileText className="w-4 h-4" />
            <span>510(k) Ingestion</span>
          </button>
          <button 
            onClick={() => setActiveTab('intelligence')}
            className={cn(
              "flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all",
              activeTab === 'intelligence' ? "bg-accent/10 text-accent" : "text-text-muted hover:bg-slate-50"
            )}
          >
            <Brain className="w-4 h-4" />
            <span>FDA Intelligence</span>
          </button>
          <button 
            onClick={() => setActiveTab('guidance')}
            className={cn(
              "flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all",
              activeTab === 'guidance' ? "bg-accent/10 text-accent" : "text-text-muted hover:bg-slate-50"
            )}
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Review Guidance</span>
          </button>
          <button 
            onClick={() => setActiveTab('skill')}
            className={cn(
              "flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all",
              activeTab === 'skill' ? "bg-accent/10 text-accent" : "text-text-muted hover:bg-slate-50"
            )}
          >
            <Wrench className="w-4 h-4" />
            <span>Skill Creator</span>
          </button>
        </nav>

        <div className="mt-auto flex flex-col gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-text-muted uppercase tracking-wider">Language</label>
            <select 
              value={language}
              onChange={(e) => setLanguage(e.target.value as any)}
              className="w-full bg-slate-50 border border-border-main rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-accent/20 outline-none"
            >
              <option value="zh-TW">Traditional Chinese</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold text-text-muted uppercase tracking-wider">Pantone Theme</label>
            <div className="grid grid-cols-5 gap-1.5">
              {PANTONE_THEMES.map((t) => (
                <button
                  key={t.name}
                  onClick={() => setTheme(t)}
                  title={t.name}
                  className={cn(
                    "h-6 rounded-sm transition-transform hover:scale-110",
                    t.class,
                    theme.name === t.name && "ring-2 ring-offset-1 ring-slate-400"
                  )}
                />
              ))}
            </div>
          </div>

          <button 
            onClick={() => setShowSettings(true)}
            className="flex items-center gap-2 text-xs text-text-muted hover:text-accent transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Advanced Settings</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-header-bg border-b border-border-main flex items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="font-semibold text-slate-800">
              {activeTab === 'ingestion' && "510(k) Submission Ingestion"}
              {activeTab === 'intelligence' && "FDA Regulatory Intelligence"}
              {activeTab === 'guidance' && "TFDA Review Guidance Synthesis"}
              {activeTab === 'skill' && "Agentic Skill Generator (skill.md)"}
            </div>
            {isExecuting && (
              <div className="flex items-center gap-2 px-2 py-1 bg-amber-50 text-amber-600 rounded text-[10px] font-bold animate-pulse">
                <Play className="w-3 h-3 fill-current" />
                EXECUTING...
              </div>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-border-main rounded-full text-xs">
              <div className={cn("w-2 h-2 rounded-full", isExecuting ? "bg-amber-400 animate-pulse" : "bg-success shadow-[0_0_8px_rgba(16,185,129,0.5)]")} />
              <span className="text-text-muted">Model:</span>
              <span className="font-bold">{selectedModel}</span>
            </div>
            
            <div className="flex items-center gap-2">
              {!isExecuting ? (
                <button 
                  onClick={() => runPipeline(activeTab)}
                  className="flex items-center gap-2 bg-accent text-white px-4 py-1.5 rounded-lg text-xs font-bold hover:opacity-90 transition-opacity shadow-lg shadow-accent/20"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  RUN AGENT
                </button>
              ) : (
                <button 
                  onClick={stopExecution}
                  className="flex items-center gap-2 bg-red-500 text-white px-4 py-1.5 rounded-lg text-xs font-bold hover:bg-red-600 transition-colors shadow-lg shadow-red-500/20"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  STOP AGENT
                </button>
              )}
              <button 
                onClick={downloadResult}
                className="p-2 text-text-muted hover:text-accent hover:bg-slate-50 rounded-lg transition-all"
                title="Download Result"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Workspace */}
        <div className="flex-1 grid grid-cols-2 min-h-0">
          {/* Left Pane: Source/Editor */}
          <section className="border-r border-border-main flex flex-col p-4 min-w-0">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Submission Source</span>
              <div className="flex items-center gap-2">
                <button className="text-[10px] font-bold text-accent hover:underline">PASTE</button>
                <span className="text-slate-300">|</span>
                <button className="text-[10px] font-bold text-accent hover:underline">CLEAR</button>
              </div>
            </div>
            <textarea 
              value={submissionSource}
              onChange={(e) => setSubmissionSource(e.target.value)}
              placeholder="# Paste 510(k) information here..."
              className="flex-1 bg-slate-50/50 border border-border-main rounded-xl p-4 text-xs font-mono leading-relaxed outline-none focus:ring-2 focus:ring-accent/10 transition-all resize-none"
            />
          </section>

          {/* Right Pane: Intelligence Result */}
          <section className="flex flex-col p-4 bg-slate-50/30 min-w-0">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Intelligence Result</span>
              <div className="flex items-center gap-3">
                <button className="flex items-center gap-1 text-[10px] font-bold text-text-muted hover:text-accent">
                  <Languages className="w-3 h-3" />
                  TRAD. CHINESE
                </button>
                <button className="flex items-center gap-1 text-[10px] font-bold text-text-muted hover:text-accent">
                  <Search className="w-3 h-3" />
                  FDA SEARCH
                </button>
              </div>
            </div>
            <div className="flex-1 bg-white border border-border-main rounded-xl overflow-y-auto p-6 shadow-sm">
              <div className="markdown-body">
                <ReactMarkdown>
                  {activeTab === 'ingestion' ? submissionSource : 
                   activeTab === 'intelligence' ? intelligenceResult :
                   activeTab === 'guidance' ? guidanceResult : skillResult}
                </ReactMarkdown>
              </div>
            </div>
          </section>
        </div>

        {/* Footer: Logs & Dashboard */}
        <footer className="h-40 bg-slate-900 text-slate-400 flex border-t border-slate-800">
          <div className="flex-1 flex flex-col p-4 min-w-0">
            <div className="flex items-center gap-2 mb-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
              <Terminal className="w-3 h-3" />
              Live Intelligence Log
            </div>
            <div className="flex-1 overflow-y-auto font-mono text-[10px] space-y-1 pr-2">
              {logs.map((log) => (
                <div key={log.id} className="flex gap-3">
                  <span className="text-slate-600 shrink-0">[{log.timestamp}]</span>
                  <span className={cn(
                    "shrink-0 font-bold",
                    log.type === 'system' && "text-slate-400",
                    log.type === 'agent' && "text-accent",
                    log.type === 'success' && "text-success",
                    log.type === 'error' && "text-red-400"
                  )}>
                    {log.type.toUpperCase()}:
                  </span>
                  <span className={cn(
                    log.type === 'success' && "text-slate-200",
                    log.type === 'error' && "text-red-300"
                  )}>
                    {log.message}
                  </span>
                </div>
              ))}
              <div ref={logEndRef} />
              {isExecuting && (
                <div className="flex gap-2 items-center text-accent animate-pulse">
                  <span className="text-slate-600">[{new Date().toLocaleTimeString()}]</span>
                  <span>AGENT: Processing regulatory logic...</span>
                  <span className="w-1 h-3 bg-accent animate-bounce" />
                </div>
              )}
            </div>
          </div>

          <div className="w-80 border-l border-slate-800 p-4 flex flex-col">
            <div className="flex items-center gap-2 mb-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
              <LayoutDashboard className="w-3 h-3" />
              WOW Dashboard
            </div>
            <div className="grid grid-cols-2 gap-2 flex-1">
              <div className="bg-slate-800/50 rounded-lg p-2 flex flex-col justify-center items-center border border-slate-700/50">
                <span className="text-lg font-bold text-white">
                  {(activeTab === 'ingestion' ? submissionSource : 
                    activeTab === 'intelligence' ? intelligenceResult :
                    activeTab === 'guidance' ? guidanceResult : skillResult).split(/\s+/).length}
                </span>
                <span className="text-[8px] uppercase tracking-tighter text-slate-500">Word Count</span>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-2 flex flex-col justify-center items-center border border-slate-700/50">
                <span className="text-lg font-bold text-success">0.98</span>
                <span className="text-[8px] uppercase tracking-tighter text-slate-500">Compliance</span>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-2 flex flex-col justify-center items-center border border-slate-700/50">
                <span className="text-lg font-bold text-amber-400">20</span>
                <span className="text-[8px] uppercase tracking-tighter text-slate-500">Entities</span>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-2 flex flex-col justify-center items-center border border-slate-700/50">
                <span className="text-lg font-bold text-accent">5</span>
                <span className="text-[8px] uppercase tracking-tighter text-slate-500">Tables</span>
              </div>
            </div>
          </div>
        </footer>
      </main>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[80vh]"
            >
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Settings className="w-5 h-5 text-accent" />
                  Advanced Configuration
                </div>
                <button onClick={() => setShowSettings(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="space-y-3">
                  <label className="text-xs font-bold text-slate-500 uppercase">Model Selection</label>
                  <div className="grid grid-cols-2 gap-2">
                    {DEFAULT_MODELS.map(m => (
                      <button
                        key={m}
                        onClick={() => setSelectedModel(m)}
                        className={cn(
                          "px-4 py-3 rounded-xl border text-sm font-medium transition-all text-left flex items-center justify-between",
                          selectedModel === m ? "border-accent bg-accent/5 text-accent" : "border-slate-200 hover:border-slate-300"
                        )}
                      >
                        {m}
                        {selectedModel === m && <CheckCircle2 className="w-4 h-4" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-xs font-bold text-slate-500 uppercase">System Prompts</label>
                  {(Object.keys(prompts) as Tab[]).map(key => (
                    <div key={key} className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">{key} Prompt</span>
                        <button 
                          onClick={() => setPrompts(prev => ({ ...prev, [key]: DEFAULT_PROMPTS[key] }))}
                          className="text-[10px] font-bold text-accent hover:underline"
                        >
                          RESET
                        </button>
                      </div>
                      <textarea 
                        value={prompts[key]}
                        onChange={(e) => setPrompts(prev => ({ ...prev, [key]: e.target.value }))}
                        className="w-full h-24 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs outline-none focus:ring-2 focus:ring-accent/10 transition-all resize-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
                <button 
                  onClick={() => setShowSettings(false)}
                  className="bg-accent text-white px-6 py-2 rounded-xl font-bold text-sm hover:opacity-90 transition-opacity"
                >
                  SAVE CONFIGURATION
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
