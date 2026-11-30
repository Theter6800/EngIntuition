import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Flag,
  HelpCircle,
  Play,
  RotateCcw,
  Search,
  Timer,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { GATE_BOOK_REFERENCE, GATE_QUIZ_BANK, GATE_QUIZ_SECTIONS } from '@/data/gateQuizBank';
import {
  type GateAttemptAnswer,
  type GateQuestionScoreResult,
  type GateQuizQuestion,
  type GateQuizSectionId,
  buildMockPaper,
  evaluateGateQuestion,
  filterGateQuestions,
  isGateNatQuestion,
  scoreGateAttempt,
} from '@/physics/quiz/gateQuiz';

type QuizMode = 'practice' | 'mock';
type MockStage = 'setup' | 'active' | 'submitted';

const PRACTICE_STORAGE_KEY = 'engintuition-gate-quiz-practice-v1';

const MOCK_PRESETS = [
  { id: 'sprint-15', label: '15Q Rapid Drill', count: 15, minutes: 25 },
  { id: 'mini-30', label: '30Q Mini GATE', count: 30, minutes: 50 },
  {
    id: 'full-bank',
    label: `Full ${GATE_QUIZ_BANK.length}Q Mix`,
    count: GATE_QUIZ_BANK.length,
    minutes: 95,
  },
];

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatMarksDelta(delta: number): string {
  if (Math.abs(delta) < 1e-6) return '0';
  const rounded = Math.round(delta * 100) / 100;
  return rounded > 0 ? `+${rounded}` : `${rounded}`;
}

function hasAnswerValue(q: GateQuizQuestion, ans?: GateAttemptAnswer): boolean {
  if (!ans) return false;
  if (isGateNatQuestion(q)) return (ans.natValue ?? '').trim().length > 0;
  return ans.selectedIndex !== undefined && ans.selectedIndex >= 0;
}

interface QuestionCardProps {
  question: GateQuizQuestion;
  numberLabel: string;
  answer?: GateAttemptAnswer;
  revealResult: boolean;
  scoreResult?: GateQuestionScoreResult;
  onSelectOption: (idx: number) => void;
  onChangeNat: (val: string) => void;
  onSubmitNat?: () => void;
  readOnly?: boolean;
}

