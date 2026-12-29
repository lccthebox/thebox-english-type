'use client';

import { ArrowRight, Check, GraduationCap, RotateCcw, Share2, Sparkles, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { initializeAnalytics, trackEvent } from './analytics';
import { CharacterSprite, preloadCharacter } from './character-sprite';
import { QUESTIONS, RESULTS, TIE_BREAK_OPTIONS, type TypeId } from './quiz-data';
import { addScore, determineOutcome, type Scores } from './scoring';

type Screen = 'intro' | 'quiz' | 'experience' | 'tiebreaker' | 'result';
const EMPTY_SCORES: Scores = { guide: 0, hideout: 0, field: 0, rehearsal: 0, quest: 0 };
const STUDY_METHODS = ['학교 수업·시험 준비', '책·앱·영상으로 독학', '학원·과외', '회화스터디·전화·화상영어', '여행·업무·일상에서 사용', '기타', '뚜렷한 경험 없음'] as const;

export default function Home() {
  const [screen, setScreen] = useState<Screen>('intro');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [scores, setScores] = useState<Scores>(EMPTY_SCORES);
  const [winners, setWinners] = useState<readonly TypeId[]>(['guide']);
  const [secondaryTypes, setSecondaryTypes] = useState<readonly TypeId[]>([]);
  const [tieCandidates, setTieCandidates] = useState<readonly TypeId[]>([]);
  const [tieBreakReason, setTieBreakReason] = useState('');
  const [isResolvingTie, setIsResolvingTie] = useState(false);
  const tieResolutionLock = useRef(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Readonly<Record<number, number>>>({});
  const [studyMethods, setStudyMethods] = useState<readonly string[]>([]);
  const question = QUESTIONS[questionIndex];

  useEffect(() => initializeAnalytics(), []);

  function start(): void {
    trackEvent('quiz_start');
    tieResolutionLock.current = false; setIsResolvingTie(false); setScores(EMPTY_SCORES); setQuestionIndex(0); setSelected(null); setAnswers({}); setStudyMethods([]); setSecondaryTypes([]); setTieCandidates([]); setTieBreakReason(''); setScreen('quiz');
  }

  function answer(optionIndex: number): void {
    if (!question || selected) return;
    const option = question.options[optionIndex];
    if (!option) return;
    setSelected(optionIndex + 1);
    const nextScores = addScore(scores, option.type);
    setAnswers((current) => ({ ...current, [questionIndex + 1]: optionIndex }));
    window.setTimeout(() => {
      if (questionIndex === QUESTIONS.length - 1) {
        setScores(nextScores); setScreen('experience');
      } else {
        setScores(nextScores); setQuestionIndex((current) => current + 1); setSelected(null); window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }, 240);
  }

  async function showResult(): Promise<void> {
    const outcome = determineOutcome(scores);
    if (outcome.kind === 'tie') {
      setTieCandidates(outcome.candidates);
      setScreen('tiebreaker');
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const primaryType = outcome.primary;
    await preloadCharacter(RESULTS[primaryType].sprite);
    setWinners([primaryType]);
    setSecondaryTypes(outcome.secondary);
    trackEvent('quiz_complete', { result_type: primaryType, is_tie: false });
    setScreen('result'); window.scrollTo({ top: 0, behavior: 'auto' });
  }

  async function resolveTie(type: TypeId | null): Promise<void> {
    if (tieResolutionLock.current) return;
    tieResolutionLock.current = true;
    setIsResolvingTie(true);
    const primaryType = type ?? tieCandidates[0] ?? 'guide';
    await preloadCharacter(RESULTS[primaryType].sprite);
    setWinners(type ? [type] : tieCandidates);
    setSecondaryTypes(type ? tieCandidates.filter((candidate) => candidate !== type) : []);
    setTieBreakReason(type ? `${tieCandidates.map((candidate) => RESULTS[candidate].name).join('·')} 점수가 같았지만, 마지막 질문에서 ${RESULTS[type].name}의 조건을 우선 선택했어요.` : '공동 1위 성향의 우선순위를 정하지 않아 복합형 결과로 보여드려요.');
    trackEvent('quiz_complete', { result_type: type ?? 'composite', is_tie: true });
    setScreen('result');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  return (
    <main className="site-shell">
      <header className="masthead">
        <button className="brand" type="button" onClick={() => setScreen('intro')} aria-label="처음 화면으로"><span className="brand-hook">내가 말을 못 하는 진짜 이유?</span><span className="brand-title">더박스 영어회화 유형 진단</span></button>
        <span className="issue">TYPE TEST · 20 QUESTIONS</span>
      </header>
      {screen === 'intro' && (
        <section className="intro stage" aria-labelledby="intro-title">
          <div className="intro-copy">
            <span className="eyebrow"><Sparkles size={16} /> 3분이면 발견하는 나의 영어 환경</span>
            <h1 id="intro-title">나는 어떤 환경에서<br /><em>영어를 가장 잘 배울까?</em></h1>
            <div className="intro-guide">
              <p className="intro-question">“왜 나는 영어 공부를 오래 해도 안 늘지?”</p>
              <p className="intro-answer">원인은 의지가 아니라 <strong>나에게 안 맞는 공부 방식</strong> 때문일 수 있어요.</p>
              <p className="intro-guide-label">이번 테스트는 ‘솔직함’이 생명!</p>
              <ul>
                <li>바람직해 보이는 답보다는 <strong>평소 진짜 내 모습</strong>대로!</li>
                <li>고민된다면 <strong>조금 더 자주 행동하는 쪽</strong>을 빠르게 선택해 보세요.</li>
              </ul>
            </div>
            <Button className="primary-action" size="lg" onClick={start}>테스트 시작하기 <ArrowRight aria-hidden="true" /></Button>
          </div>
          <div className="intro-art" aria-hidden="true">
            <span className="art-sticker sticker-one">NO WRONG<br />ANSWERS!</span>
            <CharacterSprite position={[0, 1]} label="" className="hero-sprite" />
            <span className="art-sticker sticker-two">READY?</span>
          </div>
        </section>
      )}
      {screen === 'quiz' && question && (
        <section className="quiz-stage" aria-labelledby="question-title">
          <div className="part-label">PART {question.part}. {question.part === 1 ? '평소의 나는?' : '영어 앞에서는 어떤 내가 될까?'}</div>
          <div className="progress-copy"><span>{String(questionIndex + 1).padStart(2, '0')} / 20</span><span>평소의 내 모습에 더 가까운 답을 골라주세요</span></div>
          <Progress value={(questionIndex + 1) * 5} aria-label={`20문항 중 ${questionIndex + 1}번째`} className="quiz-progress" />
          <article className="question-card" key={questionIndex} aria-live="polite">
            <h2 id="question-title">{question.prompt}</h2>
            <div className="choices">
              {question.options.map((option, index) => (
                <button key={option.label} type="button" className="choice" data-selected={selected === index + 1} onClick={() => answer(index)} disabled={selected !== null}>
                  <span className="choice-index">{String(index + 1).padStart(2, '0')}</span><span>{option.label}</span><span className="choice-check" aria-hidden="true"><Check /></span>
                </button>
              ))}
            </div>
          </article>
        </section>
      )}
      {screen === 'experience' && (
        <section className="quiz-stage experience-stage" aria-labelledby="experience-title">
          <article className="question-card">
            <span className="part-label">LAST STEP · 점수에는 반영되지 않아요</span>
            <h2 id="experience-title">지금까지 해본 영어공부 방법을 모두 골라주세요.</h2>
            <div className="method-grid">{STUDY_METHODS.map((method) => <button key={method} type="button" className="method-choice" data-selected={studyMethods.includes(method)} onClick={() => setStudyMethods((current) => current.includes(method) ? current.filter((item) => item !== method) : [...current, method])}><Check aria-hidden="true" />{method}</button>)}</div>
            <Button className="primary-action" disabled={studyMethods.length === 0} onClick={() => void showResult()}>결과 확인하기 <ArrowRight aria-hidden="true" /></Button>
          </article>
        </section>
      )}
      {screen === 'tiebreaker' && <TieBreakerScreen candidates={tieCandidates} isResolving={isResolvingTie} choose={(type) => void resolveTie(type)} />}
      {screen === 'result' && <ResultScreen types={winners} secondaryTypes={secondaryTypes} tieBreakReason={tieBreakReason} answers={answers} restart={start} />}
      <p className="site-copyright">© THEBOX. All rights reserved.</p>
    </main>
  );
}

function TieBreakerScreen({ candidates, isResolving, choose }: { readonly candidates: readonly TypeId[]; readonly isResolving: boolean; readonly choose: (type: TypeId | null) => void }) {
  return (
    <section className="quiz-stage tiebreaker-stage" aria-labelledby="tiebreaker-title">
      <article className="question-card">
        <span className="part-label">FINAL CHOICE · 점수에는 반영되지 않아요</span>
        <h2 id="tiebreaker-title">마지막으로,{`\n`}지금 나에게 더{`\u00a0`}먼저 필요한 조건은?</h2>
        <p className="tiebreaker-help">영어로 말하는 시간과 난이도는 같다고 생각해주세요.</p>
        <div className="tie-choices">
          {candidates.map((type, index) => {
            const option = TIE_BREAK_OPTIONS[type];
            return <button key={type} type="button" className="tie-choice" onClick={() => choose(type)} disabled={isResolving}><span className="choice-index">{String(index + 1).padStart(2, '0')}</span><span><strong>{option.title}</strong><small>{option.description}</small></span><ArrowRight aria-hidden="true" /></button>;
          })}
        </div>
        <button className="skip-tiebreaker" type="button" onClick={() => choose(null)} disabled={isResolving}>우선순위를 정하지 않고 복합형 결과 보기</button>
      </article>
    </section>
  );
}

function ResultScreen({ types, secondaryTypes, tieBreakReason, answers, restart }: { readonly types: readonly TypeId[]; readonly secondaryTypes: readonly TypeId[]; readonly tieBreakReason: string; readonly answers: Readonly<Record<number, number>>; readonly restart: () => void }) {
  const type = types[0] ?? 'guide';
  const result = RESULTS[type];
  const [shareStatus, setShareStatus] = useState('');
  const typeNames = types.map((item) => RESULTS[item].name);
  const personalNote = answers[1] === 0 && answers[13] === 0
    ? { title: '평소에는 즉흥적인데, 영어 앞에서는 준비 시간이 필요해요.', body: '일상에서는 “일단 움직여보자”는 쪽을 골랐지만, 영어로 말할 때는 내용을 먼저 정리하는 쪽을 선택했어요. 평소의 행동 방식과 영어 앞에서 편하게 느끼는 조건이 조금 다르게 나타났네요.' }
    : answers[4] === 0 && answers[15] === 0
      ? { title: '마음은 사람과 풀지만, 영어로 할 말은 먼저 정리하고 싶어요.', body: '복잡한 마음은 편한 사람과 나누는 쪽을 골랐고, 영어로 말하기 전에는 내 이야기를 메모할 시간을 선택했어요. 함께하는 사람도 중요하지만, 바로 대답해야 한다는 부담은 덜고 싶은 모습이에요.' }
      : null;

  async function shareTest(): Promise<void> {
    trackEvent('share_click', { result_type: type });
    const url = new URL(window.location.pathname, window.location.origin).href;
    if (navigator.share) {
      try {
        await navigator.share({ title: '나의 영어 성향 테스트', text: '나는 어떤 환경에서 영어를 가장 잘 배울까?', url });
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
      }
      return;
    }
    await navigator.clipboard.writeText(url);
    setShareStatus('첫 페이지 링크를 복사했어요!');
  }

  function restartFromTop(): void {
    restart();
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));
  }

  return (
    <section className="result-stage" data-type={type} aria-labelledby="result-title">
      <div className="result-hero"><div><span className="eyebrow">{types.length > 1 ? 'YOUR ENGLISH TYPES ARE' : 'YOUR ENGLISH TYPE IS'}</span><h1 id="result-title">{types.length > 1 ? '복합형' : result.name}</h1><p className="result-headline">{types.length > 1 ? `${typeNames.join(' × ')} 성향이 함께 나타났어요` : result.headline}</p><div className="tags">{result.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div></div><CharacterSprite position={result.sprite} label={`${result.name} 더박스 캐릭터`} className="result-sprite" /></div>
      {tieBreakReason && <p className="result-basis">{tieBreakReason}</p>}
      {secondaryTypes.length > 0 && <section className="secondary-note"><span>가깝게 나타난 성향</span><strong>{secondaryTypes.map((item) => RESULTS[item].name).join(' · ')} 성향도 가까웠어요.</strong><p>{secondaryTypes.length === 1 ? TIE_BREAK_OPTIONS[secondaryTypes[0]].description : '대표 유형의 조건뿐 아니라, 위 성향에 맞는 환경도 비슷한 빈도로 선택했어요. 하나로 단정하기보다 함께 참고해보세요.'}</p></section>}
      {personalNote && <section className="personal-note"><span>평소의 나와 영어 앞의 나</span><strong>{personalNote.title}</strong><p>{personalNote.body}</p></section>}
      <article className="result-story">
        <p className="result-intro">{result.intro}</p>
        <div className="result-grid">
          <section className="moment-card"><span>이런 순간, 나 같지 않나요?</span><strong>{result.momentQuote}</strong><p>{result.moment}</p></section>
          <aside className="grow-card"><span className="grow-label">이런 환경에서 잘 자라요</span><ul>{result.grows.map((item) => <li key={item}><Check aria-hidden="true" /><span>{item.replace(/ (\S+)$/, '\u00a0$1')}</span></li>)}</ul></aside>
        </div>
        <p className="result-fit">{result.fit}</p>
      </article>
      <section className="friction-card"><span>반대로, 이런 환경은 답답할 수 있어요</span><p>{result.friction}</p></section>
      <blockquote>{result.closing}</blockquote>
      <section className="result-guide" aria-labelledby="result-guide-title">
        <span className="result-guide-kicker">이번 답변을 바탕으로 먼저 시도해볼 방법</span>
        <h2 id="result-guide-title">{result.name} — {result.guideTitle}</h2>
        <h3>{result.guideHeadline}</h3>
        <div className="result-guide-body">{result.guideBody.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
        <div className="result-mission"><span>오늘의 작은 미션</span><strong>{result.mission}</strong></div>
      </section>
      <div className="result-actions">
        <a className="consult-action study-action" href="https://lccthebox.github.io/thebox/intro" target="_blank" rel="noreferrer" onClick={() => trackEvent('consultation_click', { consultation_type: 'study', result_type: type })}><Users aria-hidden="true" /> 스터디 상담하기</a>
        <a className="consult-action academy-action" href="https://lccthebox.github.io/thebox/academy" target="_blank" rel="noreferrer" onClick={() => trackEvent('consultation_click', { consultation_type: 'academy', result_type: type })}><GraduationCap aria-hidden="true" /> 아카데미 상담하기</a>
        <button className="share-action" type="button" onClick={() => void shareTest()}><Share2 aria-hidden="true" /> 친구에게 공유하기</button>
      </div>
      <p className="share-status" aria-live="polite">{shareStatus}</p>
      <Button className="restart-action" variant="outline" size="lg" onClick={restartFromTop}><RotateCcw aria-hidden="true" /> 다시 테스트하기</Button>
      <p className="test-disclaimer">이 테스트는 일상과 영어 상황에서 드러난 선호를 살펴보는 오락형 성향 테스트입니다. MBTI 검사나 심리 진단, 학습 효과를 검증하는 검사는 아닙니다.</p>
    </section>
  );
}
