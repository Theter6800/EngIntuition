import { describe, expect, it } from 'vitest';
import {
  buildMockPaper,
  evaluateGateQuestion,
  filterGateQuestions,
  type GateQuizQuestion,
  isGateNatCorrect,
  scoreGateAttempt,
} from '../quiz/gateQuiz';

const SAMPLE_QUESTIONS: GateQuizQuestion[] = [
  {
    id: 'q-mcq-1m',
    sectionId: 'aptitude',
    source: 'Test 1 Q1',
    marks: 1,
    prompt: '1-mark MCQ question',
    options: ['A', 'B', 'C', 'D'],
    correctIndex: 1,
    explanation: 'Option B is correct.',
  },
  {
    id: 'q-mcq-2m',
    sectionId: 'som',
    source: 'SOM Test 1 Q14',
    marks: 2,
    prompt: '2-mark MCQ question',
    options: ['10', '20', '30', '40'],
    correctIndex: 2,
    explanation: 'Option C is correct.',
    explainerSlug: 'torsion-pressure-vessels',
  },
  {
    id: 'q-nat-2m',
    sectionId: 'thermo',
    source: 'Mock 4 Q21',
    marks: 2,
    prompt: '2-mark NAT question',
    options: [],
    correctIndex: -1,
    natAnswer: { target: 1.8258, toleranceAbs: 0.04 },
    explanation: 'Target is 1.8258.',
    explainerSlug: 'heat-engine-carnot-cop',
  },
];

describe('GATE Quiz Engine', () => {
  it('applies exact +1/-1/3 and +2/-2/3 MCQ marking and zero negative marking for NAT', () => {
    const mcq1Wrong = evaluateGateQuestion(SAMPLE_QUESTIONS[0], { selectedIndex: 0 });
    expect(mcq1Wrong.outcome).toBe('wrong');
    expect(mcq1Wrong.marksAwarded).toBeCloseTo(-1 / 3, 6);

    const mcq2Wrong = evaluateGateQuestion(SAMPLE_QUESTIONS[1], { selectedIndex: 0 });
    expect(mcq2Wrong.outcome).toBe('wrong');
    expect(mcq2Wrong.marksAwarded).toBeCloseTo(-2 / 3, 6);

    const natWrong = evaluateGateQuestion(SAMPLE_QUESTIONS[2], { natValue: '3.5' });
    expect(natWrong.outcome).toBe('wrong');
    expect(natWrong.marksAwarded).toBe(0);

    const natRight = evaluateGateQuestion(SAMPLE_QUESTIONS[2], { natValue: '1.83' });
    expect(natRight.outcome).toBe('correct');
    expect(natRight.marksAwarded).toBe(2);
  });

  it('rejects empty or non-numeric NAT submissions', () => {
    expect(isGateNatCorrect('', SAMPLE_QUESTIONS[2])).toBe(false);
    expect(isGateNatCorrect('abc', SAMPLE_QUESTIONS[2])).toBe(false);
    expect(evaluateGateQuestion(SAMPLE_QUESTIONS[2], { natValue: '   ' }).outcome).toBe(
      'unattempted',
    );
  });

  it('computes net score, negative marks, accuracy, and section breakdowns', () => {
    const summary = scoreGateAttempt(SAMPLE_QUESTIONS, {
      'q-mcq-1m': { selectedIndex: 1 }, // +1
      'q-mcq-2m': { selectedIndex: 0 }, // -2/3
      'q-nat-2m': { natValue: '1.825' }, // +2
    });

    expect(summary.totalQuestions).toBe(3);
    expect(summary.attemptedCount).toBe(3);
    expect(summary.correctCount).toBe(2);
    expect(summary.wrongCount).toBe(1);
    expect(summary.positiveMarks).toBeCloseTo(3, 6);
    expect(summary.negativeMarks).toBeCloseTo(2 / 3, 6);
    expect(summary.netScore).toBeCloseTo(2 + 1 / 3, 6);
    expect(summary.maxScore).toBe(5);
    expect(summary.accuracyPct).toBeCloseTo((2 / 3) * 100, 4);
    expect(summary.bySection.thermo?.correct).toBe(1);
    expect(summary.bySection.som?.wrong).toBe(1);
  });

  it('filters by section, marks, question type, linked visualizer, and text search', () => {
    expect(filterGateQuestions(SAMPLE_QUESTIONS, { sectionId: 'som' })).toHaveLength(1);
    expect(filterGateQuestions(SAMPLE_QUESTIONS, { marks: 2 })).toHaveLength(2);
    expect(filterGateQuestions(SAMPLE_QUESTIONS, { questionType: 'nat' })).toHaveLength(1);
    expect(filterGateQuestions(SAMPLE_QUESTIONS, { linkedOnly: true })).toHaveLength(2);
    expect(filterGateQuestions(SAMPLE_QUESTIONS, { search: '1.8258' })).toHaveLength(1);
  });

  it('builds deterministic GATE mock papers placing aptitude questions first', () => {
    const paper = buildMockPaper(SAMPLE_QUESTIONS, 3, 123);
    expect(paper).toHaveLength(3);
    expect(paper[0].sectionId).toBe('aptitude');
    const paper2 = buildMockPaper(SAMPLE_QUESTIONS, 3, 123);
    expect(paper.map((q) => q.id)).toEqual(paper2.map((q) => q.id));
  });
});
