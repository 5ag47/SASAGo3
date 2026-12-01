import { useRef, useState } from 'react';
import { Download, FileUp, LogOut, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import './settings.css';

export default function SettingsPanel({ game, audio, onClose }) {
  const [confirmation, setConfirmation] = useState('');
  const [name, setName] = useState(game.state.name);
  const fileRef = useRef(null);
  return (
    <div className="ds-settings">
      {game.state.created && (
        <section className="ds-settings-group">
          <h3>프로필</h3>
          <div className="ds-row">
            <label htmlFor="profile-name">닉네임</label>
            <input
              id="profile-name"
              value={name}
              maxLength={12}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              className="subtle"
              disabled={game.busy || !name.trim() || name.trim() === game.state.name}
              onClick={() => game.send({ type: 'rename', name })}
            >
              변경
            </button>
          </div>
        </section>
      )}

      <section className="ds-settings-group">
        <h3>소리</h3>
        <div className="ds-row">
          <span className="ds-row-label">
            {audio.playing ? <Volume2 size={20} /> : <VolumeX size={20} />} 효과음
          </span>
          <button
            className={`ds-switch ${audio.playing ? 'on' : ''}`}
            role="switch"
            aria-checked={audio.playing}
            aria-label="효과음"
            onClick={audio.toggle}
          >
            <i />
          </button>
        </div>
        <div className="ds-row">
          <label htmlFor="volume" className="ds-row-label">
            음량
          </label>
          <input
            id="volume"
            type="range"
            min="0"
            max="100"
            value={audio.volume}
            disabled={!audio.playing}
            onChange={(e) => audio.setVolume(Number(e.target.value))}
          />
          <b className="ds-value">{audio.volume}%</b>
        </div>
      </section>

      <section className="ds-settings-group">
        <h3>저장</h3>
        <div className="ds-actions">
          <button className="subtle" onClick={game.backup}>
            <Download size={18} /> 저장 파일 내보내기
          </button>
          {game.mode === 'local' && (
            <button className="subtle" onClick={() => fileRef.current.click()}>
              <FileUp size={18} /> 저장 파일 불러오기
            </button>
          )}
          <button className="subtle" onClick={game.diagnostics}>
            <ShieldCheck size={18} /> 오류 보고서
          </button>
          {game.mode === 'server' && (
            <button
              className="subtle"
              disabled={game.busy}
              onClick={async () => {
                if (await game.logout()) onClose();
              }}
            >
              <LogOut size={18} /> 로그아웃
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          hidden
          type="file"
          accept="application/json,.json"
          onChange={(e) => {
            if (e.target.files?.[0]) game.importSave(e.target.files[0]);
            e.target.value = '';
          }}
        />
      </section>

      <section className="ds-settings-group">
        <h3>처음부터 다시</h3>
        <div className="ds-row">
          <label htmlFor="reset-confirm" className="ds-row-label">
            확인 입력
          </label>
          <input
            id="reset-confirm"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            placeholder="‘새로 시작’ 입력"
          />
          <button
            className="ds-danger"
            disabled={confirmation !== '새로 시작' || game.busy}
            onClick={async () => {
              if (await game.reset()) onClose();
            }}
          >
            초기화
          </button>
        </div>
      </section>

      {game.developerAvailable && (
        <a className="developer-entry" href={game.developer ? '/' : '?developer=1'}>
          {game.developer ? '일반 모드로' : '개발자 모드'}
        </a>
      )}
    </div>
  );
}
