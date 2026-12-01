import winterWindow from '../../assets/overlays/winter-window.svg';
import glassMask from '../../assets/overlays/winter-glass-mask.svg';
// Winter break only changes what is seen through the window of the dorm art; the room stays as drawn.
export default function WinterWindow({ fixed = true }) {
  return (
    <div
      className={`winter-window ${fixed ? 'fixed' : ''}`}
      aria-hidden="true"
      style={{ '--winter-scene': `url("${winterWindow}")`, '--winter-mask': `url("${glassMask}")` }}
    >
      <i />
    </div>
  );
}
