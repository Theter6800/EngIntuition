export type GateQuizSectionId =
  | 'aptitude'
  | 'math'
  | 'mechanics'
  | 'som'
  | 'tom-design'
  | 'fluids'
  | 'heat-transfer'
  | 'thermo'
  | 'manufacturing'
  | 'industrial';

export interface GateQuizSectionMeta {
  id: GateQuizSectionId;
  title: string;
  shortTitle: string;
  bookPart: string;
  bookUnit: string;
  description: string;
}

export interface GateNatAnswer {
  target: number;
  tolerancePct?: number;
  toleranceAbs?: number;
  unit?: string;
}

export interface GateQuizQuestion {
  id: string;
  sectionId: GateQuizSectionId;
  source: string;
  marks: 1 | 2;
  prompt: string;
  options: string[];
  correctIndex: number;
  natAnswer?: GateNatAnswer;
  explanation: string;
  explainerSlug?: string;
}

export interface GateAttemptAnswer {
  selectedIndex?: number;
  natValue?: string;
}

export type GateQuestionOutcome = 'correct' | 'wrong' | 'unattempted';

export interface GateQuestionScoreResult {
  questionId: string;
  outcome: GateQuestionOutcome;
  marksAwarded: number;
  maxMarks: number;
}

export interface GateSectionBreakdown {
  correct: number;
  wrong: number;
  unattempted: number;
  netScore: number;
  maxScore: number;
}

export interface GateAttemptSummary {
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  wrongCount: number;
  unattemptedCount: number;
  positiveMarks: number;
  negativeMarks: number;
  netScore: number;
  maxScore: number;
  percentage: number;
  accuracyPct: number;
  perQuestion: Record<string, GateQuestionScoreResult>;
  bySection: Partial<Record<GateQuizSectionId, GateSectionBreakdown>>;
}

export interface GateQuestionFilter {
  sectionId?: GateQuizSectionId | 'all';
  marks?: 'all' | 1 | 2;
  questionType?: 'all' | 'mcq' | 'nat';
  linkedOnly?: boolean;
  search?: string;
}

export function isGateNatQuestion(q: Pick<GateQuizQuestion, 'natAnswer'>): boolean {
  return Boolean(q.natAnswer);
}

/**
 * Checks whether a user-entered numerical answer satisfies the GATE NAT tolerance.
 */
export function isGateNatCorrect(
  rawValue: string | number,
  q: Pick<GateQuizQuestion, 'natAnswer'>,
): boolean {
  if (!q.natAnswer) return false;
  const parsed = typeof rawValue === 'number' ? rawValue : Number(rawValue.trim());
  if (!Number.isFinite(parsed) || (typeof rawValue === 'string' && rawValue.trim() === '')) {
    return false;
  }
  const { target, tolerancePct = 2.0, toleranceAbs = 1e-4 } = q.natAnswer;
  const allowedDiff = Math.max(toleranceAbs, Math.abs(target) * (tolerancePct / 100));
  return Math.abs(parsed - target) <= allowedDiff;
}

/**
 * Scores a single GATE question using official negative marking rules:
 * - MCQ: +marks if right, -marks/3 if wrong, 0 if unattempted.
 * - NAT: +marks if within tolerance, 0 if wrong or unattempted (no negative marking).
 */
export function evaluateGateQuestion(
  q: GateQuizQuestion,
  answer?: GateAttemptAnswer,
): GateQuestionScoreResult {
  if (q.natAnswer) {
    const trimmed = answer?.natValue?.trim() ?? '';
    if (trimmed === '') {
      return { questionId: q.id, outcome: 'unattempted', marksAwarded: 0, maxMarks: q.marks };
    }
    const ok = isGateNatCorrect(trimmed, q);
    return {
      questionId: q.id,
      outcome: ok ? 'correct' : 'wrong',
      marksAwarded: ok ? q.marks : 0,
      maxMarks: q.marks,
    };
  }

  const sel = answer?.selectedIndex;
  if (sel === undefined || sel < 0) {
    return { questionId: q.id, outcome: 'unattempted', marksAwarded: 0, maxMarks: q.marks };
  }

  if (sel === q.correctIndex) {
    return { questionId: q.id, outcome: 'correct', marksAwarded: q.marks, maxMarks: q.marks };
  }

  return {
    questionId: q.id,
    outcome: 'wrong',
    marksAwarded: -(q.marks / 3),
    maxMarks: q.marks,
  };
}

