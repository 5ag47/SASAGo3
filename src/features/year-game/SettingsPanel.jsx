import { useId, useRef, useState } from 'react';
import {
  ChevronRight,
  Code2,
  Download,
  FileUp,
  HardDrive,
  LogOut,
  ShieldCheck,
  Volume2,
} from 'lucide-react';

export default function SettingsPanel({ game, audio, onClose, onLeave }) {
  const [confirmation, setConfirmation] = useState('');
  const [name, setName] = useState(game.state.name);
  const fileRef = useRef(null);
  const soundLabel = useId();
  const volumeId = useId();
  const server = game.mode === 'server';

  async function rename(event) {
    event.preventDefault();
    const next = await game.send({ type: 'rename', name: name.trim() });
    if (next) {
      setName(next.name);
      game.notify?.('닉네임을 변경했어요.');
    }
  }

  return (
    <div className="settings-panel">
      {game.state.created && (
        <form className="settings-card profile-settings" onSubmit={rename}>
          <label htmlFor="settings-nickname">닉네임</label>
          <div className="settings-form-row">
            <input
              id="settings-nickname"
              aria-label="프로필 닉네임"
              value={name}
              maxLength={12}
              onChange={(event) => setName(event.target.value)}
            />
            <button
              className="subtle"
              disabled={game.busy || !name.trim() || name.trim() === game.state.name}
            >
              닉네임 변경
            </button>
          </div>
        </form>
      )}
      <section className="settings-card sound-settings" aria-labelledby={soundLabel}>
        <div className="settings-section-heading">
          <h3 id={soundLabel}>
            <Volume2 size={21} /> 효과음
          </h3>
          <button
            className="sound-switch"
            type="button"
            role="switch"
            aria-checked={audio.playing}
            aria-labelledby={soundLabel}
            onClick={audio.toggle}
          >
            <span className="switch-track" aria-hidden="true" />
            <span aria-hidden="true">{audio.playing ? '켜짐' : '꺼짐'}</span>
          </button>
        </div>
        <label className="settings-volume" htmlFor={volumeId}>
          음량 <output htmlFor={volumeId}>{audio.volume}%</output>
        </label>
        <input
          id={volumeId}
          type="range"
          min="0"
          max="100"
          value={audio.volume}
          onChange={(event) => audio.setVolume(Number(event.target.value))}
        />
      </section>
      <section className="settings-card save-settings">
        <h3>
          <HardDrive size={21} /> 저장 관리
        </h3>
        <p>
          {server
            ? '진행 기록은 Google 계정에 저장돼요.'
            : `${game.developer ? '개발자 모드 진행' : '진행'} 기록은 이 브라우저에 저장돼요.`}
        </p>
        <div className="settings-actions">
          <button type="button" onClick={game.backup}>
            <Download size={20} />
            <span>
              <b>저장 파일 내보내기</b>
              {server && <small>참고용 사본</small>}
            </span>
            <ChevronRight size={17} />
          </button>
          {!server && (
            <button type="button" disabled={game.busy} onClick={() => fileRef.current.click()}>
              <FileUp size={20} />
              <span>
                <b>저장 파일 복원</b>
                <small>현재 기록은 직전 백업에 보관돼요.</small>
              </span>
              <ChevronRight size={17} />
            </button>
          )}
          <button type="button" onClick={game.diagnostics}>
            <ShieldCheck size={20} />
            <span>
              <b>진단 보고서 다운로드</b>
              <small>오류 코드와 진행 정보 · 닉네임 제외</small>
            </span>
            <ChevronRight size={17} />
          </button>
          {server && (
            <button
              type="button"
              disabled={game.busy}
              onClick={async () => {
                if (await game.logout()) onClose();
              }}
            >
              <LogOut size={20} />
              <span>
                <b>Google 로그아웃</b>
              </span>
              <ChevronRight size={17} />
            </button>
          )}
        </div>
      </section>
      {game.developerAvailable && (
        <a className="settings-mode-link" href={game.developer ? '/' : '?developer=1'}>
          <Code2 size={20} /> {game.developer ? '일반 모드로 돌아가기' : '개발자 테스트 모드 열기'}{' '}
          <ChevronRight size={17} />
        </a>
      )}
      <input
        type="file"
        ref={fileRef}
        hidden
        accept="application/json,.json"
        onChange={(event) => {
          if (event.target.files?.[0]) game.importSave(event.target.files[0]);
          event.target.value = '';
        }}
      />
      <details className="settings-card settings-progress">
        <summary>휴학 또는 새로 시작</summary>
        {onLeave && game.state.created && !game.state.ending && (
          <button className="subtle" disabled={game.busy} onClick={onLeave}>
            휴학 결말 보기
          </button>
        )}
        <div className="settings-reset">
          <h3>진행 기록 초기화</h3>
          <p>기록을 내보낸 뒤 ‘새로 시작’을 입력하세요.</p>
          <div className="settings-form-row">
            <input
              aria-label="초기화 확인 문구"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              placeholder="새로 시작"
            />
            <button
              className="danger"
              disabled={confirmation !== '새로 시작' || game.busy}
              onClick={async () => {
                if (await game.reset()) onClose();
              }}
            >
              초기화
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
