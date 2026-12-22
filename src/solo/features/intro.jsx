// ─────────────────────────────────────────────────────────────────────────────
// features/intro — 게임 프레임 화면들.
//   StartScreen : 시작(수사 시작·이어하기)
//   BriefingVN  : 브리핑(역전재판식 VN 시퀀스)
//   EventVN     : 중간 사건(1차 심문 완료 후 부검 소견 → 살인 전환)
//   EndingScreen: 엔딩(정/오답 + 사건 전말 + 타임라인)
// ─────────────────────────────────────────────────────────────────────────────
import { useRef, useState } from 'react';
import { briefing, victim, suspects, soloContent, locations } from '../content.js';
import { howToGetByTalk } from '../interrogation.js';
import { cast, t } from '../../data/cast.js';
import { isUiTap, REVEAL, TIMELINE, TIMELINE_CLUES, CONFRONT } from '../lib/game.js';
import { BriefingArt, EndingArt, StandingFigure } from '../art.jsx';
import { DialogueBox } from '../vn.jsx';

// ── 시작 화면 — 수사 시작 / 이어하기 ─────────────────────────────────────────
//   처음부터 다시 하는 두 단추는 한 번 묻는다 — 공개 화면에서 누르면 곧장 지워지던 것(디자인 점검).
//   이 화면은 공용 확인 창이 뜨지 않는 자리라 화면 안에서 묻는다.
export function StartScreen({ started, continueCount, onStart, onContinue, onReset }) {
  const [ask, setAsk] = useState(null); // 'start' | 'reset' | null
  const hasSave = started || continueCount > 0;
  const guard = (kind, fn) => () => (hasSave ? setAsk(kind) : fn());
  return (
    <div className="solo-wrap">
      <div className="s-start">
        <div className="s-rain" aria-hidden="true">
          {Array.from({ length: 24 }).map((_, i) => (
            <span key={i} style={{
              left: `${(i * 4.3 + (i % 5) * 3) % 100}%`,
              height: `${9 + (i % 4) * 7}px`,
              animationDuration: `${1.2 + (i % 6) * 0.32}s`,
              animationDelay: `${(i % 8) * 0.45}s`,
            }} />
          ))}
        </div>
        <div className="s-eye">Crime Scene · Solo</div>
        <div className="s-title">{briefing.title}</div>
        <div className="s-sub">{briefing.subtitle}</div>
        {ask ? (
          <div className="s-start-ask" role="alertdialog" aria-label="처음부터 다시">
            <p>지금까지의 수사 기록이 모두 사라집니다. 처음부터 다시 할까요?</p>
            <div className="s-start-ask-row">
              <button className="s-btn" onClick={() => { const k = ask; setAsk(null); (k === 'start' ? onStart : onReset)(); }}>처음부터</button>
              <button className="s-btn ghost" onClick={() => setAsk(null)}>취소</button>
            </div>
          </div>
        ) : (
          <>
            {/* 이어하기가 있으면 그게 먼저 — 처음부터는 한 번 묻는다 */}
            {continueCount > 0 && (
              <button className="s-btn" onClick={onContinue}>이어하기 (단서 {continueCount})</button>
            )}
            <button className={continueCount > 0 ? 's-link' : 's-btn'} style={continueCount > 0 ? { marginTop: 14 } : undefined}
              onClick={guard('start', onStart)}>
              {hasSave ? '새 수사 시작 (처음부터)' : '수사 시작'}
            </button>
            {hasSave && (
              <button className="s-link" style={{ marginTop: 8, color: '#8a8880' }} onClick={guard('reset', onReset)}>기록 지우기</button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ── 브리핑 (역전재판식 VN 시퀀스) ─────────────────────────────────────────
export function BriefingVN({ onDone }) {
  const beats = [
    // 첫 줄이 시작 화면 부제(「수련회에서 벌어진 죽음 — 당신은 수사관입니다」)와 같아 한 번 더 읽혔다 — 본문부터
    ...briefing.lines.map((l, k) => (k === 0 ? { loc: '프롤로그', text: l } : { text: l })),
  ];
  const [i, setI] = useState(0);
  const dlgRef = useRef(null);
  const [speaking, setSpeaking] = useState(false);
  const beat = beats[Math.min(i, beats.length - 1)];
  const last = i >= beats.length - 1;
  return (
    <div className="aa-fs" onClick={(e) => { if (!isUiTap(e)) dlgRef.current?.tap(); }}>
      <div className="aa-stage"><BriefingArt fill /></div>
      <div className="aa-loc-chip">사건 브리핑 · 피해자 {victim.name}({victim.age})</div>
      <div className={`aa-room-fig${speaking ? ' talking' : ''}`}><StandingFigure sid="PLAYER" person="수사관" height={520} fallbackSize={140} /></div>
      <DialogueBox ref={dlgRef} location={beat.loc} text={beat.text}
        onAdvance={() => { if (last) onDone(); else setI((n) => n + 1); }} onTyping={setSpeaking}
        actions={[last ? { label: '▶ 현장으로', tone: 'key', onClick: onDone } : { label: '⏭ 브리핑 건너뛰기', onClick: onDone }]}
        hint={last ? '마지막 장 — 탭하거나 「▶ 현장으로」' : `${i + 1}/${beats.length} · 탭하여 다음`} />
    </div>
  );
}

// ── 중간 사건 — 1차 심문 완료 후 부검 소견 도착(살인 전환) 연출 ───────────────
// 수첩 「📻 무전 기록」에서도 다시 본다(19회차) — 한 번 넘기면 다시 볼 곳이 없었다
export const event1Beats = () => [
    { loc: '무전', text: t('"…수사관님, 국과수입니다. {{victim.full}} 1차 부검 소견이 나왔습니다."') },
    { loc: '부검 소견', text: '"사인은 단순 심장 발작이 아닙니다. 코와 입 주변의 압박흔, 안면의 점상출혈 — 질식 소견입니다."' },
    { loc: '수사 전환', text: '단순 발작사가 아니다. 사건은 지금부로 살인 사건으로 전환된다.' },
    { text: '통제 중이던 목사님 방이 개방되었다. 압수했던 CCTV 원본과 관계자 핸드폰도 열람할 수 있다.' },
    // 3장에 맡기면 곧바로 나온다 — 「한꺼번에」만 적어 두니 틀린 말이 됐다(19회차)
    { text: '감식반이 합류했다. 채취물을 가져가면 감식 의뢰실에서 분석을 맡길 수 있다 — 지금 맡기면 결과는 2차 심문이 열릴 때 한꺼번에, 그 뒤에 맡기면 곧바로 나온다.' },
    { text: '…낮의 진술들을 물증으로 검증할 차례다. 거짓말은 반드시 무너진다.' },
];
export function EventVN({ onDone }) {
  const beats = event1Beats();
  const [i, setI] = useState(0);
  const dlgRef = useRef(null);
  const [speaking, setSpeaking] = useState(false);
  const beat = beats[Math.min(i, beats.length - 1)];
  const last = i >= beats.length - 1;
  return (
    <div className="aa-fs" onClick={(e) => { if (!isUiTap(e)) dlgRef.current?.tap(); }}>
      <div className="aa-stage" style={{ background: 'radial-gradient(120% 100% at 50% 0%, #2a1214 0%, #140a0c 55%, #07050a 100%)' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(60% 40% at 50% 30%, #c0585822, transparent 70%)', animation: 'aablink 2.2s ease-in-out infinite' }} />
      </div>
      <div className="aa-loc-chip" style={{ color: '#e07a7a', borderColor: '#e07a7a44' }}>🚨 중간 사건 · 부검 소견</div>
      <div className={`aa-room-fig${speaking ? ' talking' : ''}`}><StandingFigure sid="PLAYER" person="수사관" height={520} fallbackSize={140} /></div>
      <DialogueBox ref={dlgRef} location={beat.loc} text={beat.text}
        onAdvance={() => { if (last) onDone(); else setI((n) => n + 1); }} onTyping={setSpeaking}
        actions={last ? [{ label: '▶ 전면 조사 시작', tone: 'key', onClick: onDone }] : i === 0 ? [] : [{ label: '⏭ 건너뛰기', onClick: onDone }]}
        hint={last ? '마지막 장' : `${i + 1}/${beats.length} · 탭하여 다음`} />
    </div>
  );
}

// ── 2차 사건 — 2차 심문 개시 직전, 정밀(2차) 부검 결과가 급히 도착 ──────────────
export const event2Beats = () => [
    // 방을 나서자마자 뜬금없이 온다는 말(20회차 둘) — 현장에서 찾은 것을 보낸 결과라고 먼저 잇는다
    { loc: '복도', text: '목사님 방에서 찾은 것들을 국과수로 넘긴 지 얼마 되지 않아 —' },
    { loc: '복도', text: '"잠깐, 수사관님!" — 젊은 형사가 서류 봉투를 들고 달려온다.' },
    { loc: '2차 부검', text: '"보내 주신 현장 물건으로 정밀(2차) 부검을 앞당겼습니다. 방금 나왔어요. 이건 꼭 보셔야 합니다."' },
    { loc: '2차 부검', text: '"베개에서 나온 솜·섬유가 피해자 기도에서도 검출됐습니다. 압박 방향과 힘까지 — 타살에 의한 질식사, 확정입니다."' },
    { text: '「2차 부검」 소견이 사건 기록에 등록되었다. 이제 이 확정된 사인으로 용의자들을 다시 몰아붙일 수 있다.' },
];
export function EventVN2({ onDone }) {
  const beats = event2Beats();
  const [i, setI] = useState(0);
  const dlgRef = useRef(null);
  const [speaking, setSpeaking] = useState(false);
  const beat = beats[Math.min(i, beats.length - 1)];
  const last = i >= beats.length - 1;
  return (
    <div className="aa-fs" onClick={(e) => { if (!isUiTap(e)) dlgRef.current?.tap(); }}>
      <div className="aa-stage" style={{ background: 'radial-gradient(120% 100% at 50% 0%, #2a1214 0%, #140a0c 55%, #07050a 100%)' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(60% 40% at 50% 30%, #c0585822, transparent 70%)', animation: 'aablink 2.2s ease-in-out infinite' }} />
      </div>
      <div className="aa-loc-chip" style={{ color: '#e07a7a', borderColor: '#e07a7a44' }}>🚨 2차 사건 · 정밀 부검</div>
      {/* 첫 장은 「젊은 형사가 달려온다」 — 주인공 그림이 서 있으면 누가 말하는지 헷갈렸다(18회차) */}
      {i > 0 && <div className={`aa-room-fig${speaking ? ' talking' : ''}`}><StandingFigure sid="PLAYER" person="수사관" height={520} fallbackSize={140} /></div>}
      <DialogueBox ref={dlgRef} location={beat.loc} text={beat.text}
        onAdvance={() => { if (last) onDone(); else setI((n) => n + 1); }} onTyping={setSpeaking}
        actions={last ? [{ label: '▶ 2차 심문 시작', tone: 'key', onClick: onDone }] : i === 0 ? [] : [{ label: '⏭ 건너뛰기', onClick: onDone }]}
        hint={last ? '마지막 장' : `${i + 1}/${beats.length} · 탭하여 다음`} />
    </div>
  );
}

// 전말·타임라인의 **굵게** 를 굵은 글씨로 — 그대로 두면 별표가 보였다(2026-10-01 시험)
const bold = (s) => String(s || '').split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p));

// ── 엔딩 — 정/오답 + 사건 전말 + 그날의 진실(타임라인) ────────────────────────
export function EndingScreen({ result, collected = [], onNewCase }) {
  const r = result;
  // 단계 넷 — 감으로 맞힌 사람과 증거로 맞힌 사람이 결말에서 갈린다(대질, 2026-10-07)
  const perfect = r.culpritRight && r.methodRight && r.motiveRight && r.evidenceRight;
  const grade = !r.culpritRight ? '오답' : perfect ? '완벽한 해결' : r.evidenceRight ? '증거로 입증' : '범인 정답';
  const clueTitle = (code) => soloContent.getClue?.(code)?.title || code;
  // 놓친 단서는 어디서 얻는지 한 줄 — 「놓침」만 늘어놓으니 어디서 얻는지 몰랐다(20회차 셋 모두)
  const whereToGet = (code) => {
    const c = soloContent.getClue?.(code);
    const loc = locations.all.find((l) => (l.objects || []).includes(code) || (l.inner || []).includes(code));
    if (loc) return c?.phone ? `3장에 ${loc.label}에 놓이는 핸드폰` : loc.label;
    const talk = howToGetByTalk(code, (sid) => suspects.find((s) => s.id === sid)?.name || sid);
    if (talk) return talk;
    return c?.viewUnlock ? t(c.viewUnlock).replace(/\s*\(\d{4}\)/g, '') : '';
  };
  return (
    <div className="solo-wrap">
      <div className="s-body" style={{ paddingTop: 24 }}>
        <EndingArt good={r.culpritRight} />
        <div className="s-score">
          <div className="s-eye">사건 종결</div>
          <div className="big" style={{ color: !r.culpritRight ? 'var(--danger)' : perfect ? 'var(--gold)' : 'var(--ok)' }}>
            {grade}
          </div>
          <div style={{ color: r.culpritRight ? 'var(--ok)' : 'var(--danger)', fontWeight: 800, marginTop: 6 }}>
            {r.culpritRight ? '✓ 진범을 정확히 지목했습니다' : `✗ 당신의 지목: ${suspects.find((s) => s.id === r.pick)?.name || '—'}`}
          </div>
          <div style={{ marginTop: 12, fontSize: '.86rem', lineHeight: 1.8, textAlign: 'left', display: 'inline-block' }}>
            {[['수법', r.methodRight, r.method, soloContent.caseKey.methods, 'm_pillow'], ['동기', r.motiveRight, r.motive, soloContent.caseKey.motives, 'mo_cert']].map(([k, ok, id, list, answer]) => (
              // 범인을 틀렸으면 수법·동기는 매기지 않는다 — 회색 「—」. 틀린 줄에는 정답을 작게 붙인다
              <div key={k} style={{ color: !r.culpritRight ? 'var(--muted)' : ok ? 'var(--ok)' : 'var(--danger)' }}>
                {!r.culpritRight ? '—' : ok ? '✓' : '✗'} {k} — {list.find((m) => m.id === id)?.label || '고르지 않음'}
                {!ok && <div style={{ color: '#cfcabb', fontSize: '.8rem', marginLeft: '1.2em' }}>정답: {list.find((m) => m.id === answer)?.label}</div>}
              </div>
            ))}
            {/* 결정적 증거 — 대질에서 내민 한 장. 범인을 틀렸으면 대질이 없었다 */}
            <div style={{ color: !r.culpritRight ? 'var(--muted)' : r.evidenceRight ? 'var(--ok)' : 'var(--danger)' }}>
              {!r.culpritRight ? '—' : r.evidenceRight ? '✓' : '✗'} 결정적 증거 — {!r.culpritRight ? '범인을 맞혀야 대질에서 내밀 수 있다' : r.evidence ? clueTitle(r.evidence) : '내밀지 않음'}
              {r.culpritRight && !r.evidenceRight && (
                <div style={{ color: '#cfcabb', fontSize: '.8rem', marginLeft: '1.2em' }}>정답: {Object.keys(CONFRONT.accept).map(clueTitle).join(' 또는 ')}</div>
              )}
            </div>
            {/* 「★ … 완벽한 해결」은 제목과, 「진범 … 직접 사인」은 범인을 맞혔을 때 ✓ 줄 · 정답 줄과 같은 말이라 뺀다 — 범인을 틀렸을 때만 진범을 알린다 */}
          </div>
          {!r.culpritRight && <div style={{ marginTop: 10, fontSize: '.9rem', color: '#cfcabb' }}>진범 <b style={{ color: '#fff' }}>{cast.S4.name}</b> · 직접 사인 <b style={{ color: '#fff' }}>베개 질식</b></div>}
        </div>
        <div className="s-reveal">
          <h2 style={{ textAlign: 'center' }}>사건의 전말</h2>
          {REVEAL.order.map((id) => {
            const s = suspects.find((x) => x.id === id);
            return (
              <div key={id} style={{ marginTop: 16 }}>
                <h3>{s?.name} <span className="role">— {REVEAL.people[id].role}</span></h3>
                <p style={{ lineHeight: 1.8 }}>{bold(REVEAL.people[id].text)}</p>
              </div>
            );
          })}
          <h3 style={{ borderBottom: '1px solid var(--line)', paddingBottom: 6, marginTop: 24 }}>🕰 그날의 진실 — 시간 순</h3>
          <div className="s-timeline">
            {/* 같은 단서가 여러 줄에 걸리면 얻는 곳은 처음 한 번만(23회차) */}
            {(() => { const seenMiss = new Set(); return TIMELINE.map(([t, d], i) => (
              <div className="s-tl2-row" key={i}>
                <div className="s-tl2-t">{t}</div>
                <div className="s-tl2-d">
                  {bold(d)}
                  {/* 이 사실을 알려 주던 단서 — 찾은 것 ✓, 놓친 것은 흐리게 */}
                  {(TIMELINE_CLUES[i] || []).length > 0 && (
                    <div className="s-tl2-ev">🔎 {TIMELINE_CLUES[i].map((c) => {
                      const got = collected.includes(c);
                      const where = got || seenMiss.has(c) ? '' : whereToGet(c);
                      if (!got) seenMiss.add(c);
                      return <span key={c} className={got ? 'got' : 'miss'}>{soloContent.getClue?.(c)?.title || c}{got ? ' ✓' : ' · 놓침'}{where && <small className="s-tl2-where"> — {where}</small>}</span>;
                    })}</div>
                  )}
                </div>
              </div>
            )); })()}
          </div>
          <div style={{ background: '#0f0e0c', border: '1px solid var(--gold)', borderRadius: 12, padding: 18, marginTop: 22 }}>
            <div className="s-eye" style={{ color: 'var(--gold)' }}>사건의 본질</div>
            <p style={{ lineHeight: 1.9, marginBottom: 0 }}>{bold(REVEAL.essence)}</p>
          </div>
        </div>
        <div style={{ textAlign: 'center', margin: '24px 0' }}>
          <button className="s-btn" onClick={onNewCase}>새 사건</button>
        </div>
      </div>
    </div>
  );
}