export function scoreGateAttempt(
  questions: GateQuizQuestion[],
  answers: Record<string, GateAttemptAnswer>,
): GateAttemptSummary {
  let correctCount = 0;
  let wrongCount = 0;
  let unattemptedCount = 0;
  let positiveMarks = 0;
  let negativeMarks = 0;
  let maxScore = 0;

  const perQuestion: Record<string, GateQuestionScoreResult> = {};
  const bySection: Partial<Record<GateQuizSectionId, GateSectionBreakdown>> = {};

  for (const q of questions) {
    const res = evaluateGateQuestion(q, answers[q.id]);
    perQuestion[q.id] = res;
    maxScore += q.marks;

    const sec =
      bySection[q.sectionId] ??
      (bySection[q.sectionId] = {
        correct: 0,
        wrong: 0,
        unattempted: 0,
        netScore: 0,
        maxScore: 0,
      });
    sec.maxScore += q.marks;

    if (res.outcome === 'correct') {
      correctCount += 1;
      positiveMarks += res.marksAwarded;
      sec.correct += 1;
      sec.netScore += res.marksAwarded;
    } else if (res.outcome === 'wrong') {
      wrongCount += 1;
      negativeMarks += Math.abs(res.marksAwarded);
      sec.wrong += 1;
      sec.netScore += res.marksAwarded;
    } else {
      unattemptedCount += 1;
      sec.unattempted += 1;
    }
  }

  const attemptedCount = correctCount + wrongCount;
  const netScore = positiveMarks - negativeMarks;
  const percentage = maxScore > 0 ? (netScore / maxScore) * 100 : 0;
  const accuracyPct = attemptedCount > 0 ? (correctCount / attemptedCount) * 100 : 0;

  return {
    totalQuestions: questions.length,
    attemptedCount,
    correctCount,
    wrongCount,
    unattemptedCount,
    positiveMarks,
    negativeMarks,
    netScore,
    maxScore,
    percentage,
    accuracyPct,
    perQuestion,
    bySection,
  };
}

export function filterGateQuestions(
  questions: GateQuizQuestion[],
  filter: GateQuestionFilter,
): GateQuizQuestion[] {
  const query = filter.search?.trim().toLowerCase() ?? '';
  return questions.filter((q) => {
    if (filter.sectionId && filter.sectionId !== 'all' && q.sectionId !== filter.sectionId) {
      return false;
    }
    if (filter.marks && filter.marks !== 'all' && q.marks !== filter.marks) {
      return false;
    }
    if (filter.questionType === 'mcq' && isGateNatQuestion(q)) {
      return false;
    }
    if (filter.questionType === 'nat' && !isGateNatQuestion(q)) {
      return false;
    }
    if (filter.linkedOnly && !q.explainerSlug) {
      return false;
    }
    if (query) {
      const hay = `${q.prompt} ${q.source} ${q.explanation}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/**
 * Builds a balanced mock paper ordered with General Aptitude first (matching GATE),
 * then shuffled technical questions sampled cleanly without replacement.
 */
export function buildMockPaper(
  questions: GateQuizQuestion[],
  targetCount: number,
  seed = 42,
): GateQuizQuestion[] {
  const count = Math.max(1, Math.min(targetCount, questions.length));
  const rng = seededRandom(seed);

  const shuffle = <T>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const aptitude = shuffle(questions.filter((q) => q.sectionId === 'aptitude'));
  const technical = shuffle(questions.filter((q) => q.sectionId !== 'aptitude'));

  const desiredGa = Math.min(aptitude.length, Math.max(1, Math.round(count * 0.15)));
  const selectedGa = aptitude.slice(0, desiredGa);
  const selectedTech = technical.slice(0, count - selectedGa.length);
  const remainingGa = aptitude.slice(selectedGa.length);

  return [...selectedGa, ...selectedTech, ...remainingGa].slice(0, count);
}