function QuestionCard({
  question,
  numberLabel,
  answer,
  revealResult,
  scoreResult,
  onSelectOption,
  onChangeNat,
  onSubmitNat,
  readOnly = false,
}: QuestionCardProps) {
  const isNat = isGateNatQuestion(question);
  const sectionMeta = GATE_QUIZ_SECTIONS.find((s) => s.id === question.sectionId);

  return (
    <div
      className="rounded-xl border p-5"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span
            className="rounded px-2 py-0.5 font-semibold"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--phys-signal) 15%, transparent)',
              color: 'var(--phys-signal)',
            }}
          >
            {numberLabel}
          </span>
          {sectionMeta && (
            <span
              className="rounded border px-2 py-0.5"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              {sectionMeta.shortTitle}
            </span>
          )}
          <span
            className="rounded border px-2 py-0.5"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            {question.source}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span
            className="rounded px-2 py-0.5 font-semibold"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--phys-expansion) 14%, transparent)',
              color: 'var(--phys-expansion)',
            }}
          >
            {question.marks} {question.marks === 1 ? 'Mark' : 'Marks'}
          </span>
          <span
            className="rounded px-2 py-0.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-muted)',
            }}
          >
            {isNat ? 'NAT • 0 Neg' : `MCQ • −${question.marks}/3 Neg`}
          </span>
          {revealResult && scoreResult && (
            <span
              className="rounded px-2 py-0.5 font-semibold"
              style={{
                backgroundColor:
                  scoreResult.outcome === 'correct'
                    ? 'color-mix(in srgb, var(--phys-expansion) 18%, transparent)'
                    : scoreResult.outcome === 'wrong'
                      ? 'color-mix(in srgb, var(--phys-critical) 18%, transparent)'
                      : 'var(--bg-elevated)',
                color:
                  scoreResult.outcome === 'correct'
                    ? 'var(--phys-expansion)'
                    : scoreResult.outcome === 'wrong'
                      ? 'var(--phys-critical)'
                      : 'var(--text-muted)',
              }}
            >
              {scoreResult.outcome === 'unattempted'
                ? 'Unattempted (0)'
                : `${formatMarksDelta(scoreResult.marksAwarded)} Marks`}
            </span>
          )}
        </div>
      </div>

      <p className="mb-4 text-sm font-medium leading-relaxed sm:text-base">{question.prompt}</p>

      {isNat ? (
        <div className="mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              disabled={readOnly}
              value={answer?.natValue ?? ''}
              onChange={(e) => onChangeNat(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && onSubmitNat && !readOnly) {
                  e.preventDefault();
                  onSubmitNat();
                }
              }}
              placeholder={
                question.natAnswer?.unit
                  ? `Enter numerical value (${question.natAnswer.unit})`
                  : 'Enter numerical value'
              }
              aria-label={`Numerical answer for ${numberLabel}`}
              className="w-64 rounded-lg border px-3 py-2 text-sm font-mono outline-none transition-colors focus:border-sky-500 disabled:opacity-75"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
            />
            {question.natAnswer?.unit && (
              <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                {question.natAnswer.unit}
              </span>
            )}
            {onSubmitNat && !readOnly && (
              <button
                type="button"
                onClick={onSubmitNat}
                disabled={!(answer?.natValue ?? '').trim()}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-45"
                style={{ backgroundColor: 'var(--phys-signal)' }}
              >
                Check Answer
              </button>
            )}
          </div>
          {revealResult && question.natAnswer && (
            <p className="mt-2 text-xs font-mono" style={{ color: 'var(--phys-expansion)' }}>
              Accepted target: {question.natAnswer.target}
              {question.natAnswer.unit ? ` ${question.natAnswer.unit}` : ''}
            </p>
          )}
        </div>
      ) : (
        <div className="grid gap-2">
          {question.options.map((opt, idx) => {
            const isSelected = answer?.selectedIndex === idx;
            const isCorrect = idx === question.correctIndex;
            let border = 'var(--border-subtle)';
            let bg = 'var(--bg-canvas)';

            if (revealResult) {
              if (isCorrect) {
                border = 'var(--phys-expansion)';
                bg = 'color-mix(in srgb, var(--phys-expansion) 11%, transparent)';
              } else if (isSelected && !isCorrect) {
                border = 'var(--phys-critical)';
                bg = 'color-mix(in srgb, var(--phys-critical) 11%, transparent)';
              }
            } else if (isSelected) {
              border = 'var(--phys-signal)';
              bg = 'color-mix(in srgb, var(--phys-signal) 12%, transparent)';
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={readOnly}
                onClick={() => onSelectOption(idx)}
                className="flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors disabled:cursor-default"
                style={{ borderColor: border, backgroundColor: bg }}
              >
                <span className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-mono font-semibold"
                    style={{
                      borderColor: isSelected ? border : 'var(--border-strong)',
                      color: isSelected ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span>{opt}</span>
                </span>
                {revealResult && isCorrect && (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--phys-expansion)' }}
                  />
                )}
                {revealResult && isSelected && !isCorrect && (
                  <XCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--phys-critical)' }} />
                )}
              </button>
            );
          })}
        </div>
      )}

      {revealResult && (
        <div
          className="mt-4 rounded-lg border p-3.5 text-xs leading-relaxed"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--text-secondary)',
          }}
        >
          <div className="mb-1 font-semibold" style={{ color: 'var(--text-primary)' }}>
            Solution Breakdown
          </div>
          <p>{question.explanation}</p>
          {question.explainerSlug && (
            <div className="mt-2.5">
              <Link
                to={`/explainer/${question.explainerSlug}`}
                className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-sky-500/10"
                style={{
                  borderColor: 'var(--phys-signal)',
                  color: 'var(--phys-signal)',
                }}
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Explore Interactive Visualizer</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function QuizPage() {
  const [mode, setMode] = useState<QuizMode>('practice');

  // Topic-wise Practice State
  const [sectionFilter, setSectionFilter] = useState<GateQuizSectionId | 'all'>('all');
  const [marksFilter, setMarksFilter] = useState<'all' | 1 | 2>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'mcq' | 'nat'>('all');
  const [linkedOnly, setLinkedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, GateAttemptAnswer>>(() => {
    try {
      const saved = localStorage.getItem(PRACTICE_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, GateAttemptAnswer>) : {};
    } catch {
      return {};
    }
  });
  const [checkedPracticeIds, setCheckedPracticeIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      localStorage.setItem(PRACTICE_STORAGE_KEY, JSON.stringify(practiceAnswers));
    } catch {
      // Ignore storage quota errors in private sessions
    }
  }, [practiceAnswers]);

  const filteredQuestions = useMemo(
    () =>
      filterGateQuestions(GATE_QUIZ_BANK, {
        sectionId: sectionFilter,
        marks: marksFilter,
        questionType: typeFilter,
        linkedOnly,
        search: searchQuery,
      }),
    [sectionFilter, marksFilter, typeFilter, linkedOnly, searchQuery],
  );

  const practiceSummary = useMemo(
    () => scoreGateAttempt(filteredQuestions, practiceAnswers),
    [filteredQuestions, practiceAnswers],
  );

  // Timed Mock Test State
  const [mockStage, setMockStage] = useState<MockStage>('setup');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(MOCK_PRESETS[0].id);
  const [mockSeed, setMockSeed] = useState<number>(101);
  const [mockPaper, setMockPaper] = useState<GateQuizQuestion[]>([]);
  const [mockIndex, setMockIndex] = useState(0);
  const [mockAnswers, setMockAnswers] = useState<Record<string, GateAttemptAnswer>>({});
  const [mockMarked, setMockMarked] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (mockStage !== 'active') return;
    if (secondsLeft <= 0) {
      setMockStage('submitted');
      return;
    }
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [mockStage, secondsLeft]);

  const startMockTest = (customSeed = mockSeed) => {
    const preset = MOCK_PRESETS.find((p) => p.id === selectedPresetId) ?? MOCK_PRESETS[0];
    const paper = buildMockPaper(GATE_QUIZ_BANK, preset.count, customSeed);
    setMockPaper(paper);
    setMockIndex(0);
    setMockAnswers({});
    setMockMarked({});
    setSecondsLeft(preset.minutes * 60);
    setMockStage('active');
  };

  const mockSummary = useMemo(
    () => scoreGateAttempt(mockPaper, mockAnswers),
    [mockPaper, mockAnswers],
  );

  const currentMockQuestion = mockPaper[mockIndex];
  const linkedCount = useMemo(
    () => GATE_QUIZ_BANK.filter((q) => Boolean(q.explainerSlug)).length,
    [],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div
        className="mb-8 rounded-2xl border p-6 sm:p-8"
        style={{
          borderColor: 'var(--border-strong)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div
              className="mb-3 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-mono"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--phys-signal)',
              }}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>
                {GATE_BOOK_REFERENCE.title} • {GATE_BOOK_REFERENCE.publisher}
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              GATE Mechanical Engineering Quiz Hub
            </h1>
            <p
              className="mt-2 max-w-3xl text-sm leading-relaxed sm:text-base"
              style={{ color: 'var(--text-secondary)' }}
            >
              Practice verified MCQ and NAT problems organized across all 10 GATE ME units—with
              official +1/−⅓ and +2/−⅔ marking, step-by-step solutions, and direct links to the
              matching interactive visualizers.
            </p>
          </div>

          {/* Mode Toggle */}
          <div
            className="inline-flex shrink-0 rounded-xl border p-1"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <button
              type="button"
              onClick={() => setMode('practice')}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors"
              style={{
                backgroundColor: mode === 'practice' ? 'var(--phys-signal)' : 'transparent',
                color: mode === 'practice' ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              <HelpCircle className="h-4 w-4" />
              <span>Topic-wise Practice</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('mock')}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors"
              style={{
                backgroundColor: mode === 'mock' ? 'var(--phys-signal)' : 'transparent',
                color: mode === 'mock' ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              <Timer className="h-4 w-4" />
              <span>Timed GATE Mock</span>
            </button>
          </div>
        </div>

        <div
          className="mt-5 grid grid-cols-2 gap-3 border-t pt-5 text-xs sm:grid-cols-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <div className="font-mono" style={{ color: 'var(--text-muted)' }}>
              CURATED BANK
            </div>
            <div className="mt-0.5 text-sm font-semibold">
              {GATE_QUIZ_BANK.length} Verified Questions
            </div>
          </div>
          <div>
            <div className="font-mono" style={{ color: 'var(--text-muted)' }}>
              BOOK SYLLABUS
            </div>
            <div className="mt-0.5 text-sm font-semibold">
              {GATE_QUIZ_SECTIONS.length} GATE Units (Parts I–III)
            </div>
          </div>
          <div>
            <div className="font-mono" style={{ color: 'var(--text-muted)' }}>
              LAB CROSS-LINKS
            </div>
            <div className="mt-0.5 text-sm font-semibold">{linkedCount} Tied to Visualizers</div>
          </div>
          <div>
            <div className="font-mono" style={{ color: 'var(--text-muted)' }}>
              SCORING MODEL
            </div>
            <div className="mt-0.5 text-sm font-semibold">MCQ −⅓ / −⅔ • NAT 0 Neg</div>
          </div>
        </div>
      </div>

      {/* TOPIC-WISE PRACTICE MODE */}
      {mode === 'practice' && (
        <div className="space-y-6">
          {/* Filters & Progress */}
          <div
            className="rounded-xl border p-4 sm:p-5"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search topics, formulas, Rankine, Tresca, PERT, Newton-Raphson..."
                  className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm outline-none focus:border-sky-500"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-canvas)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  aria-label="Filter by marks"
                  value={marksFilter}
                  onChange={(e) => {
                    const v = e.target.value;
                    setMarksFilter(v === 'all' ? 'all' : (Number(v) as 1 | 2));
                  }}
                  className="rounded-lg border px-2.5 py-2 font-medium"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-canvas)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="all">All Marks</option>
                  <option value="1">1-Mark</option>
                  <option value="2">2-Mark</option>
                </select>

                <select
                  aria-label="Filter by question format"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'all' | 'mcq' | 'nat')}
                  className="rounded-lg border px-2.5 py-2 font-medium"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-canvas)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="all">MCQ + NAT</option>
                  <option value="mcq">MCQ Only</option>
                  <option value="nat">NAT Only</option>
                </select>

                <button
                  type="button"
                  onClick={() => setLinkedOnly((v) => !v)}
                  className="rounded-lg border px-3 py-2 font-medium transition-colors"
                  style={{
                    borderColor: linkedOnly ? 'var(--phys-signal)' : 'var(--border-subtle)',
                    backgroundColor: linkedOnly
                      ? 'color-mix(in srgb, var(--phys-signal) 15%, transparent)'
                      : 'var(--bg-canvas)',
                    color: linkedOnly ? 'var(--phys-signal)' : 'var(--text-secondary)',
                  }}
                >
                  Visualizer-Linked Only
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPracticeAnswers({});
                    setCheckedPracticeIds({});
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-medium transition-colors hover:bg-slate-500/10"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Answers</span>
                </button>
              </div>
            </div>

            {/* Unit Pills */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSectionFilter('all')}
                className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                style={{
                  borderColor:
                    sectionFilter === 'all' ? 'var(--phys-signal)' : 'var(--border-subtle)',
                  backgroundColor:
                    sectionFilter === 'all'
                      ? 'color-mix(in srgb, var(--phys-signal) 15%, transparent)'
                      : 'var(--bg-canvas)',
                  color: sectionFilter === 'all' ? 'var(--phys-signal)' : 'var(--text-secondary)',
                }}
              >
                All Units ({GATE_QUIZ_BANK.length})
              </button>
              {GATE_QUIZ_SECTIONS.map((sec) => {
                const count = GATE_QUIZ_BANK.filter((q) => q.sectionId === sec.id).length;
                const active = sectionFilter === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSectionFilter(sec.id)}
                    className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                    style={{
                      borderColor: active ? 'var(--phys-signal)' : 'var(--border-subtle)',
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--phys-signal) 15%, transparent)'
                        : 'var(--bg-canvas)',
                      color: active ? 'var(--phys-signal)' : 'var(--text-secondary)',
                    }}
                  >
                    {sec.shortTitle} ({count})
                  </button>
                );
              })}
            </div>

            {/* Live Practice Score Strip */}
            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs font-mono"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
              }}
            >
              <span>
                Showing <strong>{filteredQuestions.length}</strong> questions • Attempted{' '}
                <strong>{practiceSummary.attemptedCount}</strong> / {practiceSummary.totalQuestions}
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <span style={{ color: 'var(--phys-expansion)' }}>
                  Correct: {practiceSummary.correctCount} (+
                  {Math.round(practiceSummary.positiveMarks * 100) / 100})
                </span>
                <span style={{ color: 'var(--phys-critical)' }}>
                  Wrong: {practiceSummary.wrongCount} (−
                  {Math.round(practiceSummary.negativeMarks * 100) / 100})
                </span>
                <span>
                  Net GATE Score:{' '}
                  <strong>
                    {Math.round(practiceSummary.netScore * 100) / 100} / {practiceSummary.maxScore}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Filtered Question List */}
          {filteredQuestions.length === 0 ? (
            <div
              className="rounded-xl border p-8 text-center text-sm"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              No questions matched your active filter. Clear the search box or switch units.
            </div>
          ) : (
            <div className="grid gap-4">
              {filteredQuestions.map((q, idx) => {
                const ans = practiceAnswers[q.id];
                const isNat = isGateNatQuestion(q);
                const reveal = isNat
                  ? Boolean(checkedPracticeIds[q.id])
                  : ans?.selectedIndex !== undefined;
                const scoreResult = reveal ? evaluateGateQuestion(q, ans) : undefined;

                return (
                  <QuestionCard
                    key={q.id}
                    question={q}
                    numberLabel={`Q${idx + 1}`}
                    answer={ans}
                    revealResult={reveal}
                    scoreResult={scoreResult}
                    onSelectOption={(optIdx) =>
                      setPracticeAnswers((prev) => ({
                        ...prev,
                        [q.id]: { selectedIndex: optIdx },
                      }))
                    }
                    onChangeNat={(val) => {
                      setCheckedPracticeIds((prev) => ({ ...prev, [q.id]: false }));
                      setPracticeAnswers((prev) => ({
                        ...prev,
                        [q.id]: { natValue: val },
                      }));
                    }}
                    onSubmitNat={() => setCheckedPracticeIds((prev) => ({ ...prev, [q.id]: true }))}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TIMED GATE MOCK MODE */}
      {mode === 'mock' && mockStage === 'setup' && (
        <div
          className="rounded-2xl border p-6 sm:p-8"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="mb-6">
            <h2 className="text-xl font-bold">Configure Timed GATE Mock Simulation</h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Balanced across General Aptitude (first) and technical ME topics using official GATE
              marking (+1/−⅓, +2/−⅔ for MCQ; zero negative penalty for NAT) and a live question
              navigator palette.
            </p>
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            {MOCK_PRESETS.map((preset) => {
              const selected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedPresetId(preset.id)}
                  className="rounded-xl border p-4 text-left transition-colors"
                  style={{
                    borderColor: selected ? 'var(--phys-signal)' : 'var(--border-subtle)',
                    backgroundColor: selected
                      ? 'color-mix(in srgb, var(--phys-signal) 12%, transparent)'
                      : 'var(--bg-canvas)',
                  }}
                >
                  <div className="font-mono text-xs" style={{ color: 'var(--phys-signal)' }}>
                    {preset.minutes} MINUTES
                  </div>
                  <div className="mt-1 text-base font-bold">{preset.label}</div>
                  <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {preset.count} mixed 1-mark & 2-mark questions
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const nextSeed = mockSeed + 7;
                setMockSeed(nextSeed);
                startMockTest(nextSeed);
              }}
              className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--phys-signal)' }}
            >
              <Play className="h-4 w-4" />
              <span>Start Timed Mock Test</span>
            </button>
          </div>
        </div>
      )}

      {mode === 'mock' && mockStage === 'active' && currentMockQuestion && (
        <div className="space-y-4">
          {/* Exam Control Bar */}
          <div
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-3"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <div className="flex items-center gap-4 text-sm font-mono">
              <span
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 font-semibold"
                style={{
                  borderColor: secondsLeft < 180 ? 'var(--phys-critical)' : 'var(--border-subtle)',
                  color: secondsLeft < 180 ? 'var(--phys-critical)' : 'var(--phys-signal)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <Clock className="h-4 w-4" />
                <span>{formatClock(secondsLeft)}</span>
              </span>
              <span style={{ color: 'var(--text-secondary)' }}>
                Question {mockIndex + 1} / {mockPaper.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setMockStage('submitted')}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--phys-expansion)' }}
            >
              Submit Mock Test
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Active Question Pane */}
            <div className="space-y-4 lg:col-span-8">
              <QuestionCard
                question={currentMockQuestion}
                numberLabel={`Q${mockIndex + 1}`}
                answer={mockAnswers[currentMockQuestion.id]}
                revealResult={false}
                onSelectOption={(optIdx) =>
                  setMockAnswers((prev) => ({
                    ...prev,
                    [currentMockQuestion.id]: { selectedIndex: optIdx },
                  }))
                }
                onChangeNat={(val) =>
                  setMockAnswers((prev) => ({
                    ...prev,
                    [currentMockQuestion.id]: { natValue: val },
                  }))
                }
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setMockMarked((prev) => ({
                        ...prev,
                        [currentMockQuestion.id]: !prev[currentMockQuestion.id],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium"
                    style={{
                      borderColor: mockMarked[currentMockQuestion.id]
                        ? 'var(--phys-shock)'
                        : 'var(--border-subtle)',
                      color: mockMarked[currentMockQuestion.id]
                        ? 'var(--phys-shock)'
                        : 'var(--text-secondary)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>
                      {mockMarked[currentMockQuestion.id] ? 'Marked for Review' : 'Mark for Review'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setMockAnswers((prev) => {
                        const copy = { ...prev };
                        delete copy[currentMockQuestion.id];
                        return copy;
                      })
                    }
                    className="rounded-lg border px-3.5 py-2 text-xs font-medium"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Clear Response
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={mockIndex === 0}
                    onClick={() => setMockIndex((i) => Math.max(0, i - 1))}
                    className="rounded-lg border px-4 py-2 text-xs font-semibold disabled:opacity-40"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={mockIndex >= mockPaper.length - 1}
                    onClick={() => setMockIndex((i) => Math.min(mockPaper.length - 1, i + 1))}
                    className="rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
                    style={{ backgroundColor: 'var(--phys-signal)' }}
                  >
                    Next Question
                  </button>
                </div>
              </div>
            </div>

            {/* Question Palette */}
            <aside
              className="rounded-xl border p-4 lg:col-span-4"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div
                className="mb-3 text-xs font-mono font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                QUESTION PALETTE
              </div>
              <div className="grid grid-cols-5 gap-2">
                {mockPaper.map((q, idx) => {
                  const answered = hasAnswerValue(q, mockAnswers[q.id]);
                  const marked = Boolean(mockMarked[q.id]);
                  const isCurrent = idx === mockIndex;
                  let bg = 'var(--bg-canvas)';
                  let color = 'var(--text-secondary)';
                  if (marked) {
                    bg = 'color-mix(in srgb, var(--phys-shock) 22%, transparent)';
                    color = 'var(--phys-shock)';
                  } else if (answered) {
                    bg = 'color-mix(in srgb, var(--phys-expansion) 20%, transparent)';
                    color = 'var(--phys-expansion)';
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setMockIndex(idx)}
                      className="rounded-lg border py-2 text-xs font-mono font-semibold transition-transform"
                      style={{
                        borderColor: isCurrent ? 'var(--phys-signal)' : 'var(--border-subtle)',
                        borderWidth: isCurrent ? '2px' : '1px',
                        backgroundColor: bg,
                        color,
                      }}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div
                className="mt-4 space-y-1.5 border-t pt-3 text-xs"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <div className="flex items-center justify-between">
                  <span>Answered</span>
                  <span className="font-mono" style={{ color: 'var(--phys-expansion)' }}>
                    {mockPaper.filter((q) => hasAnswerValue(q, mockAnswers[q.id])).length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Marked for Review</span>
                  <span className="font-mono" style={{ color: 'var(--phys-shock)' }}>
                    {mockPaper.filter((q) => mockMarked[q.id]).length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Unanswered</span>
                  <span className="font-mono">
                    {mockPaper.filter((q) => !hasAnswerValue(q, mockAnswers[q.id])).length}
                  </span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      {mode === 'mock' && mockStage === 'submitted' && (
        <div className="space-y-6">
          {/* Score Report */}
          <div
            className="rounded-2xl border p-6"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Award className="h-7 w-7" style={{ color: 'var(--phys-signal)' }} />
                <div>
                  <h2 className="text-xl font-bold">GATE Mock Score Report</h2>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Evaluated with official GATE MCQ negative marking (−⅓ / −⅔) and zero NAT
                    penalty.
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMockStage('setup')}
                  className="rounded-lg border px-4 py-2 text-xs font-semibold"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-canvas)',
                  }}
                >
                  Change Preset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextSeed = mockSeed + 13;
                    setMockSeed(nextSeed);
                    startMockTest(nextSeed);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--phys-signal)' }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>New Shuffled Mock</span>
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div
                className="rounded-xl border p-4"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                  NET SCORE
                </div>
                <div
                  className="mt-1 text-2xl font-bold font-mono"
                  style={{ color: 'var(--phys-signal)' }}
                >
                  {Math.round(mockSummary.netScore * 100) / 100} / {mockSummary.maxScore}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {Math.round(mockSummary.percentage * 10) / 10}% overall
                </div>
              </div>

              <div
                className="rounded-xl border p-4"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                  ACCURACY
                </div>
                <div className="mt-1 text-2xl font-bold font-mono">
                  {Math.round(mockSummary.accuracyPct)}%
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {mockSummary.correctCount} right • {mockSummary.wrongCount} wrong
                </div>
              </div>

              <div
                className="rounded-xl border p-4"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                  POSITIVE / PENALTY
                </div>
                <div className="mt-1 text-lg font-bold font-mono">
                  <span style={{ color: 'var(--phys-expansion)' }}>
                    +{Math.round(mockSummary.positiveMarks * 100) / 100}
                  </span>{' '}
                  /{' '}
                  <span style={{ color: 'var(--phys-critical)' }}>
                    −{Math.round(mockSummary.negativeMarks * 100) / 100}
                  </span>
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {mockSummary.unattemptedCount} unattempted
                </div>
              </div>

              <div
                className="rounded-xl border p-4"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                  UNITS SAMPLED
                </div>
                <div className="mt-1 text-2xl font-bold font-mono">
                  {Object.keys(mockSummary.bySection).length}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Full solutions unlocked below
                </div>
              </div>
            </div>

            {/* Section Breakdown */}
            <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {Object.entries(mockSummary.bySection).map(([secId, stats]) => {
                if (!stats) return null;
                const meta = GATE_QUIZ_SECTIONS.find((s) => s.id === secId);
                return (
                  <div
                    key={secId}
                    className="rounded-lg border px-3 py-2 text-xs"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-canvas)',
                    }}
                  >
                    <div className="font-semibold">{meta?.shortTitle ?? secId}</div>
                    <div className="mt-1 font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {Math.round(stats.netScore * 100) / 100}/{stats.maxScore} • {stats.correct}✓{' '}
                      {stats.wrong}✗
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Solution Review */}
          <div className="grid gap-4">
            {mockPaper.map((q, idx) => (
              <QuestionCard
                key={q.id}
                question={q}
                numberLabel={`Q${idx + 1}`}
                answer={mockAnswers[q.id]}
                revealResult
                readOnly
                scoreResult={mockSummary.perQuestion[q.id]}
                onSelectOption={() => {}}
                onChangeNat={() => {}}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
