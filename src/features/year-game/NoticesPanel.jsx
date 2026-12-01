import {
  Bell,
  BookOpen,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import { choiceDeadline, events, period } from '../../domain/catalog.js';
import { interviewGame } from '../../domain/minigames.js';
import { publicText } from './public-text.js';

const categories = {
  event: ['결과', Sparkles],
  rumor: ['친구 소식', MessageCircle],
  task: ['할 일', ClipboardList],
  story: ['이야기', BookOpen],
};

export default function NoticesPanel({ state, onReview, onTask, onStory, onAdmissions }) {
  const pending = state.ending ? [] : state.pending.filter((id) => events[id]);
  const notices = state.notices.filter(
    (notice) => notice.week === state.week && notice.kind !== 'choice',
  );

  function noticeAction(notice) {
    if (notice.chapter) return ['이야기 읽기', () => onStory(notice.chapter)];
    if (notice.task && state.tasks[notice.task]) return ['할 일 보기', () => onTask(notice.task)];
    const interview = notice.event ?? (notice.title === '실전 면접 기록' ? 'interview_day' : null);
    if (interview && interviewGame(state, interview)?.phase === 'finished')
      return ['답변 돌아보기', () => onReview(interview)];
    if (notice.title === '기숙사 고스톱 결과' && state.minigames.cards?.phase === 'finished')
      return ['판 결과 보기', () => onReview('dorm_cards')];
    return null;
  }

  return (
    <section className="notice-center" aria-label="이번 주 알림">
      <div className="notice-header">
        <h3>{period(state.week).label}</h3>
        {(state.week >= 37 || state.ending) && (
          <button className="subtle" onClick={onAdmissions}>
            <GraduationCap size={19} /> {state.ending ? '결말 보기' : '입시 결과'}{' '}
            <ChevronRight size={17} />
          </button>
        )}
      </div>
      {pending.length > 0 && (
        <section className="pending-notices" aria-label="선택이 필요한 알림">
          <h4>선택이 필요한 소식</h4>
          <ul>
            {pending.map((id) => {
              const weeksLeft = Math.max(0, choiceDeadline(id) - state.week);
              return (
                <li key={id}>
                  <button onClick={() => onReview(id)}>
                    <MessageCircle size={21} />
                    <b>{events[id].name}</b>
                    <small>{weeksLeft > 0 ? `${weeksLeft}주 남음` : '이번 주 마감'}</small>
                    <ChevronRight size={19} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {notices.length > 0 && (
        <ul className="notice-feed">
          {notices.map((notice) => {
            const [label, Icon] = categories[notice.kind] ?? ['안내', Bell];
            const action = noticeAction(notice);
            return (
              <li key={notice.id} className="notice-card" data-kind={notice.kind}>
                <span className="notice-icon">
                  <Icon size={21} />
                </span>
                <div>
                  <div className="notice-card-heading">
                    <h4>{notice.title}</h4>
                    <span>{label}</span>
                  </div>
                  {notice.text && <p>{publicText(notice.text)}</p>}
                  {action && (
                    <button className="subtle notice-link" onClick={action[1]}>
                      {action[0]} <ChevronRight size={17} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {!pending.length && !notices.length && (
        <div className="notice-empty">
          <Bell size={27} />
          <p>이번 주 새 알림이 없어요.</p>
        </div>
      )}
    </section>
  );
}
